import { Injectable } from '@nestjs/common';
import type {
  Metric,
  Timeseries,
  TimeseriesQuery,
} from '@fit-tracker/contracts';
import { DataSource } from 'typeorm';

import { DeviceNotFoundError } from '../libs/errors.ts';

/** The only columns a query can reach. */
const COLUMNS: Record<Metric, { column: string; unit: Timeseries['unit'] }> = {
  steps: { column: 'steps_delta', unit: 'count' },
  heartRate: { column: 'heart_rate_bpm', unit: 'bpm' },
  restingHeartRate: { column: 'resting_heart_rate_bpm', unit: 'bpm' },
  spo2: { column: 'spo2_percent', unit: 'percent' },
};

@Injectable()
export class MetricsService {
  public constructor(private readonly database: DataSource) {}

  public async timeseries(
    userId: string,
    query: TimeseriesQuery,
  ): Promise<Timeseries> {
    const { deviceId, metric, source, from, to, limit } = query;
    const owned: unknown[] = await this.database.query(
      'SELECT 1 FROM devices WHERE id = $1 AND user_id = $2',
      [deviceId, userId],
    );
    if (owned.length === 0) throw new DeviceNotFoundError();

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
}
