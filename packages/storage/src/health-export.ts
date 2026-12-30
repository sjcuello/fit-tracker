// What the phone writes to the platform health store (change health-connect-workouts, ADR 0015): the band's own readings
// only, as records with a stable id and a version that grows when the data changes, sent in batches with resumable
// progress. The port (Health Connect now, HealthKit later) only translates and writes.

import { healthActivity, workoutName, type HealthActivity } from '@fit-tracker/contracts';

import type { SqlDatabase } from './database.ts';
import { HUAWEI_SOURCE } from './repositories.ts';

/** The data types a person grants one by one. */
export type HealthType = 'exercise' | 'heart_rate' | 'distance' | 'active_calories' | 'steps';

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
  | (Base & { kind: 'workout-hr'; samples: { time: number; bpm: number }[] })
  | (Base & { kind: 'steps15'; count: number })
  | (Base & { kind: 'kcal15'; kcal: number })
  | (Base & { kind: 'distance15'; meters: number });

const TYPE_OF: Record<HealthRecord['kind'], HealthType> = {
  workout: 'exercise',
  'workout-hr': 'heart_rate',
  steps15: 'steps',
  kcal15: 'active_calories',
  distance15: 'distance',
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

/** One workout or one 15-minute slot, with its records; it goes whole into one batch. */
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

/** The session, and the heart rate of each measured minute inside it. Its kcal and distance are in the 15-minute slots. */
async function workoutRecords(db: SqlDatabase, deviceId: string, w: WorkoutRow, generation: number): Promise<HealthRecord[]> {
  const minutes = await db.all<{ time: number; bpm: number | null; received_at: number }>(
    `SELECT bucket_start AS time, heart_rate AS bpm, received_at FROM minute_metrics
     WHERE device_id = ? AND source = ? AND bucket_start >= ? AND bucket_start < ? ORDER BY bucket_start`,
    [deviceId, HUAWEI_SOURCE, w.start_at, w.end_at],
  );
  const base = (kind: HealthRecord['kind'], receivedAt = w.received_at) => ({
    id: recordId(kind, deviceId, w.start_at),
    version: versionOf(generation, receivedAt),
    start: w.start_at,
    end: w.end_at,
  });
  const code = w.activity_code ?? undefined;
  const records: HealthRecord[] = [{ ...base('workout'), kind: 'workout', activity: healthActivity(code), title: workoutName(code) }];
  const samples = minutes.flatMap((m) => (m.bpm === null ? [] : [{ time: m.time, bpm: m.bpm }]));
  if (samples.length) {
    const newest = Math.max(w.received_at, ...minutes.map((m) => m.received_at));
    records.push({ ...base('workout-hr', newest), kind: 'workout-hr', samples });
  }
  return records;
}

const WORKOUTS: Source = {
  key: 'health.export.workouts',
  generation: 1,
  types: ['exercise', 'heart_rate'],
  async newest(db, deviceId) {
    const [row] = await db.all<{ at: number | null }>(
      `SELECT max(at) AS at FROM (
         SELECT max(received_at) AS at FROM workouts WHERE device_id = ? AND source = ?
         UNION ALL
         SELECT max(m.received_at) FROM workouts w JOIN minute_metrics m
           ON m.device_id = w.device_id AND m.source = w.source AND m.bucket_start >= w.start_at AND m.bucket_start < w.end_at
         WHERE w.device_id = ? AND w.source = ?)`,
      [deviceId, HUAWEI_SOURCE, deviceId, HUAWEI_SOURCE],
    );
    return row?.at ?? 0;
  },
  /** Workouts whose row, or a minute inside them, changed in (done, snapshot]. */
  async changed(db, deviceId, s, generation) {
    const rows = await db.all<WorkoutRow>(
      `SELECT w.start_at, w.end_at, w.activity_code, w.received_at FROM workouts w
       WHERE w.device_id = ? AND w.source = ? AND w.start_at > ? AND (
         (w.received_at > ? AND w.received_at <= ?) OR EXISTS (
           SELECT 1 FROM minute_metrics m WHERE m.device_id = w.device_id AND m.source = w.source
             AND m.bucket_start >= w.start_at AND m.bucket_start < w.end_at AND m.received_at > ? AND m.received_at <= ?))
       ORDER BY w.start_at`,
      [deviceId, HUAWEI_SOURCE, s.after, s.done, s.snapshot, s.done, s.snapshot],
    );
    const items = [];
    for (const row of rows) items.push({ start: row.start_at, records: await workoutRecords(db, deviceId, row, generation) });
    return items;
  },
};

interface SlotRow {
  start: number;
  steps: number | null;
  cal: number | null;
  meters: number | null;
  received_at: number;
}

const MINUTES: Source = {
  key: 'health.export.minutes',
  generation: 1,
  types: ['steps', 'active_calories', 'distance'],
  async newest(db, deviceId) {
    const [row] = await db.all<{ at: number | null }>('SELECT max(received_at) AS at FROM minute_metrics WHERE device_id = ? AND source = ?', [
      deviceId,
      HUAWEI_SOURCE,
    ]);
    return row?.at ?? 0;
  },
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

const SOURCES = [WORKOUTS, MINUTES];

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
 * Iteration 1 wrote each workout's kcal and distance; the 15-minute slots now hold those minutes, so they are deleted
 * once, by id, and the day does not count them twice. Pending per type: one without permission cannot be deleted yet.
 */
const CLEANUP_KEY = 'health.export.cleanup';
const OLD_KINDS = { active_calories: 'workout-kcal', distance: 'workout-distance' } as const;

async function cleanUp(db: SqlDatabase, deviceId: string, port: HealthPort, granted: readonly HealthType[]): Promise<void> {
  const pending = (await readSetting<(keyof typeof OLD_KINDS)[]>(db, CLEANUP_KEY)) ?? ['active_calories', 'distance'];
  const now = pending.filter((t) => granted.includes(t));
  if (!now.length) return;
  const starts = await db.all<{ start_at: number }>('SELECT start_at FROM workouts WHERE device_id = ? AND source = ?', [deviceId, HUAWEI_SOURCE]);
  for (const type of now) {
    const ids = starts.map((w) => `ft:${OLD_KINDS[type]}:${deviceId}:${w.start_at}`);
    for (let i = 0; i < ids.length; i += BATCH_LIMIT) await port.removeIds(type, ids.slice(i, i + BATCH_LIMIT));
  }
  await writeSetting(
    db,
    CLEANUP_KEY,
    pending.filter((t) => !now.includes(t)),
  );
}

/**
 * Sends what changed since the last run, oldest first, only of the granted types: workouts, then the day's 15-minute
 * slots. Progress moves after each accepted batch; a failed call stops the run and the next one resumes there.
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
