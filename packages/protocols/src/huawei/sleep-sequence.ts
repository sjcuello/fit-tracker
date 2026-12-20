// SPDX-License-Identifier: AGPL-3.0-or-later
// sequence_data files and the SLEEP_DETAILS (700013) summary, ported from Gadgetbridge
// devices/huawei/HuaweiSequenceDataFileParser.java, HuaweiSequenceDataParserBase.java,
// HuaweiTrueSleepSequenceDataParser.java and HuaweiSleepSessionProvider.kt @ b7bbf2c3b.
// See ./index.ts for attribution.

import { HuaweiCodecError } from './errors.ts';
import { getBytes, getUint, parseTlv, type Tlv } from './tlv.ts';

const FILE_HEADER_LENGTH = 32;
const RECORD_HEADER_LENGTH = 32;
const STAGE_RECORD_LENGTH = 8;

export interface SequenceRecord {
  /** Unix seconds. */
  startTime: number;
  endTime: number;
  dataVersion: number;
  /** 2 = TLV summary. */
  summaryType: number;
  summary?: Uint8Array;
  details?: Uint8Array;
}

export interface SequenceFile {
  dictId: number;
  fileType: number;
  fileVersion: number;
  records: SequenceRecord[];
}

const fail = (message: string) => new HuaweiCodecError('MALFORMED_SEQUENCE', message);

/**
 * Big-endian container: 32-byte file header (size, dictId, fileType, fileVersion, 20 reserved),
 * then records with a 32-byte header (start, end, dataVersion, summaryType, summary length,
 * details length, 16 reserved), the summary and the details. Unlike upstream, a truncated record
 * is an error instead of a crash, and the summary of an unknown data version is skipped, not
 * misread as the next record.
 */
export function parseSequenceFile(data: Uint8Array): SequenceFile {
  if (data.length < FILE_HEADER_LENGTH) throw fail(`Sequence file of ${data.length} bytes`);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const file: SequenceFile = {
    dictId: view.getUint32(4),
    fileType: view.getUint16(8),
    fileVersion: view.getUint16(10),
    records: [],
  };
  let pos = FILE_HEADER_LENGTH;
  while (data.length - pos >= RECORD_HEADER_LENGTH) {
    const summaryLength = view.getUint16(pos + 10);
    const detailsLength = view.getUint32(pos + 12);
    const record: SequenceRecord = {
      startTime: view.getUint32(pos),
      endTime: view.getUint32(pos + 4),
      dataVersion: view.getUint8(pos + 8),
      summaryType: view.getUint8(pos + 9),
    };
    pos += RECORD_HEADER_LENGTH;
    if (data.length - pos < summaryLength + detailsLength) {
      throw fail(`Record at ${pos - RECORD_HEADER_LENGTH} needs ${summaryLength + detailsLength} bytes, ${data.length - pos} left`);
    }
    if (record.dataVersion === 1 && summaryLength > 0) record.summary = data.slice(pos, pos + summaryLength);
    pos += summaryLength;
    if (detailsLength > 0) record.details = data.slice(pos, pos + detailsLength);
    pos += detailsLength;
    file.records.push(record);
  }
  if (pos !== data.length) throw fail(`${data.length - pos} trailing bytes after the last record`);
  return file;
}

/** Field ids of the SLEEP_DETAILS dictionary (700013xxx) and the accepted range of each. */
const FIELDS = {
  fallAsleepTime: [700013686, 0, Infinity],
  bedTime: [700013298, 0, Infinity],
  risingTime: [700013973, 0, Infinity],
  wakeupTime: [700013156, 0, Infinity],
  validData: [700013786, 0, 0x7fffffff],
  sleepDataQuality: [700013254, 0, 0x7fffffff],
  deepPart: [700013679, 0, 0x7fffffff],
  snoreFreq: [700013721, 0, 0x7fffffff],
  sleepScore: [700013245, 0, 0x7fffffff],
  sleepLatency: [700013713, 0, 0x7fffffff],
  sleepEfficiency: [700013232, 0, 0x7fffffff],
  minHeartRate: [700013436, 0, 255],
  maxHeartRate: [700013502, 0, 255],
  minOxygenSaturation: [700013340, 0, Infinity],
  maxOxygenSaturation: [700013026, 0, Infinity],
  minBreathRate: [700013646, 0, 0x7fffffff],
  maxBreathRate: [700013492, 0, 0x7fffffff],
  hrvDayToBaseline: [700013824, 0, 30],
  maxHrvBaseline: [700013355, 0, 200],
  minHrvBaseline: [700013305, 0, 200],
  avgHrv: [700013878, 0, 200],
  breathRateDayToBaseline: [700013236, 0, 30],
  maxBreathRateBaseline: [700013225, 0, 80],
  minBreathRateBaseline: [700013839, 0, 80],
  avgBreathRate: [700013886, 0, 80],
  oxygenSaturationDayToBaseline: [700013718, 0, 30],
  maxOxygenSaturationBaseline: [700013227, 0, 100],
  minOxygenSaturationBaseline: [700013633, 0, 100],
  avgOxygenSaturation: [700013468, 0, 100],
  heartRateDayToBaseline: [700013810, 0, 30],
  maxHeartRateBaseline: [700013841, 0, 255],
  minHeartRateBaseline: [700013722, 0, 255],
  avgHeartRate: [700013580, 0, 255],
  /** Respiratory Disturbance Index. */
  rdi: [700013759, 0, 100],
  wakeCount: [700013635, 0, Infinity],
  turnOverCount: [700013670, 0, Infinity],
  prepareSleepTime: [700013821, 0, Infinity],
  wakeUpFeeling: [700013925, 0, Infinity],
  sleepVersion: [700013697, 0, 100],
} as const satisfies Record<string, readonly [number, number, number]>;

