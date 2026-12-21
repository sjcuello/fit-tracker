import { Injectable } from '@nestjs/common';
import type {
  DailyQuery,
  DailySummary,
  DaySummary,
  Metric,
  Timeseries,
  TimeseriesQuery,
} from '@fit-tracker/contracts';
import { DataSource } from 'typeorm';

import { DevicesService } from '../devices/devices.service.ts';

/** The only columns a query can reach. */
const COLUMNS: Record<Metric, { column: string; unit: Timeseries['unit'] }> = {
  steps: { column: 'steps_delta', unit: 'count' },
  heartRate: { column: 'heart_rate_bpm', unit: 'bpm' },
  restingHeartRate: { column: 'resting_heart_rate_bpm', unit: 'bpm' },
  spo2: { column: 'spo2_percent', unit: 'percent' },
  calories: { column: 'calories_raw', unit: 'cal' },
  stress: { column: 'stress_score', unit: 'score' },
};

interface DayRow {
  date: string;
  steps: number | null;
  step_minutes: number | null;
  cal: number | null;
  cal_minutes: number | null;
  hr_sum: number | null;
  hr_minutes: number | null;
  hr_min: number | null;
  hr_max: number | null;
  hr_hours: number | null;
  sessions: number | null;
  longest_minutes: number | null;
  sleep_score: number | null;
}

const toDay = (r: DayRow): DaySummary => ({
  date: r.date,
  // A day without a measured minute has no steps; a measured 0 does.
  ...(r.step_minutes
    ? { steps: { total: r.steps!, minutes: r.step_minutes } }
    : {}),
  ...(r.cal_minutes
    ? { calories: { cal: r.cal!, minutes: r.cal_minutes } }
    : {}),
  ...(r.hr_minutes
    ? {
        heartRate: {
          averageBpm: r.hr_sum! / r.hr_minutes,
          minBpm: r.hr_min!,
          maxBpm: r.hr_max!,
          minutes: r.hr_minutes,
          hours: r.hr_hours!,
        },
      }
    : {}),
  ...(r.sessions
    ? {
        sleep: {
          sessions: r.sessions,
          longestMinutes: r.longest_minutes!,
          ...(r.sleep_score === null ? {} : { sleepScore: r.sleep_score }),
        },
      }
    : {}),
});

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** The range from the sums of its days: every minute weighs the same, whatever its day. */
function total(rows: DayRow[]): DailySummary['total'] {
  const steps = rows.filter(r => r.step_minutes);
  const calories = rows.filter(r => r.cal_minutes);
  const heart = rows.filter(r => r.hr_minutes);
  const nights = rows.filter(r => r.sessions);
  const scored = nights.filter(r => r.sleep_score !== null);
  const heartMinutes = sum(heart.map(r => r.hr_minutes!));
  return {
    ...(steps.length
      ? {
          steps: {
            total: sum(steps.map(r => r.steps!)),
            minutes: sum(steps.map(r => r.step_minutes!)),
            days: steps.length,
          },
        }
      : {}),
    ...(calories.length
      ? {
          calories: {
            cal: sum(calories.map(r => r.cal!)),
            minutes: sum(calories.map(r => r.cal_minutes!)),
            days: calories.length,
          },
        }
      : {}),
    ...(heart.length
      ? {
          heartRate: {
            averageBpm: sum(heart.map(r => r.hr_sum!)) / heartMinutes,
            minBpm: Math.min(...heart.map(r => r.hr_min!)),
            maxBpm: Math.max(...heart.map(r => r.hr_max!)),
            minutes: heartMinutes,
            hours: sum(heart.map(r => r.hr_hours!)),
            days: heart.length,
          },
        }
      : {}),
    ...(nights.length
      ? {
          sleep: {
            days: nights.length,
            averageLongestMinutes:
              sum(nights.map(r => r.longest_minutes!)) / nights.length,
            ...(scored.length
              ? {
                  sleepScore: {
                    average:
                      sum(scored.map(r => r.sleep_score!)) / scored.length,
                    days: scored.length,
                  },
                }
              : {}),
          },
        }
      : {}),
  };
}

@Injectable()
export class MetricsService {
  public constructor(
    private readonly database: DataSource,
    private readonly devices: DevicesService,
  ) {}

