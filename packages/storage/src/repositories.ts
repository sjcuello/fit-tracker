// Writes from the band into the local database. Protocol times are Unix seconds; the database
// stores epoch milliseconds UTC. Each batch of data is saved in the same transaction as its cursor,
// so a crash never leaves the cursor ahead of what was stored.

import type {
  SleepSegment,
  SleepSummary,
  StepSample,
  StressEntry,
  WorkoutTotals,
} from '@fit-tracker/protocols/huawei';

import type { SqlDatabase } from './database.ts';

export const HUAWEI_SOURCE = 'huawei_history';
/** Generated data: never stored under the source of the band. */
export const SIMULATOR_SOURCE = 'simulator';
export type Source = typeof HUAWEI_SOURCE | typeof SIMULATOR_SOURCE;
export type CursorKind = 'steps' | 'sleep' | 'stress' | 'workouts';

const ms = (seconds: number) => seconds * 1000;
const orNull = (value: number | undefined) => value ?? null;

export interface LocalDevice {
  id: string;
  address: string;
  name?: string;
  model?: string;
  firmware?: string;
  capabilities?: unknown;
}

const OWNER_KEY = 'sync.owner';

/** The account this database was first sent to: its data never goes to another one. */
export async function syncOwner(db: SqlDatabase): Promise<string | undefined> {
  const [row] = await db.all<{ value: string }>(
    'SELECT value FROM local_settings WHERE key = ?',
    [OWNER_KEY],
  );
  return row?.value;
}

/** Only once the server accepted the device for that account. An owner is never replaced. */
export async function claimSyncOwner(
  db: SqlDatabase,
  userId: string,
): Promise<void> {
  await db.run(
    'INSERT INTO local_settings (key, value) VALUES (?, ?) ON CONFLICT DO NOTHING',
    [OWNER_KEY, userId],
  );
  if ((await syncOwner(db)) !== userId)
    throw new Error('This database belongs to another account');
}

export async function upsertDevice(
  db: SqlDatabase,
  device: LocalDevice,
  now = Date.now(),
): Promise<void> {
  await db.run(
    `INSERT INTO local_devices (id, address, name, model, firmware, capabilities_json, created_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       address = excluded.address, name = excluded.name, model = excluded.model,
       -- Absent keeps what was known: a reading that could not ask the firmware does not erase it.
       firmware = coalesce(excluded.firmware, firmware),
       capabilities_json = coalesce(excluded.capabilities_json, capabilities_json), last_seen_at = excluded.last_seen_at`,
    [
      device.id,
      device.address,
      device.name ?? null,
      device.model ?? null,
      device.firmware ?? null,
      device.capabilities === undefined
        ? null
        : JSON.stringify(device.capabilities),
      now,
      now,
    ],
  );
}

export async function getCursor(
  db: SqlDatabase,
  deviceId: string,
  kind: CursorKind,
): Promise<number | undefined> {
  const [row] = await db.all<{ cursor: number }>(
    'SELECT cursor FROM sync_cursors WHERE device_id = ? AND kind = ?',
    [deviceId, kind],
  );
  return row?.cursor;
}

async function setCursor(
  tx: SqlDatabase,
  deviceId: string,
  kind: CursorKind,
  cursor: number,
  now: number,
): Promise<void> {
  // The cursor only moves forward: re-reading an older window must not rewind it.
  await tx.run(
    `INSERT INTO sync_cursors (device_id, kind, cursor, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (device_id, kind) DO UPDATE SET cursor = max(cursor, excluded.cursor), updated_at = excluded.updated_at`,
    [deviceId, kind, cursor, now],
  );
}

/**
 * Stores per-minute samples and moves the `steps` cursor to `readUntil` (Unix seconds), atomically.
 * A minute already stored gets a new revision only when a value changed. Returns rows written.
 */
