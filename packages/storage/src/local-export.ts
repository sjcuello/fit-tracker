// What this phone keeps, as one JSON file for the person: the records in the same shape the API takes, with
// every absent value an explicit null (not measured, never 0). No band address or name: they identify it.

import type { SqlDatabase } from './database.ts';
import { minuteRecord, sleepRecord, workoutRecord, type MinuteRow, type SleepRow, type WorkoutRow } from './outbox.ts';

export const LOCAL_EXPORT_VERSION = 1;

/** Keeps every key: an absent value is written as null instead of being left out. */
const withNulls = <T extends object>(record: T) =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, value ?? null]));

// ponytail: the whole history is built in memory; stream it to the file if a year of minutes gets slow.
export async function exportLocal(db: SqlDatabase, now = Date.now()) {
  const devices = await db.all<{ id: string; model: string | null; firmware: string | null; created_at: number }>(
    'SELECT id, model, firmware, created_at FROM local_devices ORDER BY created_at',
  );
  const minutes = await db.all<MinuteRow & { device_id: string }>(
    'SELECT * FROM minute_metrics ORDER BY device_id, bucket_start, source',
  );
  const nights = await db.all<SleepRow & { device_id: string }>(
    'SELECT * FROM sleep_sessions ORDER BY device_id, start_at',
  );
  const workouts = await db.all<WorkoutRow & { device_id: string }>(
    'SELECT * FROM workouts ORDER BY device_id, start_at, source',
  );
  return {
    schemaVersion: LOCAL_EXPORT_VERSION,
    exportedAt: new Date(now).toISOString(),
    devices: devices.map(d => ({
      id: d.id,
      model: d.model,
      firmware: d.firmware,
      createdAt: new Date(d.created_at).toISOString(),
    })),
    minuteMetrics: minutes.map(r => withNulls({ deviceId: r.device_id, ...minuteRecord(r) })),
    sleepSessions: await Promise.all(nights.map(async r => withNulls({ deviceId: r.device_id, ...(await sleepRecord(db, r)) }))),
    workouts: workouts.map(r => withNulls({ deviceId: r.device_id, ...workoutRecord(r) })),
  };
}