  public async timeseries(
    userId: string,
    query: TimeseriesQuery,
  ): Promise<Timeseries> {
    const { deviceId, metric, source, from, to, limit } = query;
    await this.devices.assertOwned(userId, deviceId);

    const { column, unit } = COLUMNS[metric];
    // One row more than the page: it says whether there is another and where it starts.
    const rows: { bucket_start: Date; value: number }[] =
      await this.database.query(
        `SELECT bucket_start, ${column} AS value FROM minute_metrics
         WHERE device_id = $1 AND user_id = $2 AND source = $3
           AND bucket_start >= $4 AND bucket_start < $5 AND ${column} IS NOT NULL
         ORDER BY bucket_start LIMIT $6`,
        [deviceId, userId, source, from, to, limit + 1],
      );
    const next = rows[limit];
    return {
      deviceId,
      metric,
      source,
      unit,
      points: rows.slice(0, limit).map(r => ({
        startAt: r.bucket_start.toISOString(),
        value: r.value,
      })),
      ...(next ? { nextFrom: next.bucket_start.toISOString() } : {}),
    };
  }

  /** Every local day of [from, to) in the zone of the user, measured or not. */
  public async daily(
    userId: string,
    timezone: string,
    query: DailyQuery,
  ): Promise<DailySummary> {
    const { deviceId, source, from, to } = query;
    await this.devices.assertOwned(userId, deviceId);

    // One statement, so a batch arriving meanwhile cannot leave days of two moments. Sums and
    // counts, not averages, so the range weighs every minute the same. A local hour with one
    // heart-rate minute counts as covered: the band does not measure every minute. A session
    // belongs to the day it ends on; the longest one stands for the day, so a nap is not added to
    // the night.
    const rows: DayRow[] = await this.database.query(
      `WITH bounds AS (
         SELECT $4::date::timestamp AT TIME ZONE $6 AS lo, $5::date::timestamp AT TIME ZONE $6 AS hi
       ), minutes AS (
         SELECT (m.bucket_start AT TIME ZONE $6)::date AS day,
           sum(m.steps_delta)::int AS steps, count(m.steps_delta)::int AS step_minutes,
           sum(m.calories_raw)::int AS cal, count(m.calories_raw)::int AS cal_minutes,
           sum(m.heart_rate_bpm)::int AS hr_sum, count(m.heart_rate_bpm)::int AS hr_minutes,
           min(m.heart_rate_bpm)::int AS hr_min, max(m.heart_rate_bpm)::int AS hr_max,
           count(DISTINCT date_trunc('hour', m.bucket_start AT TIME ZONE $6))
             FILTER (WHERE m.heart_rate_bpm IS NOT NULL)::int AS hr_hours
         FROM minute_metrics m, bounds b
         WHERE m.device_id = $1 AND m.user_id = $2 AND m.source = $3
           AND m.bucket_start >= b.lo AND m.bucket_start < b.hi
         GROUP BY 1
       ), nights AS (
         SELECT DISTINCT ON (day) day, count(*) OVER (PARTITION BY day)::int AS sessions,
           longest_minutes, sleep_score
         FROM (
           SELECT (s.end_at AT TIME ZONE $6)::date AS day, s.end_at, s.sleep_score,
             extract(epoch FROM s.end_at - s.start_at)::float8 / 60 AS longest_minutes
           FROM sleep_sessions s, bounds b
           WHERE s.device_id = $1 AND s.user_id = $2 AND s.source = $3
             AND s.end_at >= b.lo AND s.end_at < b.hi
         ) x
         ORDER BY day, longest_minutes DESC, end_at
       )
       SELECT to_char(d, 'YYYY-MM-DD') AS date, m.steps, m.step_minutes, m.cal, m.cal_minutes, m.hr_sum, m.hr_minutes,
         m.hr_min, m.hr_max, m.hr_hours, n.sessions, n.longest_minutes, n.sleep_score
       FROM generate_series($4::date, $5::date - 1, interval '1 day') d
       LEFT JOIN minutes m ON m.day = d::date
       LEFT JOIN nights n ON n.day = d::date
       ORDER BY d`,
      [deviceId, userId, source, from, to, timezone],
    );
    return {
      deviceId,
      source,
      timezone,
      days: rows.map(toDay),
      total: total(rows),
    };
  }
}