export async function saveStepSamples(
  db: SqlDatabase,
  deviceId: string,
  samples: readonly StepSample[],
  readUntil: number,
  now = Date.now(),
  source: Source = HUAWEI_SOURCE,
): Promise<number> {
  return db.transaction(async tx => {
    let written = 0;
    for (const s of samples) {
      const values = [
        s.steps,
        s.calories,
        s.distance,
        s.heartRate,
        s.spo2,
        s.restingHeartRate,
      ];
      if (s.error || values.every(v => v === undefined)) continue;
      const { changes } = await tx.run(
        `INSERT INTO minute_metrics (device_id, bucket_start, source, steps, calories_raw, distance_raw, heart_rate, spo2, resting_heart_rate, received_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (device_id, bucket_start, source) DO UPDATE SET
           steps = excluded.steps, calories_raw = excluded.calories_raw, distance_raw = excluded.distance_raw,
           heart_rate = excluded.heart_rate, spo2 = excluded.spo2, resting_heart_rate = excluded.resting_heart_rate,
           received_at = excluded.received_at, revision = revision + 1
         WHERE (steps, calories_raw, distance_raw, heart_rate, spo2, resting_heart_rate) IS NOT
               (excluded.steps, excluded.calories_raw, excluded.distance_raw, excluded.heart_rate, excluded.spo2, excluded.resting_heart_rate)`,
        [deviceId, ms(s.timestamp), source, ...values.map(orNull), now],
      );
      written += changes;
    }
    await setCursor(tx, deviceId, 'steps', ms(readUntil), now);
    return written;
  });
}

/** A heart rate byte the band left at 0 or 255 is not a measurement. */
const bpm = (value: number | undefined) => (value !== undefined && value >= 1 && value <= 254 ? value : null);

/**
 * Stores the band's workouts and moves the `workouts` cursor to `readUntil` (Unix seconds), atomically.
 * A workout already stored gets a new revision only when a value changed. Returns rows written.
 */
export async function saveWorkouts(
  db: SqlDatabase,
  deviceId: string,
  workouts: readonly WorkoutTotals[],
  readUntil: number,
  now = Date.now(),
  source: Source = HUAWEI_SOURCE,
): Promise<number> {
  return db.transaction(async tx => {
    let written = 0;
    for (const w of workouts) {
      const { changes } = await tx.run(
        `INSERT INTO workouts (device_id, source, start_at, end_at, activity_code, duration_seconds, steps,
           calories_raw, distance_raw, min_heart_rate, max_heart_rate, received_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (device_id, start_at, source) DO UPDATE SET
           end_at = excluded.end_at, activity_code = excluded.activity_code, duration_seconds = excluded.duration_seconds,
           steps = excluded.steps, calories_raw = excluded.calories_raw, distance_raw = excluded.distance_raw,
           min_heart_rate = excluded.min_heart_rate, max_heart_rate = excluded.max_heart_rate,
           received_at = excluded.received_at, revision = revision + 1
         WHERE (end_at, activity_code, duration_seconds, steps, calories_raw, distance_raw, min_heart_rate, max_heart_rate) IS NOT
               (excluded.end_at, excluded.activity_code, excluded.duration_seconds, excluded.steps, excluded.calories_raw,
                excluded.distance_raw, excluded.min_heart_rate, excluded.max_heart_rate)`,
        [
          deviceId,
          source,
          ms(w.startTime),
          ms(w.endTime),
          orNull(w.type),
          orNull(w.duration),
          orNull(w.steps),
          orNull(w.calories),
          orNull(w.distance),
          bpm(w.minHeartRate),
          bpm(w.maxHeartRate),
          now,
        ],
      );
      written += changes;
    }
    await setCursor(tx, deviceId, 'workouts', ms(readUntil), now);
    return written;
  });
}

/**
 * Stores the band's automatic stress measurements (RRI file), each in the minute it ended, and moves the `stress`
 * cursor to `readUntil` (Unix seconds). Only the stress column changes; a new score is a new revision. A score outside
 * 1–100 is not a measurement and is skipped. Returns rows written.
 */
