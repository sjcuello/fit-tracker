import { createHash } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import {
  canonicalJson,
  sourceSchema,
  type MinuteMetricsRecord,
  type SleepSessionRecord,
  type SyncBatch,
  type SyncBatchAck,
  type SyncStatus,
  type WorkoutRecord,
} from '@fit-tracker/contracts';
import { DataSource, type EntityManager } from 'typeorm';

import { DEV_ISSUER } from '../auth/identity.ts';
import { CONFIG, type Config } from '../config.ts';
import {
  BatchConflictError,
  BatchNotFoundError,
  DeviceNotFoundError,
  RealDataRefusedError,
  RevisionConflictError,
  TooManyAttemptsError,
} from '../libs/errors.ts';
import type { User } from '../users/user.entity.ts';

const sha256 = (value: unknown) =>
  createHash('sha256').update(canonicalJson(value)).digest('hex');

interface Owner {
  userId: string;
  deviceId: string;
}
interface Counts {
  inserted: number;
  updated: number;
}
interface BatchRow {
  batch_id: string;
  payload_hash: string;
  inserted: number;
  updated: number;
  duplicate_or_older: number;
  committed_at: Date;
}

const toAck = (row: Omit<BatchRow, 'payload_hash'>): SyncBatchAck => ({
  batchId: row.batch_id,
  status: 'committed',
  inserted: row.inserted,
  updated: row.updated,
  duplicateOrOlder: row.duplicate_or_older,
  committedAt: row.committed_at.toISOString(),
});

interface StatusRow {
  device_id: string;
  batches: number;
  /** JSON: the time comes as text. */
  last_batch:
    | (Omit<BatchRow, 'payload_hash' | 'committed_at'> & {
        committed_at: string;
      })
    | null;
  sources: {
    source: SyncStatus['devices'][number]['sources'][number]['source'];
    last_minute_at: string | null;
    last_night_end_at: string | null;
  }[];
}

const iso = (at: string) => new Date(at).toISOString();

const WINDOW_MS = 60_000;

/** The minutes of a batch as rows; names match the contract. */
const MINUTES = `jsonb_to_recordset($1::jsonb) AS r(
  "startAt" timestamptz, "source" text, "revision" integer, "receivedAt" timestamptz,
  "stepsDelta" integer, "caloriesRaw" integer, "distanceRaw" integer,
  "heartRateBpm" smallint, "restingHeartRateBpm" smallint, "spo2Percent" smallint, "stressScore" smallint)`;

@Injectable()
export class SyncService {
  // ponytail: fixed one-minute window in this process's memory: per instance and forgotten on
  // restart. With more than one instance (Lambda), API Gateway throttling or a row in the database.
  private readonly windows = new Map<string, { start: number; count: number }>();

