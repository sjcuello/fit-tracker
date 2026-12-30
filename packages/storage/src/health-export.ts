// What the phone writes to the platform health store (change health-connect-workouts, ADR 0015): the band's own readings
// only, as records with a stable id and a version that grows when the data changes, sent in batches with resumable
// progress. The port (Health Connect now, HealthKit later) only translates and writes.

import { healthActivity, workoutName, type HealthActivity } from '@fit-tracker/contracts';
import type { SleepStage } from '@fit-tracker/protocols/huawei';

import type { SqlDatabase } from './database.ts';
import { HUAWEI_SOURCE } from './repositories.ts';

/** The data types a person grants one by one. */
export type HealthType = 'exercise' | 'heart_rate' | 'distance' | 'active_calories' | 'steps' | 'oxygen_saturation' | 'sleep';

interface Base {
  /** `ft:<kind>:<deviceId>:<startMs>`: the same data always lands on the same record. */
  id: string;
  /** generation × 10^13 + the newest received_at of the rows it is made of. */
  version: number;
  /** Epoch milliseconds; end exclusive. */
  start: number;
  end: number;
}

export type HealthRecord =
  | (Base & { kind: 'workout'; activity: HealthActivity; title: string })
  | (Base & { kind: 'steps15'; count: number })
  | (Base & { kind: 'kcal15'; kcal: number })
  | (Base & { kind: 'distance15'; meters: number })
  | (Base & { kind: 'hr60'; samples: { time: number; bpm: number }[] })
  /** A spot measurement: start is its time, end the same. */
  | (Base & { kind: 'spo2'; percent: number })
  /** A night in the zone it was read in; no score, HRV or breathing (they have no type or are not ours to claim). */
  | (Base & { kind: 'sleep'; zone: string; stages: { start: number; end: number; stage: SleepStage }[] });

const TYPE_OF: Record<HealthRecord['kind'], HealthType> = {
  workout: 'exercise',
  steps15: 'steps',
  kcal15: 'active_calories',
  distance15: 'distance',
  hr60: 'heart_rate',
  spo2: 'oxygen_saturation',
  sleep: 'sleep',
};

export interface HealthWriteResult {
  /** Records the store refused one by one (an overlap, a value out of range); the rest were written. */
  rejected: { id: string; reason: string }[];
}

/** Throws when the whole call fails (call limit, store gone): nothing of that batch counts as accepted. */
export interface HealthPort {
  write(records: HealthRecord[]): Promise<HealthWriteResult>;
  /** Deletes this app's records of a type by their ids; ids it never wrote are ignored. */
  removeIds(type: HealthType, ids: string[]): Promise<void>;
}

/** Per source in local_settings. Rows with done < received_at ≤ snapshot and a start after `after` are still to send. */
interface ExportState {
  done: number;
  snapshot: number | null;
  /** Start of the last item of the last accepted batch; -1 before the first. */
  after: number;
  /** The source's types granted in the last run: a newly granted one sends its whole history again. */
  types: HealthType[];
}

export interface ExportResult {
  written: number;
  rejected: HealthWriteResult['rejected'];
  /** Records still to send when the run stopped on a failed call; 0 when it finished. */
  remaining: number;
  /** Whole-call failure, as thrown by the port; the next run resumes from the last accepted batch. */
  failure?: unknown;
}

/** One workout or one slot of time, with its records; it goes whole into one batch. */
interface Item {
  start: number;
  records: HealthRecord[];
}

interface Source {
  key: string;
  /** Raised when an iteration changes what goes into a record, so every record of the source is rewritten. */
  generation: number;
  types: readonly HealthType[];
  newest(db: SqlDatabase, deviceId: string): Promise<number>;
  changed(db: SqlDatabase, deviceId: string, s: ExportState & { snapshot: number }, generation: number): Promise<Item[]>;
}

export const BATCH_LIMIT = 1000;
const SLOT = 15 * 60_000;
const HOUR = 3_600_000;
const FRESH: ExportState = { done: 0, snapshot: null, after: -1, types: [] };

const recordId = (kind: HealthRecord['kind'], deviceId: string, start: number) => `ft:${kind}:${deviceId}:${start}`;
const versionOf = (generation: number, receivedAt: number) => generation * 1e13 + receivedAt;

async function readSetting<T>(db: SqlDatabase, key: string): Promise<T | undefined> {
  const [row] = await db.all<{ value: string }>('SELECT value FROM local_settings WHERE key = ?', [key]);
  return row && (JSON.parse(row.value) as T);
}

