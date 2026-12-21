// SPDX-License-Identifier: AGPL-3.0-or-later
// Ported from Gadgetbridge devices/huawei/packets/FitnessData.java (MessageCount, MessageData.StepResponse,
// FitnessTotals, EnableAutomaticHeartrate) and service/devices/huawei/requests/GetStepDataCountRequest.java, GetStepDataRequest.java
// @ b7bbf2c3b.

import type { AuthExchange } from './auth.ts';
import { HuaweiCodecError } from './errors.ts';
import { getBytes, getNested, getUint, parseTlv, serializeTlv, tlvValue, type Tlv } from './tlv.ts';

export const FITNESS_SERVICE_ID = 0x07;
export const FITNESS_TOTALS_ID = 0x03;
export const STEP_COUNT_ID = 0x0a;
export const STEP_DATA_ID = 0x0b;
export const AUTOMATIC_HEART_RATE_ID = 0x17;
/** Same TLV as the heart rate one (GB `SetAutomaticSpoRequest`); what fills the SpO2 of the per-minute records. */
export const AUTOMATIC_SPO2_ID = 0x24;
const TIMEOUT_MS = 5_000;

/** One minute of activity. Absent fields were not reported by the band (Gadgetbridge uses -1). */
export interface StepSample {
  /** Unix seconds: record timestamp + 60 × offset. */
  timestamp: number;
  steps?: number;
  calories?: number;
  distance?: number;
  heartRate?: number;
  spo2?: number;
  restingHeartRate?: number;
  /** Fields the parser does not map, kept for research: bitmap 1 or 2, tag bit, value. */
  unknown: { bitmap: 1 | 2; tag: number; value: number }[];
  /** Set when the minute's data is malformed; the other fields are then absent. */
  error?: string;
}

export interface StepRecord {
  number: number;
  timestamp: number;
  samples: StepSample[];
}

/** Gadgetbridge puts 0x81 empty and the range at top level (not nested). Unix seconds. */
export const stepCountRequest = (start: number, end: number): Tlv => [
  { tag: 0x81, value: new Uint8Array(0) },
  { tag: 0x03, value: tlvValue.u32(start) },
  { tag: 0x04, value: tlvValue.u32(end) },
];

export function parseMessageCount(tlv: Tlv): number {
  const count = getUint(getNested(tlv, 0x81) ?? [], 0x02);
  if (count === undefined) throw new HuaweiCodecError('MALFORMED_TLV', 'Message count response without 0x81/0x02');
  return count;
}

export const stepDataRequest = (index: number): Tlv => [
  { tag: 0x81, value: serializeTlv([{ tag: 0x02, value: tlvValue.u16(index) }]) },
];

export function parseStepData(tlv: Tlv): StepRecord {
  const container = getNested(tlv, 0x81);
  const number = container && getUint(container, 0x02);
  const timestamp = container && getUint(container, 0x03);
  if (number === undefined || timestamp === undefined) {
    throw new HuaweiCodecError('MALFORMED_TLV', 'Step data without record number or timestamp');
  }
  const samples = container!
    .filter((e) => e.tag === 0x84)
    .map(({ value }) => {
      const sub = parseTlv(value);
      return parseMinute(timestamp + 60 * (getUint(sub, 0x05) ?? 0), getBytes(sub, 0x06) ?? new Uint8Array(0));
    });
  return { number, timestamp, samples };
}

/** The Band 10 sends 0 for a vital sign it did not measure; 0xFF is -1 (not measured) in Gadgetbridge. */
const measured = (value: number, max = 0xfe): number | undefined => (value === 0 || value > max ? undefined : value);

/**
 * Feature bitmap 1 (bit 0x80 = bitmap 2 follows): 2-byte BE values except tags 0x20 and 0x40 (1 byte).
 * 0x02 steps, 0x04 calories, 0x08 distance, 0x40 heart rate. Bitmap 2, 1 byte each: 0x01 SpO2,
 * 0x02 resting heart rate. Values are unsigned here; Gadgetbridge reads them signed (HR > 127 goes negative).
 */