export async function saveStressEntries(
  db: SqlDatabase,
  deviceId: string,
  entries: readonly StressEntry[],
  readUntil: number,
  now = Date.now(),
  source: Source = HUAWEI_SOURCE,
): Promise<number> {
  return db.transaction(async tx => {
    let written = 0;
    for (const e of entries) {
      if (e.score < 1 || e.score > 100) continue;
      const { changes } = await tx.run(
        `INSERT INTO minute_metrics (device_id, bucket_start, source, stress, received_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (device_id, bucket_start, source) DO UPDATE SET
           stress = excluded.stress, received_at = excluded.received_at, revision = revision + 1
         WHERE stress IS NOT excluded.stress`,
        [deviceId, ms(Math.floor(e.endTime / 60) * 60), source, e.score, now],
      );
      written += changes;
    }
    await setCursor(tx, deviceId, 'stress', ms(readUntil), now);
    return written;
  });
}

export interface SleepSessionInput {
  /** Band record start/end, Unix seconds. */
  recordStart: number;
  recordEnd: number;
  /** IANA zone of the phone when the night was read; the band does not report one. */
  timezone: string;
  summary: SleepSummary;
  segments: readonly SleepSegment[];
}

/**
 * Stores a night (replacing its segments if it was stored before; a change in the summary, the end or
 * the stages is a new revision) and moves the `sleep` cursor. Returns the session id.
 */
export async function saveSleepSession(
  db: SqlDatabase,
  deviceId: string,
  night: SleepSessionInput,
  now = Date.now(),
  source: Source = HUAWEI_SOURCE,
): Promise<string> {
  const id = `${deviceId}:${source}:${night.recordStart}`;
  const s = night.summary;
  return db.transaction(async tx => {
    const { changes } = await tx.run(
      `INSERT INTO sleep_sessions (id, device_id, source, source_record_start, start_at, end_at, timezone,
         sleep_score, avg_hrv, min_hrv_baseline, max_hrv_baseline, avg_heart_rate, avg_spo2, avg_breath_rate, summary_json, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         end_at = excluded.end_at, timezone = excluded.timezone, sleep_score = excluded.sleep_score, avg_hrv = excluded.avg_hrv,
         min_hrv_baseline = excluded.min_hrv_baseline, max_hrv_baseline = excluded.max_hrv_baseline,
         avg_heart_rate = excluded.avg_heart_rate, avg_spo2 = excluded.avg_spo2, avg_breath_rate = excluded.avg_breath_rate,
         summary_json = excluded.summary_json, received_at = excluded.received_at, revision = revision + 1
       WHERE summary_json IS NOT excluded.summary_json OR end_at IS NOT excluded.end_at`,
      [
        id,
        deviceId,
        source,
        ms(night.recordStart),
        ms(night.recordStart),
        ms(night.recordEnd),
        night.timezone,
        orNull(s.sleepScore),
        orNull(s.avgHrv),
        orNull(s.minHrvBaseline),
        orNull(s.maxHrvBaseline),
        orNull(s.avgHeartRate),
        orNull(s.avgOxygenSaturation),
        orNull(s.avgBreathRate),
        JSON.stringify(s),
        now,
      ],
    );
    const segments = night.segments.map(seg => [
      ms(seg.start),
      ms(seg.end),
      seg.stage,
      seg.code,
    ]);
    const stored = await tx.all<{
      start_at: number;
      end_at: number;
      stage: string;
      code: number;
    }>(
      'SELECT start_at, end_at, stage, code FROM sleep_segments WHERE session_id = ? ORDER BY seq',
      [id],
    );
    const same =
      JSON.stringify(
        stored.map(r => [r.start_at, r.end_at, r.stage, r.code]),
      ) === JSON.stringify(segments);
    if (!same) {
      // Only the stages changed: the upsert above did not bump the revision.
      if (changes === 0)
        await tx.run(
          'UPDATE sleep_sessions SET revision = revision + 1, received_at = ? WHERE id = ?',
          [now, id],
        );
      await tx.run('DELETE FROM sleep_segments WHERE session_id = ?', [id]);
      for (const [seq, segment] of segments.entries()) {
        await tx.run(
          'INSERT INTO sleep_segments (session_id, seq, start_at, end_at, stage, code) VALUES (?, ?, ?, ?, ?, ?)',
          [id, seq, ...segment],
        );
      }
    }
    await setCursor(tx, deviceId, 'sleep', ms(night.recordEnd), now);
    return id;
  });
}