/** Absent field = not reported or out of range (upstream uses -1 for both). */
export type SleepSummary = Partial<Record<keyof typeof FIELDS, number>>;

const FIELD_BY_ID = new Map<number, { name: keyof typeof FIELDS; min: number; max: number }>(
  Object.entries(FIELDS).map(([name, [id, min, max]]) => [id, { name: name as keyof typeof FIELDS, min, max }]),
);

// The band sends -1.0f (0xBF800000) where a value is missing, even in integer fields.
const isMissingFloat = (v: Uint8Array) => v.length === 4 && v[0] === 0xbf && v[1] === 0x80 && v[2] === 0 && v[3] === 0;
const unsignedBigEndian = (v: Uint8Array) => v.reduce((acc, byte) => acc * 256 + byte, 0);

/** Dictionary data types: 1/2/4 integer, 3 long, 5 string, 6 double. */
function dictValue(dataType: number, value: Uint8Array): number | undefined {
  if (value.length === 0) return undefined;
  switch (dataType) {
    case 1:
    case 2:
    case 4:
      return value.length > 4 || isMissingFloat(value) ? undefined : unsignedBigEndian(value);
    case 3:
      // Above 2^53 precision is lost; times and counts stay far below.
      return value.length > 8 ? undefined : unsignedBigEndian(value);
    case 6:
      return value.length === 8 ? new DataView(value.buffer, value.byteOffset, 8).getFloat64(0) : undefined;
    default:
      return undefined;
  }
}

const containers = (tlv: Tlv): Tlv[] => tlv.filter((entry) => entry.tag & 0x80).map((entry) => parseTlv(entry.value));

/** Summary of a SLEEP_DETAILS record: TLV containers of { 0x03 field id, 0x04 data type, 0x05 value }. */
export function parseSleepSummary(record: SequenceRecord): SleepSummary | undefined {
  if (record.dataVersion !== 1 || record.summaryType !== 2 || !record.summary) return undefined;
  const summary: SleepSummary = {};
  for (const outer of containers(parseTlv(record.summary))) {
    for (const entry of containers(outer)) {
      const id = getUint(entry, 0x03);
      const dataType = getUint(entry, 0x04);
      const value = getBytes(entry, 0x05);
      if (id === undefined || dataType === undefined || value === undefined) continue; // upstream skips these too
      const field = FIELD_BY_ID.get(id);
      const parsed = field && dictValue(dataType, value);
      if (field && parsed !== undefined && parsed >= field.min && parsed <= field.max) summary[field.name] = parsed;
    }
  }
  return summary;
}

export type SleepStage = 'light' | 'rem' | 'deep' | 'awake' | 'nap' | 'unknown';
const STAGES: Record<number, SleepStage> = { 1: 'light', 2: 'rem', 3: 'deep', 4: 'awake', 5: 'nap' };

export interface SleepSegment {
  /** Unix seconds. */
  start: number;
  end: number;
  stage: SleepStage;
  /** Raw band code, kept for stages not mapped yet. */
  code: number;
}

/**
 * Where the stage list starts: bed time when the band reports it and the data is valid, else
 * the time of falling asleep; rounded down to the minute (getTime upstream).
 */
export function sleepStagesStart(summary: SleepSummary, supportsBedTime: boolean): number | undefined {
  const time = supportsBedTime && summary.validData !== undefined ? summary.bedTime : summary.fallAsleepTime;
  return time === undefined ? undefined : Math.floor(time / 60) * 60;
}

/**
 * Details of a SLEEP_DETAILS record: 8-byte little-endian records (duration in seconds, stage
 * code, 3 unknown bytes), consecutive from `start`. Records upstream rejects (no duration or
 * stage, not whole minutes, over a day) are skipped without advancing the clock, as upstream.
 * Upstream checks a length multiple of 4 but reads 8 per record; here a partial record is an error.
 */
export function parseSleepStages(details: Uint8Array, start: number): SleepSegment[] {
  if (details.length % STAGE_RECORD_LENGTH !== 0) throw fail(`Sleep details of ${details.length} bytes, not whole records`);
  const view = new DataView(details.buffer, details.byteOffset, details.byteLength);
  const segments: SleepSegment[] = [];
  let time = start;
  for (let pos = 0; pos < details.length; pos += STAGE_RECORD_LENGTH) {
    const duration = view.getUint32(pos, true);
    const code = view.getUint8(pos + 4);
    if (duration === 0 || code === 0 || duration % 60 !== 0 || duration / 60 > 1440) continue;
    segments.push({ start: time, end: time + duration, stage: STAGES[code] ?? 'unknown', code });
    time += duration;
  }
  return segments;
}
