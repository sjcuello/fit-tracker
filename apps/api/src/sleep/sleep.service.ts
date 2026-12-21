import { Injectable } from '@nestjs/common';
import type {
  SleepNight,
  SleepNightDetail,
  SleepNights,
  SleepQuery,
} from '@fit-tracker/contracts';
import { DataSource } from 'typeorm';

import { DevicesService } from '../devices/devices.service.ts';
import { SleepSessionNotFoundError } from '../libs/errors.ts';

interface NightRow {
  id: string;
  start_at: Date;
  end_at: Date;
  timezone: string;
  revision: number;
  sleep_score: number | null;
  avg_hrv_ms: number | null;
  min_hrv_baseline_ms: number | null;
  max_hrv_baseline_ms: number | null;
  avg_heart_rate_bpm: number | null;
  avg_spo2_percent: number | null;
  avg_breaths_per_minute: number | null;
  segments: SleepNight['segments'];
}

/** The columns of a night, stages included, read in one statement with them. */
const NIGHT = `s.id, s.start_at, s.end_at, s.timezone, s.revision, s.sleep_score, s.avg_hrv_ms,
  s.min_hrv_baseline_ms, s.max_hrv_baseline_ms, s.avg_heart_rate_bpm, s.avg_spo2_percent,
  s.avg_breaths_per_minute,
  (SELECT coalesce(json_agg(json_build_object(
     'startAt', g.start_at, 'endAt', g.end_at, 'stage', g.stage, 'code', g.code
   ) ORDER BY g.start_at, g.seq), '[]')
   FROM sleep_segments g WHERE g.session_id = s.id) AS segments`;

const iso = (at: Date | string) => new Date(at).toISOString();

const toNight = (row: NightRow): SleepNight => ({
  id: row.id,
  startAt: iso(row.start_at),
  endAt: iso(row.end_at),
  timezone: row.timezone,
  revision: row.revision,
  // JSON leaves undefined out.
  sleepScore: row.sleep_score ?? undefined,
  avgHrvMs: row.avg_hrv_ms ?? undefined,
  minHrvBaselineMs: row.min_hrv_baseline_ms ?? undefined,
  maxHrvBaselineMs: row.max_hrv_baseline_ms ?? undefined,
  avgHeartRateBpm: row.avg_heart_rate_bpm ?? undefined,
  avgSpo2Percent: row.avg_spo2_percent ?? undefined,
  avgBreathsPerMinute: row.avg_breaths_per_minute ?? undefined,
  segments: row.segments.map(s => ({
    ...s,
    startAt: iso(s.startAt),
    endAt: iso(s.endAt),
  })),
});

@Injectable()
export class SleepService {
  public constructor(
    private readonly database: DataSource,
    private readonly devices: DevicesService,
  ) {}

  public async sessions(
    userId: string,
    query: SleepQuery,
  ): Promise<SleepNights> {
    const { deviceId, source, from, to, cursor, limit } = query;
    await this.devices.assertOwned(userId, deviceId);

    // One statement, so a correction arriving meanwhile cannot mix the summary of one revision
    // with the stages of another. Two nights may end at the same instant: the id breaks the tie.
    // One row more than the page says whether there is another.
    const rows: NightRow[] = await this.database.query(
      `SELECT ${NIGHT}
       FROM sleep_sessions s
       WHERE s.device_id = $1 AND s.user_id = $2 AND s.source = $3
         AND s.end_at >= $4 AND s.end_at < $5
         AND ($6::uuid IS NULL OR (s.end_at, s.id) >
           (SELECT c.end_at, c.id FROM sleep_sessions c
            WHERE c.id = $6 AND c.device_id = $1 AND c.user_id = $2))
       ORDER BY s.end_at, s.id LIMIT $7`,
      [deviceId, userId, source, from, to, cursor ?? null, limit + 1],
    );
    const sessions = rows.slice(0, limit).map(toNight);
    return {
      deviceId,
      source,
      sessions,
      ...(rows.length > limit ? { nextCursor: sessions.at(-1)!.id } : {}),
    };
  }

  /** One own night by id; another user's night is as absent as one that does not exist. */
  public async session(
    userId: string,
    id: string,
  ): Promise<SleepNightDetail> {
    const [row]: (NightRow & {
      device_id: string;
      source: SleepNightDetail['source'];
    })[] = await this.database.query(
      `SELECT ${NIGHT}, s.device_id, s.source
       FROM sleep_sessions s WHERE s.id = $1 AND s.user_id = $2`,
      [id, userId],
    );
    if (!row) throw new SleepSessionNotFoundError();
    return { ...toNight(row), deviceId: row.device_id, source: row.source };
  }
}