async function writeSetting(db: SqlDatabase, key: string, value: unknown): Promise<void> {
  await db.run('INSERT INTO local_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
    key,
    JSON.stringify(value),
  ]);
}

interface WorkoutRow {
  start_at: number;
  end_at: number;
  activity_code: number | null;
  received_at: number;
}

const WORKOUTS: Source = {
  key: 'health.export.workouts',
  generation: 1,
  types: ['exercise'],
  async newest(db, deviceId) {
    const [row] = await db.all<{ at: number | null }>('SELECT max(received_at) AS at FROM workouts WHERE device_id = ? AND source = ?', [
      deviceId,
      HUAWEI_SOURCE,
    ]);
    return row?.at ?? 0;
  },
  /** The session only: its heart rate, kcal and distance are in the day's slots. */
  async changed(db, deviceId, s, generation) {
    const rows = await db.all<WorkoutRow>(
      `SELECT start_at, end_at, activity_code, received_at FROM workouts
       WHERE device_id = ? AND source = ? AND start_at > ? AND received_at > ? AND received_at <= ? ORDER BY start_at`,
      [deviceId, HUAWEI_SOURCE, s.after, s.done, s.snapshot],
    );
    return rows.map((w) => {
      const code = w.activity_code ?? undefined;
      const record: HealthRecord = {
        kind: 'workout',
        id: recordId('workout', deviceId, w.start_at),
        version: versionOf(generation, w.received_at),
        start: w.start_at,
        end: w.end_at,
        activity: healthActivity(code),
        title: workoutName(code),
      };
      return { start: w.start_at, records: [record] };
    });
  },
};

interface SlotRow {
  start: number;
  steps: number | null;
  cal: number | null;
  meters: number | null;
  received_at: number;
}

async function newestMinute(db: SqlDatabase, deviceId: string): Promise<number> {
  const [row] = await db.all<{ at: number | null }>('SELECT max(received_at) AS at FROM minute_metrics WHERE device_id = ? AND source = ?', [
    deviceId,
    HUAWEI_SOURCE,
  ]);
  return row?.at ?? 0;
}

const MINUTES: Source = {
  key: 'health.export.minutes',
  generation: 1,
  types: ['steps', 'active_calories', 'distance'],
  newest: newestMinute,
  /**
   * The whole 15-minute slots (aligned in UTC, so also in Córdoba's whole-hour offset) where a minute changed. Minute
   * values are deltas, so a slot is their sum; a NULL sum (no minute with that value) gives no record.
   */
  async changed(db, deviceId, s, generation) {
    const rows = await db.all<SlotRow>(
      `WITH changed AS (
         SELECT DISTINCT bucket_start - bucket_start % ${SLOT} AS start FROM minute_metrics
         WHERE device_id = ? AND source = ? AND received_at > ? AND received_at <= ?)
       SELECT c.start, sum(m.steps) AS steps, sum(m.calories_raw) AS cal, sum(m.distance_raw) AS meters, max(m.received_at) AS received_at
       FROM changed c JOIN minute_metrics m
         ON m.device_id = ? AND m.source = ? AND m.bucket_start >= c.start AND m.bucket_start < c.start + ${SLOT}
       WHERE c.start > ?
       GROUP BY c.start ORDER BY c.start`,
      [deviceId, HUAWEI_SOURCE, s.done, s.snapshot, deviceId, HUAWEI_SOURCE, s.after],
    );
    return rows.map((r) => {
      const base = (kind: HealthRecord['kind']) => ({
        id: recordId(kind, deviceId, r.start),
        version: versionOf(generation, r.received_at),
        start: r.start,
        end: r.start + SLOT,
      });
      const records: HealthRecord[] = [];
      // Health Connect takes no 0-step record; a slot of 0 steps adds nothing to the day anyway.
      if (r.steps) records.push({ ...base('steps15'), kind: 'steps15', count: r.steps });
      // The band's per-minute calories are in cal.
      if (r.cal !== null) records.push({ ...base('kcal15'), kind: 'kcal15', kcal: r.cal / 1000 });
      if (r.meters !== null) records.push({ ...base('distance15'), kind: 'distance15', meters: r.meters });
      return { start: r.start, records };
    });
  },
};

interface VitalRow {
  hour: number;
  time: number;
  bpm: number | null;
  spo2: number | null;
  received_at: number;
}