export interface HourSummary {
  /** Epoch milliseconds. */
  start: number;
  /** Measured minutes; 0 = no data, and then the values are absent. */
  stepMinutes: number;
  steps?: number;
  /** Small calories, as the band sends them; absent when no minute has them. */
  calories?: number;
  heartRateMinutes: number;
  heartRateMin?: number;
  heartRateMax?: number;
  /** The band's stress scores that ended in this hour; absent when none. */
  stressCount: number;
  stressMin?: number;
  stressMax?: number;
  /** For averages weighted by reading, never a mean of hourly means. */
  stressSum?: number;
  /** SpO2 % of the minutes of this hour that have one; absent when none. */
  spo2Count: number;
  spo2Min?: number;
  spo2Max?: number;
  spo2Sum?: number;
}

/** The hours of [from, to) that have any measured minute. Epoch milliseconds. */
export async function readHours(
  db: SqlDatabase,
  deviceId: string,
  source: Source,
  from: number,
  to: number,
): Promise<HourSummary[]> {
  const rows = await db.all<{
    hour: number;
    step_minutes: number;
    steps: number | null;
    calories: number | null;
    hr_minutes: number;
    hr_min: number | null;
    hr_max: number | null;
    stress_count: number;
    stress_min: number | null;
    stress_max: number | null;
    stress_sum: number | null;
    spo2_count: number;
    spo2_min: number | null;
    spo2_max: number | null;
    spo2_sum: number | null;
  }>(
    `SELECT CAST((bucket_start - ?) / 3600000 AS INTEGER) AS hour, count(steps) AS step_minutes, sum(steps) AS steps, sum(calories_raw) AS calories,
       count(heart_rate) AS hr_minutes, min(heart_rate) AS hr_min, max(heart_rate) AS hr_max,
       count(stress) AS stress_count, min(stress) AS stress_min, max(stress) AS stress_max, sum(stress) AS stress_sum,
       count(spo2) AS spo2_count, min(spo2) AS spo2_min, max(spo2) AS spo2_max, sum(spo2) AS spo2_sum
     FROM minute_metrics WHERE device_id = ? AND source = ? AND bucket_start >= ? AND bucket_start < ?
     GROUP BY hour ORDER BY hour`,
    [from, deviceId, source, from, to],
  );
  return rows.map(r => ({
    start: from + r.hour * 3_600_000,
    stepMinutes: r.step_minutes,
    steps: r.steps ?? undefined,
    calories: r.calories ?? undefined,
    heartRateMinutes: r.hr_minutes,
    heartRateMin: r.hr_min ?? undefined,
    heartRateMax: r.hr_max ?? undefined,
    stressCount: r.stress_count,
    stressMin: r.stress_min ?? undefined,
    stressMax: r.stress_max ?? undefined,
    stressSum: r.stress_sum ?? undefined,
    spo2Count: r.spo2_count,
    spo2Min: r.spo2_min ?? undefined,
    spo2Max: r.spo2_max ?? undefined,
    spo2Sum: r.spo2_sum ?? undefined,
  }));
}

export interface HeartRateSpan {
  /** Epoch milliseconds UTC. */
  start: number;
  min: number;
  max: number;
}

/** Lowest and highest heart rate of each span of `spanMs` from `from`; spans without a measurement are left out, never 0. */
export async function readHeartRate(
  db: SqlDatabase,
  deviceId: string,
  source: Source,
  from: number,
  to: number,
  spanMs: number,
): Promise<HeartRateSpan[]> {
  const rows = await db.all<{ span: number; min: number; max: number }>(
    `SELECT CAST((bucket_start - ?) / ? AS INTEGER) AS span, min(heart_rate) AS min, max(heart_rate) AS max
     FROM minute_metrics WHERE device_id = ? AND source = ? AND bucket_start >= ? AND bucket_start < ? AND heart_rate IS NOT NULL
     GROUP BY span ORDER BY span`,
    [from, spanMs, deviceId, source, from, to],
  );
  return rows.map(r => ({ start: from + r.span * spanMs, min: r.min, max: r.max }));
}
