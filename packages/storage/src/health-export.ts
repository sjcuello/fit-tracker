// What the phone writes to the platform health store (change health-connect-workouts, ADR 0015): the band's own readings
// only, as records with a stable id and a version that grows when the data changes, sent in batches with resumable
// progress. The port (Health Connect now, HealthKit later) only translates and writes.

import { healthActivity, workoutName, type HealthActivity } from '@fit-tracker/contracts';

import type { SqlDatabase } from './database.ts';
import { HUAWEI_SOURCE } from './repositories.ts';

/** The data types a person grants one by one. */
export type HealthType = 'exercise' | 'heart_rate' | 'distance' | 'active_calories';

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
  | (Base & { kind: 'workout-kcal'; kcal: number })
  | (Base & { kind: 'workout-distance'; meters: number });

const TYPE_OF: Record<HealthRecord['kind'], HealthType> = {
  workout: 'exercise',
  'workout-hr': 'heart_rate',
  'workout-kcal': 'active_calories',
  'workout-distance': 'distance',
};

export interface HealthWriteResult {
  /** Records the store refused one by one (an overlap, a value out of range); the rest were written. */
  rejected: { id: string; reason: string }[];
}

/** Throws when the whole call fails (call limit, store gone): nothing of that batch counts as accepted. */
export interface HealthPort {
  write(records: HealthRecord[]): Promise<HealthWriteResult>;
}

/** Per source in local_settings. Rows with done < received_at ≤ snapshot and a start after `after` are still to send. */
export interface ExportState {
  done: number;
  snapshot: number | null;
  /** Start of the last workout of the last accepted batch; -1 before the first. */
  after: number;
  /** The types granted in the last run: a newly granted one sends the whole history again. */
  types: HealthType[];
}

export interface ExportResult {
  written: number;
  rejected: HealthWriteResult['rejected'];
  /** Workouts still to send when the run stopped on a failed batch; 0 when it finished. */
  remaining: number;
  /** Whole-call failure, as thrown by the port; the next run resumes from the last accepted batch. */
  failure?: unknown;
}

export const BATCH_LIMIT = 1000;
/** Raised when an iteration changes what goes into a record, so every record of the source is rewritten. */
const GENERATION = { workouts: 1 };
const STATE_KEY = 'health.export.workouts';
const FRESH: ExportState = { done: 0, snapshot: null, after: -1, types: [] };

const recordId = (kind: HealthRecord['kind'], deviceId: string, start: number) => `ft:${kind}:${deviceId}:${start}`;
const versionOf = (generation: number, receivedAt: number) => generation * 1e13 + receivedAt;

async function readState(db: SqlDatabase): Promise<ExportState> {
  const [row] = await db.all<{ value: string }>('SELECT value FROM local_settings WHERE key = ?', [STATE_KEY]);
  return row ? { ...FRESH, ...(JSON.parse(row.value) as Partial<ExportState>) } : FRESH;
}

async function writeState(db: SqlDatabase, state: ExportState): Promise<void> {
  await db.run('INSERT INTO local_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
    STATE_KEY,
    JSON.stringify(state),
  ]);
}

/** Progress back to zero: the next run sends the whole history ("Quitar de Health Connect"). */
export const resetHealthExport = (db: SqlDatabase) => writeState(db, FRESH);

interface Row {
  start_at: number;
  end_at: number;
  activity_code: number | null;
  calories_raw: number | null;
  distance_raw: number | null;
  received_at: number;
}

/** The newest change among workouts and the minutes inside them. */
async function newestChange(db: SqlDatabase, deviceId: string): Promise<number> {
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
}