const VITALS: Source = {
  key: 'health.export.vitals',
  generation: 1,
  types: ['heart_rate', 'oxygen_saturation'],
  newest: newestMinute,
  /** The whole hours where a minute changed: one heart rate record with a sample per measured minute, and each SpO2. */
  async changed(db, deviceId, s, generation) {
    const rows = await db.all<VitalRow>(
      `WITH changed AS (
         SELECT DISTINCT bucket_start - bucket_start % ${HOUR} AS hour FROM minute_metrics
         WHERE device_id = ? AND source = ? AND received_at > ? AND received_at <= ?)
       SELECT c.hour, m.bucket_start AS time, m.heart_rate AS bpm, m.spo2, m.received_at
       FROM changed c JOIN minute_metrics m
         ON m.device_id = ? AND m.source = ? AND m.bucket_start >= c.hour AND m.bucket_start < c.hour + ${HOUR}
       WHERE c.hour > ? AND (m.heart_rate IS NOT NULL OR m.spo2 IS NOT NULL)
       ORDER BY m.bucket_start`,
      [deviceId, HUAWEI_SOURCE, s.done, s.snapshot, deviceId, HUAWEI_SOURCE, s.after],
    );
    const items: Item[] = [];
    for (const r of rows) {
      if (items.at(-1)?.start !== r.hour) items.push({ start: r.hour, records: [] });
      const records = items.at(-1)!.records;
      if (r.spo2 !== null) {
        const spot = { id: recordId('spo2', deviceId, r.time), version: versionOf(generation, r.received_at), start: r.time, end: r.time };
        records.push({ ...spot, kind: 'spo2', percent: r.spo2 });
      }
      if (r.bpm === null) continue;
      const hr = records.find((x) => x.kind === 'hr60');
      if (hr?.kind === 'hr60') {
        hr.samples.push({ time: r.time, bpm: r.bpm });
        hr.version = Math.max(hr.version, versionOf(generation, r.received_at));
      } else {
        const base = { id: recordId('hr60', deviceId, r.hour), version: versionOf(generation, r.received_at), start: r.hour, end: r.hour + HOUR };
        records.push({ ...base, kind: 'hr60', samples: [{ time: r.time, bpm: r.bpm }] });
      }
    }
    return items;
  },
};

interface NightRow {
  start_at: number;
  end_at: number;
  timezone: string;
  received_at: number;
  seg_start: number | null;
  seg_end: number | null;
  stage: SleepStage | null;
}

const SLEEP: Source = {
  key: 'health.export.sleep',
  generation: 1,
  types: ['sleep'],
  async newest(db, deviceId) {
    const [row] = await db.all<{ at: number | null }>('SELECT max(received_at) AS at FROM sleep_sessions WHERE device_id = ? AND source = ?', [
      deviceId,
      HUAWEI_SOURCE,
    ]);
    return row?.at ?? 0;
  },
  /** Each changed night whole, with its stages. A corrected night keeps its start, so it lands on the same record. */
  async changed(db, deviceId, s, generation) {
    const rows = await db.all<NightRow>(
      `SELECT n.start_at, n.end_at, n.timezone, n.received_at, g.start_at AS seg_start, g.end_at AS seg_end, g.stage
       FROM sleep_sessions n LEFT JOIN sleep_segments g ON g.session_id = n.id
       WHERE n.device_id = ? AND n.source = ? AND n.start_at > ? AND n.received_at > ? AND n.received_at <= ?
       ORDER BY n.start_at, g.seq`,
      [deviceId, HUAWEI_SOURCE, s.after, s.done, s.snapshot],
    );
    const items: Item[] = [];
    for (const r of rows) {
      if (items.at(-1)?.start !== r.start_at) {
        const night: HealthRecord = {
          kind: 'sleep',
          id: recordId('sleep', deviceId, r.start_at),
          version: versionOf(generation, r.received_at),
          start: r.start_at,
          end: r.end_at,
          zone: r.timezone,
          stages: [],
        };
        items.push({ start: r.start_at, records: [night] });
      }
      const night = items.at(-1)!.records[0]!;
      if (night.kind !== 'sleep' || r.seg_start === null || r.seg_end === null || r.stage === null) continue;
      // The band adds the time awake before falling asleep (and sometimes after waking) outside the night; Health
      // Connect refuses stages outside the session, and the app's night does not count them either.
      const start = Math.max(r.seg_start, night.start);
      const end = Math.min(r.seg_end, night.end);
      if (end > start) night.stages.push({ start, end, stage: r.stage });
    }
    return items;
  },
};

const SOURCES = [WORKOUTS, MINUTES, VITALS, SLEEP];

