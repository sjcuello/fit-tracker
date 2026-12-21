// Outbox (ADR 0006, master §8): immutable batches of local records, retried with the same id and
// bytes until the server confirms the whole batch. Nothing is ever dropped silently.

import {
  apiErrorSchema,
  canonicalJson,
  MAX_BATCH_BYTES,
  MAX_BATCH_RECORDS,
  SYNC_SCHEMA_VERSION,
  syncBatchAckSchema,
  syncRecordSchema,
  type SyncBatch,
  type SyncRecord,
} from '@fit-tracker/contracts';

import type { SqlDatabase } from './database.ts';

/** A batch still in flight after this long belongs to a process that died. */
const LEASE_MS = 5 * 60_000;
const BACKOFF_BASE_MS = 30_000;
const BACKOFF_MAX_MS = 2 * 60 * 60_000;

export interface OutboxDeps {
  sha256: (data: Uint8Array) => Promise<Uint8Array>;
  randomBytes: (length: number) => Uint8Array;
  now?: () => number;
}

export interface SendResult {
  status: number;
  /** Parsed JSON body, or undefined when it is not JSON. */
  body?: unknown;
  retryAfterMs?: number;
}
/** POSTs the exact payload. Throws when there is no response (offline, timeout). */
export type SendBatch = (payload: string) => Promise<SendResult>;

export interface SyncSummary {
  acked: number;
  retryLater: number;
  blocked: number;
  deadLetter: number;
}

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

/** UUID v4. */
export function uuid(randomBytes: OutboxDeps['randomBytes']): string {
  const b = randomBytes(16);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  return toHex(b).replace(
    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
    '$1-$2-$3-$4-$5',
  );
}

const utf8 = new TextEncoder();
const clock = (deps: OutboxDeps) => (deps.now ?? Date.now)();
const iso = (ms: number) => new Date(ms).toISOString();
const present = (value: number | null) => value ?? undefined;

export interface MinuteRow {
  bucket_start: number;
  source: string;
  steps: number | null;
  calories_raw: number | null;
  distance_raw: number | null;
  heart_rate: number | null;
  spo2: number | null;
  resting_heart_rate: number | null;
  stress: number | null;
  received_at: number;
  revision: number;
}
export interface SleepRow {
  id: string;
  source: string;
  start_at: number;
  end_at: number;
  timezone: string;
  sleep_score: number | null;
  avg_hrv: number | null;
  min_hrv_baseline: number | null;
  max_hrv_baseline: number | null;
  avg_heart_rate: number | null;
  avg_spo2: number | null;
  avg_breath_rate: number | null;
  received_at: number;
  revision: number;
}

export interface WorkoutRow {
  source: string;
  start_at: number;
  end_at: number;
  activity_code: number | null;
  duration_seconds: number | null;
  steps: number | null;
  calories_raw: number | null;
  distance_raw: number | null;
  min_heart_rate: number | null;
  max_heart_rate: number | null;
  received_at: number;
  revision: number;
}

// `source` is free text in the database: the contract validates it before queueing.
export const minuteRecord = (r: MinuteRow) => ({
  type: 'minute_metrics',
  source: r.source,
  startAt: iso(r.bucket_start),
  revision: r.revision,
  receivedAt: iso(r.received_at),
  stepsDelta: present(r.steps),
  caloriesRaw: present(r.calories_raw),
  distanceRaw: present(r.distance_raw),
  heartRateBpm: present(r.heart_rate),
  restingHeartRateBpm: present(r.resting_heart_rate),
  spo2Percent: present(r.spo2),
  stressScore: present(r.stress),
});

export const workoutRecord = (r: WorkoutRow) => ({
  type: 'workout',
  source: r.source,
  startAt: iso(r.start_at),
  endAt: iso(r.end_at),
  revision: r.revision,
  receivedAt: iso(r.received_at),
  activityCode: present(r.activity_code),
  durationSeconds: present(r.duration_seconds),
  steps: present(r.steps),
  caloriesRaw: present(r.calories_raw),
  distanceRaw: present(r.distance_raw),
  minHeartRateBpm: present(r.min_heart_rate),
  maxHeartRateBpm: present(r.max_heart_rate),
});