  public constructor(
    private readonly database: DataSource,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  /** Counts every attempt, a replay included: it costs the same work. */
  private admit(userId: string): void {
    const now = Date.now();
    let window = this.windows.get(userId);
    if (!window || now - window.start >= WINDOW_MS) {
      window = { start: now, count: 0 };
      this.windows.set(userId, window);
    }
    window.count += 1;
    if (window.count > this.config.SYNC_BATCHES_PER_MINUTE)
      throw new TooManyAttemptsError(
        Math.max(1, Math.ceil((window.start + WINDOW_MS - now) / 1000)),
      );
  }

  /**
   * All or nothing: the records and the batch row commit together, so a batch that has a row is
   * stored, and sending it again returns the same ACK without writing (master §8.3).
   */
  public async ingest(
    { id: userId, authIssuer }: User,
    batch: SyncBatch,
  ): Promise<SyncBatchAck> {
    this.admit(userId);
    if (
      authIssuer === DEV_ISSUER &&
      batch.records.some(r => r.source !== 'simulator')
    )
      throw new RealDataRefusedError();
    const owner = { userId, deviceId: batch.deviceId };
    return this.database.transaction(async tx => {
      // Checks the owner and queues the batches of one device behind each other, so the revision
      // checks below cannot race and overlapping batches cannot deadlock.
      const device: unknown[] = await tx.query(
        'SELECT 1 FROM devices WHERE id = $1 AND user_id = $2 FOR NO KEY UPDATE',
        [batch.deviceId, userId],
      );
      if (device.length === 0) throw new DeviceNotFoundError();

      const hash = sha256(batch);
      const created: unknown[] = await tx.query(
        `INSERT INTO sync_batches (user_id, batch_id, device_id, schema_version, payload_hash)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING batch_id`,
        [userId, batch.batchId, batch.deviceId, batch.schemaVersion, hash],
      );
      if (created.length === 0) {
        const stored = await this.find(tx, userId, batch.batchId);
        if (stored?.payload_hash !== hash) throw new BatchConflictError();
        return toAck(stored);
      }

      const minutes = batch.records.filter(r => r.type === 'minute_metrics');
      const nights = batch.records.filter(r => r.type === 'sleep_session');
      const workouts = batch.records.filter(r => r.type === 'workout');
      const total = await this.saveMinutes(tx, owner, minutes);
      for (const night of nights) {
        const { inserted, updated } = await this.saveNight(tx, owner, night);
        total.inserted += inserted;
        total.updated += updated;
      }
      for (const workout of workouts) {
        const { inserted, updated } = await this.saveWorkout(tx, owner, workout);
        total.inserted += inserted;
        total.updated += updated;
      }
      await tx.query(
        `UPDATE sync_batches SET inserted = $3, updated = $4, duplicate_or_older = $5
         WHERE user_id = $1 AND batch_id = $2`,
        [
          userId,
          batch.batchId,
          total.inserted,
          total.updated,
          batch.records.length - total.inserted - total.updated,
        ],
      );
      return toAck((await this.find(tx, userId, batch.batchId))!);
    });
  }

  /** The ACK of an own batch, for a phone that lost the response. */
  public async get(userId: string, batchId: string): Promise<SyncBatchAck> {
    const row = await this.find(this.database.manager, userId, batchId);
    if (!row) throw new BatchNotFoundError();
    return toAck(row);
  }

  /**
   * What reached the server per own device: batches, the last ACK and the newest stored data of
   * each source. It says nothing about the band link, which only the phone knows.
   */
  public async status(userId: string): Promise<SyncStatus> {
    const rows: StatusRow[] = await this.database.query(
      `SELECT d.id AS device_id,
         (SELECT count(*)::integer FROM sync_batches b
          WHERE b.user_id = $1 AND b.device_id = d.id) AS batches,
         (SELECT row_to_json(l) FROM (
            SELECT b.batch_id, b.inserted, b.updated, b.duplicate_or_older, b.committed_at
            FROM sync_batches b WHERE b.user_id = $1 AND b.device_id = d.id
            ORDER BY b.committed_at DESC, b.batch_id DESC LIMIT 1) l) AS last_batch,
         (SELECT coalesce(json_agg(json_build_object('source', src.source,
            'last_minute_at', m.at, 'last_night_end_at', n.at) ORDER BY src.source), '[]')
          FROM unnest($2::text[]) AS src(source)
          CROSS JOIN LATERAL (SELECT max(bucket_start) AS at FROM minute_metrics
            WHERE device_id = d.id AND user_id = $1 AND source = src.source) m
          CROSS JOIN LATERAL (SELECT max(end_at) AS at FROM sleep_sessions
            WHERE device_id = d.id AND user_id = $1 AND source = src.source) n
          WHERE m.at IS NOT NULL OR n.at IS NOT NULL) AS sources
       FROM devices d WHERE d.user_id = $1
       ORDER BY d.created_at, d.id`,
      [userId, sourceSchema.options],
    );
    return {
      devices: rows.map(row => ({
        deviceId: row.device_id,
        batches: row.batches,
        ...(row.last_batch && {
          lastBatch: toAck({
            ...row.last_batch,
            committed_at: new Date(row.last_batch.committed_at),
          }),
        }),
        sources: row.sources.map(s => ({
          source: s.source,
          ...(s.last_minute_at && { lastMinuteAt: iso(s.last_minute_at) }),
          ...(s.last_night_end_at && {
            lastNightEndAt: iso(s.last_night_end_at),
          }),
        })),
      })),
    };
  }

  private async find(
    db: EntityManager,
    userId: string,
    batchId: string,
  ): Promise<BatchRow | undefined> {
    const rows: BatchRow[] = await db.query(
      `SELECT batch_id, payload_hash, inserted, updated, duplicate_or_older, committed_at
       FROM sync_batches WHERE user_id = $1 AND batch_id = $2`,
      [userId, batchId],
    );
    return rows[0];
  }

  private async saveMinutes(
    tx: EntityManager,
    { userId, deviceId }: Owner,
    records: MinuteMetricsRecord[],
  ): Promise<Counts> {
    if (records.length === 0) return { inserted: 0, updated: 0 };
    const json = JSON.stringify(records);
    const conflicts: unknown[] = await tx.query(
      `SELECT 1 FROM ${MINUTES}
       JOIN minute_metrics m ON m.device_id = $2 AND m.bucket_start = r."startAt" AND m.source = r."source"
       WHERE m.revision = r."revision" AND
         (m.steps_delta, m.calories_raw, m.distance_raw, m.heart_rate_bpm, m.resting_heart_rate_bpm, m.spo2_percent, m.stress_score)
         IS DISTINCT FROM
         (r."stepsDelta", r."caloriesRaw", r."distanceRaw", r."heartRateBpm", r."restingHeartRateBpm", r."spo2Percent", r."stressScore")
       LIMIT 1`,
      [json, deviceId],
    );
    if (conflicts.length > 0) throw new RevisionConflictError();

    // xmax is 0 only in a row this statement inserted.
    const written: { inserted: boolean }[] = await tx.query(
      `INSERT INTO minute_metrics AS m (device_id, user_id, bucket_start, source, revision, received_at,
         steps_delta, calories_raw, distance_raw, heart_rate_bpm, resting_heart_rate_bpm, spo2_percent, stress_score)
       SELECT $2, $3, r."startAt", r."source", r."revision", r."receivedAt",
         r."stepsDelta", r."caloriesRaw", r."distanceRaw", r."heartRateBpm", r."restingHeartRateBpm", r."spo2Percent", r."stressScore"
       FROM ${MINUTES}
       ON CONFLICT (device_id, bucket_start, source) DO UPDATE SET
         revision = excluded.revision, received_at = excluded.received_at, ingested_at = now(),
         steps_delta = excluded.steps_delta, calories_raw = excluded.calories_raw,
         distance_raw = excluded.distance_raw, heart_rate_bpm = excluded.heart_rate_bpm,
         resting_heart_rate_bpm = excluded.resting_heart_rate_bpm, spo2_percent = excluded.spo2_percent,
         stress_score = excluded.stress_score
       WHERE m.revision < excluded.revision
       RETURNING (xmax = 0) AS inserted`,
      [json, deviceId, userId],
    );
    const inserted = written.filter(w => w.inserted).length;
    return { inserted, updated: written.length - inserted };
  }

  private async saveNight(
    tx: EntityManager,
    { userId, deviceId }: Owner,
    night: SleepSessionRecord,
  ): Promise<Counts> {
    // What was measured: neither the revision nor when the phone read it.
    const { revision, receivedAt, ...content } = night;
    const hash = sha256(content);
    const [stored]: { revision: number; content_hash: string }[] =
      await tx.query(
        `SELECT revision, content_hash FROM sleep_sessions
         WHERE device_id = $1 AND source = $2 AND start_at = $3`,
        [deviceId, night.source, night.startAt],
      );
    if (stored?.revision === revision && stored.content_hash !== hash)
      throw new RevisionConflictError();
    if (stored && stored.revision >= revision)
      return { inserted: 0, updated: 0 };

    const [session]: { id: string }[] = await tx.query(
      `INSERT INTO sleep_sessions (device_id, user_id, source, start_at, end_at, timezone, revision, content_hash,
         received_at, sleep_score, avg_hrv_ms, min_hrv_baseline_ms, max_hrv_baseline_ms, avg_heart_rate_bpm,
         avg_spo2_percent, avg_breaths_per_minute)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       ON CONFLICT (device_id, source, start_at) DO UPDATE SET
         end_at = excluded.end_at, timezone = excluded.timezone, revision = excluded.revision,
         content_hash = excluded.content_hash, received_at = excluded.received_at, ingested_at = now(),
         sleep_score = excluded.sleep_score, avg_hrv_ms = excluded.avg_hrv_ms,
         min_hrv_baseline_ms = excluded.min_hrv_baseline_ms, max_hrv_baseline_ms = excluded.max_hrv_baseline_ms,
         avg_heart_rate_bpm = excluded.avg_heart_rate_bpm, avg_spo2_percent = excluded.avg_spo2_percent,
         avg_breaths_per_minute = excluded.avg_breaths_per_minute
       RETURNING id`,
      [
        deviceId,
        userId,
        night.source,
        night.startAt,
        night.endAt,
        night.timezone,
        revision,
        hash,
        receivedAt,
        night.sleepScore ?? null,
        night.avgHrvMs ?? null,
        night.minHrvBaselineMs ?? null,
        night.maxHrvBaselineMs ?? null,
        night.avgHeartRateBpm ?? null,
        night.avgSpo2Percent ?? null,
        night.avgBreathsPerMinute ?? null,
      ],
    );
    await tx.query('DELETE FROM sleep_segments WHERE session_id = $1', [
      session!.id,
    ]);
    await tx.query(
      `INSERT INTO sleep_segments (session_id, seq, start_at, end_at, stage, code)
       SELECT $1, (s.n - 1)::integer, (s.v->>'startAt')::timestamptz, (s.v->>'endAt')::timestamptz,
         s.v->>'stage', (s.v->>'code')::integer
       FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS s(v, n)`,
      [session!.id, JSON.stringify(night.segments)],
    );
    return stored ? { inserted: 0, updated: 1 } : { inserted: 1, updated: 0 };
  }

  /** Same revision rules as a night: a replay is a no-op, an older revision never overwrites. */
  private async saveWorkout(
    tx: EntityManager,
    { userId, deviceId }: Owner,
    workout: WorkoutRecord,
  ): Promise<Counts> {
    const { revision, receivedAt, ...content } = workout;
    const hash = sha256(content);
    const [stored]: { revision: number; content_hash: string }[] =
      await tx.query(
        `SELECT revision, content_hash FROM workouts
         WHERE device_id = $1 AND source = $2 AND start_at = $3`,
        [deviceId, workout.source, workout.startAt],
      );
    if (stored?.revision === revision && stored.content_hash !== hash)
      throw new RevisionConflictError();
    if (stored && stored.revision >= revision)
      return { inserted: 0, updated: 0 };

    await tx.query(
      `INSERT INTO workouts (device_id, user_id, source, start_at, end_at, revision, content_hash, received_at,
         activity_code, duration_seconds, steps, calories_raw, distance_raw, min_heart_rate_bpm, max_heart_rate_bpm)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       ON CONFLICT (device_id, source, start_at) DO UPDATE SET
         end_at = excluded.end_at, revision = excluded.revision, content_hash = excluded.content_hash,
         received_at = excluded.received_at, ingested_at = now(), activity_code = excluded.activity_code,
         duration_seconds = excluded.duration_seconds, steps = excluded.steps,
         calories_raw = excluded.calories_raw, distance_raw = excluded.distance_raw,
         min_heart_rate_bpm = excluded.min_heart_rate_bpm, max_heart_rate_bpm = excluded.max_heart_rate_bpm`,
      [
        deviceId,
        userId,
        workout.source,
        workout.startAt,
        workout.endAt,
        revision,
        hash,
        receivedAt,
        workout.activityCode ?? null,
        workout.durationSeconds ?? null,
        workout.steps ?? null,
        workout.caloriesRaw ?? null,
        workout.distanceRaw ?? null,
        workout.minHeartRateBpm ?? null,
        workout.maxHeartRateBpm ?? null,
      ],
    );
    return stored ? { inserted: 0, updated: 1 } : { inserted: 1, updated: 0 };
  }
}
