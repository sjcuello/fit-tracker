import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import {
  canonicalJson,
  type MinuteMetricsRecord,
  type SleepSessionRecord,
  type SyncBatch,
  type SyncBatchAck,
} from '@fit-tracker/contracts';
import { DataSource, type EntityManager } from 'typeorm';

import { DEV_ISSUER } from '../auth/identity.ts';
import {
  BatchConflictError,
  BatchNotFoundError,
  DeviceNotFoundError,
  RealDataRefusedError,
  RevisionConflictError,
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

const toAck = (row: BatchRow): SyncBatchAck => ({
  batchId: row.batch_id,
  status: 'committed',
  inserted: row.inserted,
  updated: row.updated,
  duplicateOrOlder: row.duplicate_or_older,
  committedAt: row.committed_at.toISOString(),
});

/** The minutes of a batch as rows; names match the contract. */
const MINUTES = `jsonb_to_recordset($1::jsonb) AS r(
  "startAt" timestamptz, "source" text, "revision" integer, "receivedAt" timestamptz,
  "stepsDelta" integer, "caloriesRaw" integer, "distanceRaw" integer,
  "heartRateBpm" smallint, "restingHeartRateBpm" smallint, "spo2Percent" smallint)`;

@Injectable()
export class SyncService {
  public constructor(private readonly database: DataSource) {}

  /**
   * All or nothing: the records and the batch row commit together, so a batch that has a row is
   * stored, and sending it again returns the same ACK without writing (master §8.3).
   */
  public async ingest(
    { id: userId, authIssuer }: User,
    batch: SyncBatch,
  ): Promise<SyncBatchAck> {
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
      const total = await this.saveMinutes(tx, owner, minutes);
      for (const night of nights) {
        const { inserted, updated } = await this.saveNight(tx, owner, night);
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
         (m.steps_delta, m.calories_raw, m.distance_raw, m.heart_rate_bpm, m.resting_heart_rate_bpm, m.spo2_percent)
         IS DISTINCT FROM
         (r."stepsDelta", r."caloriesRaw", r."distanceRaw", r."heartRateBpm", r."restingHeartRateBpm", r."spo2Percent")
       LIMIT 1`,
      [json, deviceId],
    );
    if (conflicts.length > 0) throw new RevisionConflictError();

    // xmax is 0 only in a row this statement inserted.
    const written: { inserted: boolean }[] = await tx.query(
      `INSERT INTO minute_metrics AS m (device_id, user_id, bucket_start, source, revision, received_at,
         steps_delta, calories_raw, distance_raw, heart_rate_bpm, resting_heart_rate_bpm, spo2_percent)
       SELECT $2, $3, r."startAt", r."source", r."revision", r."receivedAt",
         r."stepsDelta", r."caloriesRaw", r."distanceRaw", r."heartRateBpm", r."restingHeartRateBpm", r."spo2Percent"
       FROM ${MINUTES}
       ON CONFLICT (device_id, bucket_start, source) DO UPDATE SET
         revision = excluded.revision, received_at = excluded.received_at, ingested_at = now(),
         steps_delta = excluded.steps_delta, calories_raw = excluded.calories_raw,
         distance_raw = excluded.distance_raw, heart_rate_bpm = excluded.heart_rate_bpm,
         resting_heart_rate_bpm = excluded.resting_heart_rate_bpm, spo2_percent = excluded.spo2_percent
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
}