export async function sleepRecord(tx: SqlDatabase, r: SleepRow) {
  const segments = await tx.all<{
    start_at: number;
    end_at: number;
    stage: string;
    code: number;
  }>(
    'SELECT start_at, end_at, stage, code FROM sleep_segments WHERE session_id = ? ORDER BY seq',
    [r.id],
  );
  return {
    type: 'sleep_session',
    source: r.source,
    startAt: iso(r.start_at),
    endAt: iso(r.end_at),
    timezone: r.timezone,
    revision: r.revision,
    receivedAt: iso(r.received_at),
    sleepScore: present(r.sleep_score),
    avgHrvMs: present(r.avg_hrv),
    minHrvBaselineMs: present(r.min_hrv_baseline),
    maxHrvBaselineMs: present(r.max_hrv_baseline),
    avgHeartRateBpm: present(r.avg_heart_rate),
    avgSpo2Percent: present(r.avg_spo2),
    avgBreathsPerMinute: present(r.avg_breath_rate),
    segments: segments.map(s => ({
      startAt: iso(s.start_at),
      endAt: iso(s.end_at),
      stage: s.stage,
      code: s.code,
    })),
  };
}

async function insertBatch(
  tx: SqlDatabase,
  deviceId: string,
  records: readonly unknown[],
  deps: OutboxDeps,
  error?: string,
): Promise<void> {
  const now = clock(deps);
  const batchId = uuid(deps.randomBytes);
  const payload = canonicalJson({
    schemaVersion: SYNC_SCHEMA_VERSION,
    batchId,
    deviceId,
    generatedAt: iso(now),
    records,
  });
  await tx.run(
    'INSERT INTO outbox_batches (batch_id, payload_hash, payload, status, created_at, error) VALUES (?, ?, ?, ?, ?, ?)',
    [
      batchId,
      toHex(await deps.sha256(utf8.encode(payload))),
      payload,
      error ? 'dead_letter' : 'pending',
      now,
      error ?? null,
    ],
  );
}

/** Splits in order by record count and size; the envelope gets 1 KiB of margin. */
function chunk(records: readonly SyncRecord[]): SyncRecord[][] {
  const chunks: SyncRecord[][] = [];
  let size = Infinity;
  for (const record of records) {
    const bytes = utf8.encode(canonicalJson(record)).length + 1;
    if (
      size + bytes > MAX_BATCH_BYTES - 1024 ||
      chunks.at(-1)!.length >= MAX_BATCH_RECORDS
    ) {
      chunks.push([]);
      size = 0;
    }
    chunks.at(-1)!.push(record);
    size += bytes;
  }
  return chunks;
}

/**
 * Puts every revision not queued yet in new batches, in one transaction. A record that breaks the
 * contract goes to its own dead-letter batch so it does not hold back the rest.
 */
export async function queueBatches(
  db: SqlDatabase,
  deviceId: string,
  deps: OutboxDeps,
): Promise<void> {
  await db.transaction(async tx => {
    // ponytail: loads the whole backlog; page it if months offline make it too big for memory.
    const where = 'WHERE device_id = ? AND queued_revision IS NOT revision';
    const minutes = await tx.all<MinuteRow>(
      `SELECT * FROM minute_metrics ${where} ORDER BY bucket_start`,
      [deviceId],
    );
    const nights = await tx.all<SleepRow>(
      `SELECT * FROM sleep_sessions ${where} ORDER BY start_at`,
      [deviceId],
    );
    const workouts = await tx.all<WorkoutRow>(
      `SELECT * FROM workouts ${where} ORDER BY start_at`,
      [deviceId],
    );
    const candidates: unknown[] = minutes.map(minuteRecord);
    for (const night of nights) candidates.push(await sleepRecord(tx, night));
    candidates.push(...workouts.map(workoutRecord));

    const valid: SyncRecord[] = [];
    const invalid: unknown[] = [];
    for (const candidate of candidates) {
      const parsed = syncRecordSchema.safeParse(candidate);
      if (parsed.success) valid.push(parsed.data);
      else invalid.push(candidate);
    }
    for (const records of chunk(valid))
      await insertBatch(tx, deviceId, records, deps);
    if (invalid.length > 0)
      await insertBatch(tx, deviceId, invalid, deps, 'invalid_record');

    for (const table of ['minute_metrics', 'sleep_sessions', 'workouts'])
      await tx.run(`UPDATE ${table} SET queued_revision = revision ${where}`, [
        deviceId,
      ]);
  });
}