/** Progress back to zero: the next run sends the whole history ("Quitar de Health Connect"). */
export async function resetHealthExport(db: SqlDatabase): Promise<void> {
  for (const source of SOURCES) await writeSetting(db, source.key, FRESH);
}

/** Whole items per batch, up to BATCH_LIMIT records each. */
function batches(items: Item[]) {
  const out: { last: number; records: HealthRecord[] }[] = [];
  for (const item of items) {
    const current = out.at(-1);
    if (current && current.records.length + item.records.length <= BATCH_LIMIT) {
      current.records.push(...item.records);
      current.last = item.start;
    } else out.push({ last: item.start, records: [...item.records] });
  }
  return out;
}

async function exportSource(
  db: SqlDatabase,
  deviceId: string,
  port: HealthPort,
  granted: readonly HealthType[],
  source: Source,
  result: ExportResult,
): Promise<void> {
  const types = source.types.filter((t) => granted.includes(t));
  // Nothing granted: nothing counts as sent.
  if (!types.length) return;
  const stored = { ...FRESH, ...(await readSetting<ExportState>(db, source.key)) };
  const fresh = types.some((t) => !stored.types.includes(t));
  const state = { ...(fresh ? FRESH : stored), types };
  const run = { ...state, snapshot: state.snapshot ?? (await source.newest(db, deviceId)) };
  const items = (await source.changed(db, deviceId, run, source.generation)).map((item) => ({
    ...item,
    records: item.records.filter((r) => types.includes(TYPE_OF[r.kind])),
  }));
  let sent = 0;
  for (const batch of batches(items)) {
    if (batch.records.length) {
      try {
        const { rejected } = await port.write(batch.records);
        result.written += batch.records.length - rejected.length;
        result.rejected.push(...rejected);
      } catch (failure) {
        await writeSetting(db, source.key, run);
        result.failure = failure;
        result.remaining = items.slice(sent).reduce((n, item) => n + item.records.length, 0);
        return;
      }
    }
    sent = items.findIndex((item) => item.start === batch.last) + 1;
    run.after = batch.last;
    await writeSetting(db, source.key, run);
  }
  await writeSetting(db, source.key, { ...run, done: run.snapshot, snapshot: null, after: -1 });
}

/**
 * Records of iteration 1 now held by the day's slots: each workout's kcal and distance (iteration 2) and heart rate
 * (iteration 3). Deleted once by id, so the day does not count them twice; each kind when its type is granted, since
 * deleting needs the permission.
 */
const REMOVED_KEY = 'health.export.removed';
const OLD_KINDS = [
  { kind: 'workout-kcal', type: 'active_calories' },
  { kind: 'workout-distance', type: 'distance' },
  { kind: 'workout-hr', type: 'heart_rate' },
] as const;

async function cleanUp(db: SqlDatabase, deviceId: string, port: HealthPort, granted: readonly HealthType[]): Promise<void> {
  const removed = (await readSetting<string[]>(db, REMOVED_KEY)) ?? [];
  const now = OLD_KINDS.filter((old) => !removed.includes(old.kind) && granted.includes(old.type));
  if (!now.length) return;
  const starts = await db.all<{ start_at: number }>('SELECT start_at FROM workouts WHERE device_id = ? AND source = ?', [deviceId, HUAWEI_SOURCE]);
  for (const { kind, type } of now) {
    const ids = starts.map((w) => `ft:${kind}:${deviceId}:${w.start_at}`);
    for (let i = 0; i < ids.length; i += BATCH_LIMIT) await port.removeIds(type, ids.slice(i, i + BATCH_LIMIT));
  }
  await writeSetting(db, REMOVED_KEY, [...removed, ...now.map((old) => old.kind)]);
}

/**
 * Sends what changed since the last run, oldest first, only of the granted types: workouts, then the day's 15-minute
 * slots, then its hours of heart rate and SpO2, then the nights. Progress moves after each accepted batch; a failed call stops the run and the next one resumes there.
 */
export async function exportToHealth(db: SqlDatabase, deviceId: string, port: HealthPort, granted: readonly HealthType[]): Promise<ExportResult> {
  const result: ExportResult = { written: 0, rejected: [], remaining: 0 };
  try {
    await cleanUp(db, deviceId, port, granted);
  } catch (failure) {
    return { ...result, failure };
  }
  for (const source of SOURCES) {
    await exportSource(db, deviceId, port, granted, source, result);
    if (result.failure) break;
  }
  return result;
}