function parseMinute(timestamp: number, data: Uint8Array): StepSample {
  const sample: StepSample = { timestamp, unknown: [] };
  const fail = (error: string): StepSample => ({ timestamp, unknown: [], error });
  if (data.length === 0) return fail('Data is missing feature bitmap.');
  let i = 0;
  const bitmap1 = data[i++]!;
  let bitmap2 = 0;
  if (bitmap1 & 0x80) {
    if (data.length <= i) return fail('Data is missing second feature bitmap.');
    bitmap2 = data[i++]!;
  }
  for (let bit = 0x01; bit <= 0x40; bit <<= 1) {
    if (!(bitmap1 & bit)) continue;
    const size = bit === 0x20 || bit === 0x40 ? 1 : 2;
    if (data.length - i < size) return fail('Data is too short for selected features.');
    const value = size === 1 ? data[i]! : (data[i]! << 8) | data[i + 1]!;
    i += size;
    if (bit === 0x02) sample.steps = value;
    else if (bit === 0x04) sample.calories = value;
    else if (bit === 0x08) sample.distance = value;
    else if (bit === 0x40) {
      const heartRate = measured(value);
      if (heartRate !== undefined) sample.heartRate = heartRate;
    } else sample.unknown.push({ bitmap: 1, tag: bit, value });
  }
  for (let bit = 0x01; bit <= 0x80; bit <<= 1) {
    if (!(bitmap2 & bit)) continue;
    if (data.length - i < 1) return fail('Data is too short for selected features.');
    const value = data[i++]!;
    if (bit === 0x01) {
      const spo2 = measured(value, 100);
      if (spo2 !== undefined) sample.spo2 = spo2;
    } else if (bit === 0x02) {
      const restingHeartRate = measured(value);
      if (restingHeartRate !== undefined) sample.restingHeartRate = restingHeartRate;
    } else sample.unknown.push({ bitmap: 2, tag: bit, value });
  }
  return sample;
}

export const fitnessTotalsRequest = (): Tlv => [{ tag: 0x01, value: new Uint8Array(0) }];

/** Configuration write: turns on one automatic measurement. Throws if the band answers with an error status. */
async function enableAutomatic(exchange: AuthExchange, commandId: number, name: string): Promise<void> {
  const reply = await exchange({
    serviceId: FITNESS_SERVICE_ID,
    commandId,
    tlv: [{ tag: 0x01, value: tlvValue.bool(true) }],
    sliced: true,
    timeoutMs: TIMEOUT_MS,
  });
  const status = getUint(reply, 0x7f);
  if (status !== undefined && status !== 100_000) {
    throw new HuaweiCodecError('COMMAND_REJECTED', `Automatic ${name} rejected with status ${status}`);
  }
}

/** Turns on the automatic heart rate measurement, which fills the heart rate of the per-minute records. */
export const enableAutomaticHeartRate = (exchange: AuthExchange) =>
  enableAutomatic(exchange, AUTOMATIC_HEART_RATE_ID, 'heart rate');

/** Turns on the automatic SpO2 measurement, which fills the SpO2 of the per-minute records. */
export const enableAutomaticSpo2 = (exchange: AuthExchange) => enableAutomatic(exchange, AUTOMATIC_SPO2_ID, 'SpO2');

/** Today's totals, summed over the 0x83 containers. */
export function parseFitnessTotals(tlv: Tlv): { steps: number; calories: number; distance: number } {
  const totals = { steps: 0, calories: 0, distance: 0 };
  for (const { tag, value } of getNested(tlv, 0x81) ?? []) {
    if (tag !== 0x83) continue;
    const sub = parseTlv(value);
    totals.steps += getUint(sub, 0x05) ?? 0;
    totals.calories += getUint(sub, 0x06) ?? 0;
    totals.distance += getUint(sub, 0x07) ?? 0;
  }
  return totals;
}

/**
 * Count, then one request per record. Like Gadgetbridge, a record number different from the one asked
 * continues from the returned number; here it never goes backwards, so a confused band cannot loop it.
 */
export async function fetchStepRecords(exchange: AuthExchange, start: number, end: number): Promise<StepRecord[]> {
  const request = (commandId: number, tlv: Tlv) =>
    exchange({ serviceId: FITNESS_SERVICE_ID, commandId, tlv, sliced: true, timeoutMs: TIMEOUT_MS });
  const count = parseMessageCount(await request(STEP_COUNT_ID, stepCountRequest(start, end)));
  const records: StepRecord[] = [];
  for (let index = 0; index < count; index++) {
    const record = parseStepData(await request(STEP_DATA_ID, stepDataRequest(index)));
    records.push(record);
    index = Math.max(index, record.number);
  }
  return records;
}