interface Claimed {
  batch_id: string;
  payload: string;
  retries: number;
}

async function claim(
  db: SqlDatabase,
  now: number,
): Promise<Claimed | undefined> {
  return db.transaction(async tx => {
    const [batch] = await tx.all<Claimed>(
      `SELECT batch_id, payload, retries FROM outbox_batches
       WHERE (status IN ('pending', 'retryable_error') AND next_attempt_at <= ?)
          OR (status = 'in_flight' AND last_attempt_at <= ?)
       ORDER BY created_at, rowid LIMIT 1`,
      [now, now - LEASE_MS],
    );
    if (batch)
      await tx.run(
        "UPDATE outbox_batches SET status = 'in_flight', last_attempt_at = ? WHERE batch_id = ?",
        [now, batch.batch_id],
      );
    return batch;
  });
}

/** Table and time column of the row a record was read from. */
const rowOf = (record: SyncRecord) =>
  record.type === 'minute_metrics'
    ? (['minute_metrics', 'bucket_start'] as const)
    : record.type === 'sleep_session'
      ? (['sleep_sessions', 'start_at'] as const)
      : (['workouts', 'start_at'] as const);

export interface PendingSync {
  /** Not confirmed by the server yet, `rejected` included. */
  minutes: number;
  nights: number;
  workouts: number;
  /** Will not be sent again as they are: they break the contract, or the server refused them. */
  rejected: number;
}

export async function pendingSync(
  db: SqlDatabase,
  deviceId: string,
): Promise<PendingSync> {
  const unsynced = 'device_id = ? AND synced_revision IS NOT revision';
  const count = async (table: string) =>
    (
      await db.all<{ n: number }>(
        `SELECT count(*) AS n FROM ${table} WHERE ${unsynced}`,
        [deviceId],
      )
    )[0]!.n;

  const discarded = await db.all<{ payload: string }>(
    "SELECT payload FROM outbox_batches WHERE status = 'dead_letter'",
  );
  let rejected = 0;
  for (const { payload } of discarded) {
    const batch = JSON.parse(payload) as SyncBatch;
    if (batch.deviceId !== deviceId) continue;
    for (const r of batch.records) {
      const [table, start] = rowOf(r);
      // A row corrected since then has another revision, which goes in a batch of its own.
      const [row] = await db.all(
        `SELECT 1 FROM ${table} WHERE ${unsynced} AND source = ? AND ${start} = ? AND revision = ?`,
        [deviceId, r.source, Date.parse(r.startAt), r.revision],
      );
      if (row) rejected++;
    }
  }
  return {
    minutes: await count('minute_metrics'),
    nights: await count('sleep_sessions'),
    workouts: await count('workouts'),
    rejected,
  };
}

async function markAcked(
  db: SqlDatabase,
  batch: Claimed,
  now: number,
): Promise<void> {
  const { deviceId, records } = JSON.parse(batch.payload) as SyncBatch;
  await db.transaction(async tx => {
    // Whatever another attempt recorded meanwhile, the server has this batch.
    await tx.run(
      "UPDATE outbox_batches SET status = 'acked', acked_at = ?, error = NULL WHERE batch_id = ?",
      [now, batch.batch_id],
    );
    for (const r of records) {
      const [table, start] = rowOf(r);
      // Only the revision in the batch: a newer one stays pending. ACKs may arrive out of order.
      await tx.run(
        `UPDATE ${table} SET synced_revision = max(coalesce(synced_revision, 0), ?)
         WHERE device_id = ? AND source = ? AND ${start} = ?`,
        [r.revision, deviceId, r.source, Date.parse(r.startAt)],
      );
    }
  });
}

