import {
  downloadFile,
  fetchStepRecords,
  hasExpandCapability,
  parseSequenceFile,
  parseSleepStages,
  parseSleepSummary,
  sleepDetailsFileRequest,
  sleepStagesStart,
  type FileLink,
} from '@fit-tracker/protocols/huawei';

import type { SqlDatabase } from './database.ts';
import { errorText } from './readable-error.ts';
import {
  getCursor,
  saveSleepSession,
  saveStepSamples,
  type SleepSessionInput,
} from './repositories.ts';

const DAY = 86_400;
/** How far back a reading goes. The real retention of the band is unknown. */
const MAX_DAYS = 7;
/** The last minutes of the previous reading may have been incomplete. */
const OVERLAP = 2 * 3600;
const SLEEP_DICTIONARY = 143;
const SLEEP_BED_TIME = 199;

export interface BandReadingOptions {
  expandCapabilities?: Uint8Array;
  /** IANA zone of the phone. */
  timezone: string;
  /** Unix seconds. */
  now: number;
}

export interface BandReading {
  /** Start of the reading, Unix seconds. */
  from: number;
  /** Minutes the band sent, and how many of them were new or had changed. */
  minutes: number;
  saved: number;
  /** Minutes that could not be decoded: they are not stored. */
  malformed: number;
  nights: SleepSessionInput[];
  /** Why sleep could not be read. The minutes are stored anyway. */
  sleepError?: string;
}

/**
 * Reads what the band recorded since the last reading and stores it. Read-only on the band. Steps
 * go oldest first, a day at a time, each with its cursor: an interrupted reading keeps what it got
 * and the next one goes on from there.
 */
export async function readBand(
  db: SqlDatabase,
  deviceId: string,
  link: FileLink,
  { expandCapabilities, timezone, now }: BandReadingOptions,
): Promise<BandReading> {
  const oldest = now - MAX_DAYS * DAY;
  const since = async (kind: 'steps' | 'sleep', latest: number) => {
    const cursor = await getCursor(db, deviceId, kind);
    return cursor === undefined
      ? oldest
      : Math.max(oldest, Math.min(latest, Math.floor(cursor / 1000)));
  };

  const from = Math.max(oldest, (await since('steps', now)) - OVERLAP);
  const reading: BandReading = {
    from,
    minutes: 0,
    saved: 0,
    malformed: 0,
    nights: [],
  };
  for (let start = from; start < now; start += DAY) {
    const end = Math.min(start + DAY, now);
    const records = await fetchStepRecords(link.exchange, start, end);
    const samples = records.flatMap(r => r.samples);
    reading.minutes += samples.length;
    reading.malformed += samples.filter(s => s.error).length;
    reading.saved += await saveStepSamples(db, deviceId, samples, end);
  }

  if (!hasExpandCapability(expandCapabilities, SLEEP_DICTIONARY))
    return { ...reading, sleepError: 'Sleep not supported' };
  // A night can be completed after it was first read: always look at the last two days.
  const sleepFrom = await since('sleep', now - 2 * DAY);
  try {
    reading.nights = await readNights(link, sleepFrom, now, {
      bedTime: hasExpandCapability(expandCapabilities, SLEEP_BED_TIME),
      timezone,
    });
  } catch (error) {
    reading.sleepError = errorText(error);
  }
  for (const night of reading.nights)
    await saveSleepSession(db, deviceId, night);
  return reading;
}

async function readNights(
  link: FileLink,
  from: number,
  to: number,
  { bedTime, timezone }: { bedTime: boolean; timezone: string },
): Promise<SleepSessionInput[]> {
  const data = await downloadFile(link, sleepDetailsFileRequest(from, to));
  if (data.length === 0) return [];
  return parseSequenceFile(data).records.flatMap(record => {
    const summary = parseSleepSummary(record);
    if (!summary) return [];
    const start = sleepStagesStart(summary, bedTime);
    const segments =
      start !== undefined && record.details
        ? parseSleepStages(record.details, start)
        : [];
    return [
      {
        recordStart: record.startTime,
        recordEnd: record.endTime,
        timezone,
        summary,
        segments,
      },
    ];
  });
}
