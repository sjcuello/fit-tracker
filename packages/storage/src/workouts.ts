// Workouts as the band reported them, read back for the screens (openspec/changes/workout-tab, workout-list-compact).

import { HuaweiCodecError, type WorkoutTotals } from '@fit-tracker/protocols/huawei';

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

/** The stored heart rate of each minute inside any stored workout, by start (for the observed maximum). */
export async function readWorkoutMinutes(db: SqlDatabase, deviceId: string, source: Source): Promise<{ start: number; min: number; max: number }[]> {
  return db.all<{ start: number; min: number; max: number }>(
    `SELECT DISTINCT m.bucket_start AS start, m.heart_rate AS min, m.heart_rate AS max
     FROM workouts w JOIN minute_metrics m
       ON m.device_id = w.device_id AND m.source = w.source AND m.bucket_start >= w.start_at AND m.bucket_start < w.end_at
     WHERE w.device_id = ? AND w.source = ? AND m.heart_rate IS NOT NULL
     ORDER BY m.bucket_start`,
    [deviceId, source],
  );
}

export type WorkoutComparison =
  | { kind: 'first' }
  | { kind: 'longest'; total: number }
  | { kind: 'average'; previous: number; /** This one minus the plain mean of the earlier ones. */ seconds: number };

/**
 * A workout against the earlier ones of the same type with a duration (workout-comparisons). Undefined without a
 * type or a duration: nothing to compare. Earlier ones only, so an old workout's text does not change later.
 */
export function compareWorkout(workout: StoredWorkout, all: readonly StoredWorkout[]): WorkoutComparison | undefined {
  const own = workout.duration_seconds;
  if (own === null || workout.activity_code === null) return undefined;
  const earlier = all
    .filter((w) => w.activity_code === workout.activity_code && w.start_at < workout.start_at)
    .map((w) => w.duration_seconds)
    .filter((d): d is number => d !== null);
  if (earlier.length === 0) return { kind: 'first' };
  if (own > Math.max(...earlier)) return { kind: 'longest', total: earlier.length + 1 };
  return { kind: 'average', previous: earlier.length, seconds: own - earlier.reduce((a, b) => a + b, 0) / earlier.length };
}

/**
 * The totals of each workout the band listed. The band may refuse one (status 123001 seen on 30/12, a workout still in
 * progress): that one goes to `skipped` and the rest still count. Any other failure (a timeout, a lost link) stops.
 */
export async function readWorkoutTotals(
  ask: (number: number) => Promise<WorkoutTotals>,
  numbers: readonly number[],
): Promise<{ workouts: WorkoutTotals[]; skipped: { number: number; failure: HuaweiCodecError }[] }> {
  const workouts: WorkoutTotals[] = [];
  const skipped: { number: number; failure: HuaweiCodecError }[] = [];
  for (const number of numbers) {
    try {
      workouts.push(await ask(number));
    } catch (failure) {
      if (!(failure instanceof HuaweiCodecError && failure.code === 'COMMAND_REJECTED')) throw failure;
      skipped.push({ number, failure });
    }
  }
  return { workouts, skipped };
}

/** Workouts to notify as finished: ended in the last 15 min and after the last one notified, oldest first. Unix seconds. */
export function workoutsToNotify(workouts: readonly WorkoutTotals[], lastNotifiedEnd: number, now: number): WorkoutTotals[] {
  return workouts.filter((w) => now - w.endTime <= 15 * 60 && w.endTime > lastNotifiedEnd).sort((a, b) => a.endTime - b.endTime);
}