/** Records a failed attempt, unless another one already settled the batch. */
async function settle(
  db: SqlDatabase,
  batch: Claimed,
  status: 'retryable_error' | 'blocked' | 'dead_letter',
  error: string,
  nextAttemptAt = 0,
): Promise<void> {
  await db.run(
    `UPDATE outbox_batches SET status = ?, error = ?, next_attempt_at = ?, retries = retries + 1
     WHERE batch_id = ? AND status = 'in_flight'`,
    [status, error, nextAttemptAt, batch.batch_id],
  );
}

/** 413: the server stored nothing, so the same records go again in two halves with new ids. */
async function split(
  db: SqlDatabase,
  batch: Claimed,
  deps: OutboxDeps,
): Promise<boolean> {
  const { deviceId, records } = JSON.parse(batch.payload) as SyncBatch;
  if (records.length < 2) return false;
  const middle = Math.ceil(records.length / 2);
  await db.transaction(async tx => {
    const { changes } = await tx.run(
      "DELETE FROM outbox_batches WHERE batch_id = ? AND status = 'in_flight'",
      [batch.batch_id],
    );
    if (changes === 0) return;
    await insertBatch(tx, deviceId, records.slice(0, middle), deps);
    await insertBatch(tx, deviceId, records.slice(middle), deps);
  });
  return true;
}

/**
 * Sends the batches that are due, one at a time, each at most once per call. Stops early when the
 * server is unreachable or the session expired; the queue stays for the next call.
 */
export async function sendBatches(
  db: SqlDatabase,
  send: SendBatch,
  deps: OutboxDeps,
): Promise<SyncSummary> {
  const summary: SyncSummary = {
    acked: 0,
    retryLater: 0,
    blocked: 0,
    deadLetter: 0,
  };
  for (;;) {
    const batch = await claim(db, clock(deps));
    if (!batch) return summary;

    let result: SendResult | undefined;
    try {
      result = await send(batch.payload);
    } catch {
      result = undefined; // the batch may have been committed: retry the same one
    }
    const now = clock(deps);
    const status = result?.status;
    const ack = syncBatchAckSchema.safeParse(result?.body);
    const ok = status === 200 || status === 201;

    if (ok && ack.success && ack.data.batchId === batch.batch_id) {
      await markAcked(db, batch, now);
      summary.acked++;
    } else if (status === 413 && (await split(db, batch, deps))) {
      continue;
    } else if (status === 400 || status === 413 || status === 422) {
      await settle(db, batch, 'dead_letter', `http_${status}`);
      summary.deadLetter++;
    } else if (
      status === 404 &&
      apiErrorSchema.safeParse(result?.body).data?.code === 'DEVICE_NOT_FOUND'
    ) {
      // Any other 404 is a wrong address or a half-done deploy: retried below.
      await settle(db, batch, 'blocked', 'device_not_registered');
      summary.blocked++;
    } else if (status === 401 || status === 403 || status === 409) {
      await settle(db, batch, 'blocked', `http_${status}`);
      summary.blocked++;
      if (status === 401) return summary;
    } else {
      // No response, 429, 5xx, or a 200 that is not our ACK (a captive portal, for example).
      const delay = Math.min(
        BACKOFF_MAX_MS,
        BACKOFF_BASE_MS * 2 ** Math.min(batch.retries, 20),
      );
      const wait =
        result?.retryAfterMs ?? delay / 2 + (Math.random() * delay) / 2;
      await settle(
        db,
        batch,
        'retryable_error',
        status === undefined
          ? 'no_response'
          : ok
            ? 'invalid_ack'
            : `http_${status}`,
        Math.ceil(now + wait),
      );
      summary.retryLater++;
      return summary;
    }
  }
}

/** Puts stopped batches back in the queue once the cause is fixed, e.g. 'http_401' after a login. */
export async function requeue(db: SqlDatabase, error: string): Promise<number> {
  const { changes } = await db.run(
    "UPDATE outbox_batches SET status = 'pending', next_attempt_at = 0 WHERE status IN ('blocked', 'dead_letter') AND error = ?",
    [error],
  );
  return changes;
}

/** Skips the wait of failed batches, when the person asks to sync now. */
export async function retryNow(db: SqlDatabase): Promise<number> {
  const { changes } = await db.run(
    "UPDATE outbox_batches SET next_attempt_at = 0 WHERE status = 'retryable_error'",
  );
  return changes;
}
