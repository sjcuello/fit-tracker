import assert from 'node:assert/strict';
import { test } from 'node:test';

import { migrate } from './database.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { upsertDevice } from './repositories.ts';
import { readWorkouts, workoutDays, type StoredWorkout } from './workouts.ts';

const HOUR = 3_600_000;

test('readWorkouts keeps to the band, the source and the range, and leaves NULL as NULL', async () => {
  const db = openNodeDatabase();
  await migrate(db);
  for (const id of ['dev-1', 'dev-2']) await upsertDevice(db, { id, address: id, model: 'Band 10' }, 1);
  const insert = (device: string, source: string, start: number, duration: number | null) =>
    db.run(
      `INSERT INTO workouts (device_id, source, start_at, end_at, activity_code, duration_seconds, received_at)
       VALUES (?, ?, ?, ?, 2, ?, 1)`,
      [device, source, start, start + HOUR, duration],
    );
  await insert('dev-1', 'huawei_history', 2 * HOUR, 600);
  await insert('dev-1', 'huawei_history', 1 * HOUR, null);
  await insert('dev-1', 'huawei_history', 30 * HOUR, 60);
  await insert('dev-1', 'simulator', 3 * HOUR, 60);
  await insert('dev-2', 'huawei_history', 4 * HOUR, 60);
  const read = await readWorkouts(db, 'dev-1', 'huawei_history', 0, 24 * HOUR);
  assert.deepEqual(read.map((w) => [w.start_at / HOUR, w.duration_seconds, w.steps]), [
    [1, null, null],
    [2, 600, null],
  ]);
});

const workout = (startHour: number, duration: number | null, endHour = startHour + 1): StoredWorkout => ({
  start_at: startHour * HOUR,
  end_at: endHour * HOUR,
  activity_code: 2,
  duration_seconds: duration,
  steps: null,
  calories_raw: null,
  distance_raw: null,
  min_heart_rate: null,
  max_heart_rate: null,
});

test('workoutDays groups by start day, adds the band durations and marks a day missing one', () => {
  const days = workoutDays([workout(1, 600), workout(2, null), workout(23, 300, 25)], [0, 24 * HOUR, 48 * HOUR]);
  assert.deepEqual(
    days.map((d) => [d.workouts.length, d.seconds, d.incomplete]),
    [
      // The 23:00 workout crosses midnight and still counts on the day it started.
      [3, 900, true],
      [0, undefined, false],
      [0, undefined, false],
    ],
  );
  assert.deepEqual(workoutDays([workout(1, null)], [0]).map((d) => [d.seconds, d.incomplete]), [[undefined, true]]);
});

test('workoutDays adds the band kcal and marks a day missing some, never counting the missing as 0', () => {
  const kcal = (startHour: number, calories: number | null): StoredWorkout => ({ ...workout(startHour, 60), calories_raw: calories });
  const days = workoutDays([kcal(1, 120), kcal(2, 50), kcal(30, null), kcal(31, 35)], [0, 24 * HOUR, 48 * HOUR]);
  assert.deepEqual(
    days.map((d) => [d.calories, d.caloriesIncomplete]),
    [
      [170, false],
      [35, true],
      [undefined, false],
    ],
  );
  assert.deepEqual(workoutDays([kcal(1, null)], [0]).map((d) => [d.calories, d.caloriesIncomplete]), [[undefined, true]]);
});
