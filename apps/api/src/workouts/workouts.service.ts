import { Injectable } from '@nestjs/common';
import type {
  WorkoutDetail,
  WorkoutItem,
  WorkoutQuery,
  Workouts,
} from '@fit-tracker/contracts';
import { DataSource } from 'typeorm';

import { DevicesService } from '../devices/devices.service.ts';
import { WorkoutNotFoundError } from '../libs/errors.ts';

interface WorkoutRow {
  id: string;
  start_at: Date;
  end_at: Date;
  revision: number;
  activity_code: number | null;
  duration_seconds: number | null;
  steps: number | null;
  calories_raw: number | null;
  distance_raw: number | null;
  min_heart_rate_bpm: number | null;
  max_heart_rate_bpm: number | null;
}

const COLUMNS = `w.id, w.start_at, w.end_at, w.revision, w.activity_code, w.duration_seconds, w.steps,
  w.calories_raw, w.distance_raw, w.min_heart_rate_bpm, w.max_heart_rate_bpm`;

// JSON leaves undefined out: an absent value was not measured.
const toWorkout = (row: WorkoutRow): WorkoutItem => ({
  id: row.id,
  startAt: row.start_at.toISOString(),
  endAt: row.end_at.toISOString(),
  revision: row.revision,
  activityCode: row.activity_code ?? undefined,
  durationSeconds: row.duration_seconds ?? undefined,
  steps: row.steps ?? undefined,
  caloriesRaw: row.calories_raw ?? undefined,
  distanceRaw: row.distance_raw ?? undefined,
  minHeartRateBpm: row.min_heart_rate_bpm ?? undefined,
  maxHeartRateBpm: row.max_heart_rate_bpm ?? undefined,
});

@Injectable()
export class WorkoutsService {
  public constructor(
    private readonly database: DataSource,
    private readonly devices: DevicesService,
  ) {}

  public async list(userId: string, query: WorkoutQuery): Promise<Workouts> {
    const { deviceId, source, from, to } = query;
    await this.devices.assertOwned(userId, deviceId);
    // ponytail: no paging; a month of workouts is a few dozen rows. Add a cursor like sleep if that changes.
    const rows: WorkoutRow[] = await this.database.query(
      `SELECT ${COLUMNS} FROM workouts w
       WHERE w.device_id = $1 AND w.user_id = $2 AND w.source = $3 AND w.start_at >= $4 AND w.start_at < $5
       ORDER BY w.start_at`,
      [deviceId, userId, source, from, to],
    );
    return { deviceId, source, workouts: rows.map(toWorkout) };
  }

  /** One own workout by id; another user's is as absent as one that does not exist. */
  public async get(userId: string, id: string): Promise<WorkoutDetail> {
    const [row]: (WorkoutRow & {
      device_id: string;
      source: WorkoutDetail['source'];
    })[] = await this.database.query(
      `SELECT ${COLUMNS}, w.device_id, w.source FROM workouts w WHERE w.id = $1 AND w.user_id = $2`,
      [id, userId],
    );
    if (!row) throw new WorkoutNotFoundError();
    return { ...toWorkout(row), deviceId: row.device_id, source: row.source };
  }
}
