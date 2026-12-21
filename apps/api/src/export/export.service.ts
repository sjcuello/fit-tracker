import { Injectable } from '@nestjs/common';
import {
  EXPORT_SCHEMA_VERSION,
  type DataExport,
} from '@fit-tracker/contracts';
import { DataSource } from 'typeorm';

import type { User } from '../users/user.entity.ts';

type Minute = DataExport['minuteMetrics'][number];
type Night = DataExport['sleepSessions'][number];
type Workout = DataExport['workouts'][number];

/** Minutes per query: a year of one band is about 525 000. */
const PAGE = 5000;

const iso = (at: Date | string) => new Date(at).toISOString();

@Injectable()
export class ExportService {
  public constructor(private readonly database: DataSource) {}

  /**
   * The export of the user as JSON text, in chunks, so memory does not grow with the history.
   * Everything is read from one snapshot: a batch committed meanwhile is either whole or absent.
   * Only rows of the user: devices by owner, and data by device and owner.
   */
  public async *json(user: User): AsyncGenerator<string> {
    const runner = this.database.createQueryRunner();
    await runner.connect();
    try {
      await runner.startTransaction('REPEATABLE READ');
      await runner.query('SET TRANSACTION READ ONLY');

      const devices: {
        id: string;
        manufacturer: string;
        model: string;
        firmware: string | null;
        created_at: Date;
        updated_at: Date;
      }[] = await runner.manager.query(
        `SELECT id, manufacturer, model, firmware, created_at, updated_at FROM devices
         WHERE user_id = $1 ORDER BY id`,
        [user.id],
      );
      const head: Omit<DataExport, 'minuteMetrics' | 'sleepSessions' | 'workouts'> = {
        schemaVersion: EXPORT_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        user: {
          id: user.id,
          displayName: user.displayName,
          timezone: user.timezone,
        },
        devices: devices.map(d => ({
          id: d.id,
          manufacturer: d.manufacturer,
          model: d.model,
          firmware: d.firmware,
          createdAt: iso(d.created_at),
          updatedAt: iso(d.updated_at),
        })),
      };
      yield `${JSON.stringify(head).slice(0, -1)},"minuteMetrics":[`;

      let separator = '';
      for (const { id } of devices) {
        // Keyset over the primary key (device_id, bucket_start, source).
        let after: { bucket_start: Date; source: string } | undefined;
        do {
          const rows: (Omit<Minute, 'startAt' | 'receivedAt' | 'ingestedAt'> & {
            bucket_start: Date;
            received_at: Date;
            ingested_at: Date;
          })[] = await runner.manager.query(
            `SELECT device_id AS "deviceId", source, bucket_start, revision,
               steps_delta AS "stepsDelta", calories_raw AS "caloriesRaw",
               distance_raw AS "distanceRaw", heart_rate_bpm AS "heartRateBpm",
               resting_heart_rate_bpm AS "restingHeartRateBpm", spo2_percent AS "spo2Percent",
               stress_score AS "stressScore",
               received_at, ingested_at
             FROM minute_metrics
             WHERE device_id = $1 AND user_id = $2
               AND ($3::timestamptz IS NULL OR (bucket_start, source) > ($3, $4))
             ORDER BY bucket_start, source LIMIT $5`,
            [id, user.id, after?.bucket_start ?? null, after?.source, PAGE],
          );
          if (rows.length === 0) break;
          const page = rows.map(r => {
            const minute: Minute = {
              deviceId: r.deviceId,
              source: r.source,
              startAt: iso(r.bucket_start),
              revision: r.revision,
              stepsDelta: r.stepsDelta,
              caloriesRaw: r.caloriesRaw,
              distanceRaw: r.distanceRaw,
              heartRateBpm: r.heartRateBpm,
              restingHeartRateBpm: r.restingHeartRateBpm,
              spo2Percent: r.spo2Percent,
              stressScore: r.stressScore,
              receivedAt: iso(r.received_at),
              ingestedAt: iso(r.ingested_at),
            };
            return JSON.stringify(minute);
          });
          yield separator + page.join(',');
          separator = ',';
          after = rows.length === PAGE ? rows.at(-1) : undefined;
        } while (after);
      }

      // A few hundred nights a year: one query. The stages of each night come in the same row.
      const nights: (Omit<Night, 'startAt' | 'endAt' | 'receivedAt' | 'ingestedAt'> & {
        start_at: Date;
        end_at: Date;
        received_at: Date;
        ingested_at: Date;
      })[] = await runner.manager.query(
        `SELECT s.id, s.device_id AS "deviceId", s.source, s.start_at, s.end_at, s.timezone,
           s.revision, s.sleep_score AS "sleepScore", s.avg_hrv_ms AS "avgHrvMs",
           s.min_hrv_baseline_ms AS "minHrvBaselineMs",
           s.max_hrv_baseline_ms AS "maxHrvBaselineMs",
           s.avg_heart_rate_bpm AS "avgHeartRateBpm", s.avg_spo2_percent AS "avgSpo2Percent",
           s.avg_breaths_per_minute AS "avgBreathsPerMinute", s.received_at, s.ingested_at,
           (SELECT coalesce(json_agg(json_build_object(
              'startAt', g.start_at, 'endAt', g.end_at, 'stage', g.stage, 'code', g.code
            ) ORDER BY g.start_at, g.seq), '[]')
            FROM sleep_segments g WHERE g.session_id = s.id) AS segments
         FROM sleep_sessions s
         WHERE s.user_id = $1
         ORDER BY s.device_id, s.start_at, s.source`,
        [user.id],
      );
      const sleepSessions: Night[] = nights.map(n => ({
        id: n.id,
        deviceId: n.deviceId,
        source: n.source,
        startAt: iso(n.start_at),
        endAt: iso(n.end_at),
        timezone: n.timezone,
        revision: n.revision,
        sleepScore: n.sleepScore,
        avgHrvMs: n.avgHrvMs,
        minHrvBaselineMs: n.minHrvBaselineMs,
        maxHrvBaselineMs: n.maxHrvBaselineMs,
        avgHeartRateBpm: n.avgHeartRateBpm,
        avgSpo2Percent: n.avgSpo2Percent,
        avgBreathsPerMinute: n.avgBreathsPerMinute,
        receivedAt: iso(n.received_at),
        ingestedAt: iso(n.ingested_at),
        segments: n.segments.map(s => ({
          ...s,
          startAt: iso(s.startAt),
          endAt: iso(s.endAt),
        })),
      }));
      yield `],"sleepSessions":${JSON.stringify(sleepSessions)}`;

      const workoutRows: (Omit<Workout, 'startAt' | 'endAt' | 'receivedAt' | 'ingestedAt'> & {
        start_at: Date;
        end_at: Date;
        received_at: Date;
        ingested_at: Date;
      })[] = await runner.manager.query(
        `SELECT id, device_id AS "deviceId", source, start_at, end_at, revision,
           activity_code AS "activityCode", duration_seconds AS "durationSeconds", steps,
           calories_raw AS "caloriesRaw", distance_raw AS "distanceRaw",
           min_heart_rate_bpm AS "minHeartRateBpm", max_heart_rate_bpm AS "maxHeartRateBpm",
           received_at, ingested_at
         FROM workouts WHERE user_id = $1
         ORDER BY device_id, start_at, source`,
        [user.id],
      );
      const workouts: Workout[] = workoutRows.map(
        ({ start_at, end_at, received_at, ingested_at, ...w }) => ({
          ...w,
          startAt: iso(start_at),
          endAt: iso(end_at),
          receivedAt: iso(received_at),
          ingestedAt: iso(ingested_at),
        }),
      );
      yield `,"workouts":${JSON.stringify(workouts)}}`;
    } finally {
      // Read only: nothing to commit. Also reached when the client goes away mid-download.
      await runner.rollbackTransaction().catch(() => undefined);
      await runner.release();
    }
  }
}
