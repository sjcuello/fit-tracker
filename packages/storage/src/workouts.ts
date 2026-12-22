// Workouts as the band reported them, read back for the screens (openspec/changes/workout-tab, workout-list-compact).

import type { SqlDatabase } from './database.ts';
import type { Source } from './repositories.ts';

/** One stored workout; NULL = the band did not send it, never 0. Calories in kcal, distance in meters. */
export interface StoredWorkout {
  start_at: number;
  end_at: number;
  activity_code: number | null;
  duration_seconds: number | null;
  steps: number | null;
  calories_raw: number | null;
  distance_raw: number | null;
  min_heart_rate: number | null;
  max_heart_rate: number | null;
}

/** The workouts that started in [from, to), by start. */
export function readWorkouts(db: SqlDatabase, deviceId: string, source: Source, from: number, to: number): Promise<StoredWorkout[]> {
  return db.all<StoredWorkout>(
    `SELECT start_at, end_at, activity_code, duration_seconds, steps, calories_raw, distance_raw, min_heart_rate, max_heart_rate
     FROM workouts WHERE device_id = ? AND source = ? AND start_at >= ? AND start_at < ? ORDER BY start_at`,
    [deviceId, source, from, to],
  );
}

export interface WorkoutDay {
  from: number;
  workouts: StoredWorkout[];
  /** Of the band's durations, pauses left out; undefined without a workout with one. */
  seconds?: number;
  /** Some workout of the day came without a duration: `seconds` adds only the others. */
  incomplete: boolean;
  /** Of the band's kcal; each workout is its own total, so adding them is right. Undefined without one. */
  calories?: number;
  /** Some workout of the day came without kcal: `calories` adds only the others. */
  caloriesIncomplete: boolean;
}

/** The sum of the values that came, undefined when none did, and whether some are missing. */
function addUp(values: (number | null)[]): { sum?: number; missing: boolean } {
  const known = values.filter((v): v is number => v !== null);
  return { ...(known.length ? { sum: known.reduce((n, v) => n + v, 0) } : {}), missing: known.length < values.length };
}

/** The workouts of each day, by the day they started; `dayStarts` are the days' starts in order, the last one open-ended. */
export function workoutDays(workouts: readonly StoredWorkout[], dayStarts: readonly number[]): WorkoutDay[] {
  return dayStarts.map((from, i) => {
    const to = dayStarts[i + 1] ?? Infinity;
    const own = workouts.filter((w) => w.start_at >= from && w.start_at < to);
    const seconds = addUp(own.map((w) => w.duration_seconds));
    const calories = addUp(own.map((w) => w.calories_raw));
    return {
      from,
      workouts: own,
      ...(seconds.sum === undefined ? {} : { seconds: seconds.sum }),
      incomplete: seconds.missing,
      ...(calories.sum === undefined ? {} : { calories: calories.sum }),
      caloriesIncomplete: calories.missing,
    };
  });
}