/** Workouts whose row, or a minute inside them, changed in (done, snapshot], started after `after`, oldest first. */
function changedWorkouts(db: SqlDatabase, deviceId: string, s: ExportState & { snapshot: number }): Promise<Row[]> {
  return db.all<Row>(
    `SELECT w.start_at, w.end_at, w.activity_code, w.calories_raw, w.distance_raw, w.received_at FROM workouts w
     WHERE w.device_id = ? AND w.source = ? AND w.start_at > ? AND (
       (w.received_at > ? AND w.received_at <= ?) OR EXISTS (
         SELECT 1 FROM minute_metrics m WHERE m.device_id = w.device_id AND m.source = w.source
           AND m.bucket_start >= w.start_at AND m.bucket_start < w.end_at AND m.received_at > ? AND m.received_at <= ?))
     ORDER BY w.start_at`,
    [deviceId, HUAWEI_SOURCE, s.after, s.done, s.snapshot, s.done, s.snapshot],
  );
}

/** The records of one workout: the session, and each measured value inside its window. Absent values give no record. */
async function workoutRecords(db: SqlDatabase, deviceId: string, w: Row): Promise<HealthRecord[]> {
  const minutes = await db.all<{ time: number; bpm: number | null; received_at: number }>(
    `SELECT bucket_start AS time, heart_rate AS bpm, received_at FROM minute_metrics
     WHERE device_id = ? AND source = ? AND bucket_start >= ? AND bucket_start < ? ORDER BY bucket_start`,
    [deviceId, HUAWEI_SOURCE, w.start_at, w.end_at],
  );
  const base = (kind: HealthRecord['kind'], receivedAt = w.received_at) => ({
    id: recordId(kind, deviceId, w.start_at),
    version: versionOf(GENERATION.workouts, receivedAt),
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
  if (w.calories_raw !== null) records.push({ ...base('workout-kcal'), kind: 'workout-kcal', kcal: w.calories_raw });
  if (w.distance_raw !== null) records.push({ ...base('workout-distance'), kind: 'workout-distance', meters: w.distance_raw });
  return records;
}

/** Whole workouts per batch, up to BATCH_LIMIT records each. */
function batches(workouts: { start: number; records: HealthRecord[] }[]) {
  const out: { last: number; records: HealthRecord[] }[] = [];
  for (const w of workouts) {
    const current = out.at(-1);
    if (current && current.records.length + w.records.length <= BATCH_LIMIT) {
      current.records.push(...w.records);
      current.last = w.start;
    } else out.push({ last: w.start, records: [...w.records] });
  }
  return out;
}

/**
 * Sends what changed since the last run, oldest first, only of the granted types. Progress moves after each accepted
 * batch; a failed call stops the run and the next one resumes there, so nothing accepted is sent again.
 */
export async function exportToHealth(db: SqlDatabase, deviceId: string, port: HealthPort, granted: readonly HealthType[]): Promise<ExportResult> {
  const result: ExportResult = { written: 0, rejected: [], remaining: 0 };
  // Nothing granted: nothing counts as sent.
  if (!granted.length) return result;
  const stored = await readState(db);
  const fresh = granted.some((t) => !stored.types.includes(t));
  const state = { ...(fresh ? FRESH : stored), types: [...granted] };
  const run = { ...state, snapshot: state.snapshot ?? (await newestChange(db, deviceId)) };
  const workouts = [];
  for (const row of await changedWorkouts(db, deviceId, run)) {
    const records = (await workoutRecords(db, deviceId, row)).filter((r) => granted.includes(TYPE_OF[r.kind]));
    workouts.push({ start: row.start_at, records });
  }
  let sent = 0;
  for (const batch of batches(workouts)) {
    if (batch.records.length) {
      try {
        const { rejected } = await port.write(batch.records);
        result.written += batch.records.length - rejected.length;
        result.rejected.push(...rejected);
      } catch (failure) {
        await writeState(db, run);
        return { ...result, remaining: workouts.length - sent, failure };
      }
    }
    sent = workouts.findIndex((w) => w.start === batch.last) + 1;
    run.after = batch.last;
    await writeState(db, run);
  }
  await writeState(db, { ...run, done: run.snapshot, snapshot: null, after: -1 });
  return result;
}
