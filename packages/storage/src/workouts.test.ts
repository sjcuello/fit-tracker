import assert from 'node:assert/strict';
import { test } from 'node:test';

import { migrate } from './database.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { upsertDevice } from './repositories.ts';
import { HuaweiCodecError, type WorkoutTotals } from '@fit-tracker/protocols/huawei';

import { compareWorkout, readWorkoutMinutes, readWorkoutTotals, readWorkouts, workoutDays, workoutsToNotify, type StoredWorkout } from './workouts.ts';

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

test('readWorkoutMinutes keeps the minutes with heart rate inside a workout of this band and source', async () => {
  const db = openNodeDatabase();
  await migrate(db);
  for (const id of ['dev-1', 'dev-2']) await upsertDevice(db, { id, address: id, model: 'Band 10' }, 1);
  const MIN = 60_000;
  await db.run(
    `INSERT INTO workouts (device_id, source, start_at, end_at, activity_code, duration_seconds, received_at) VALUES ('dev-1', 'huawei_history', ?, ?, 2, 180, 1)`,
    [10 * MIN, 13 * MIN],
  );
  const minute = (device: string, at: number, bpm: number | null) =>
    db.run(`INSERT INTO minute_metrics (device_id, bucket_start, source, heart_rate, received_at) VALUES (?, ?, 'huawei_history', ?, 1)`, [device, at * MIN, bpm]);
  await minute('dev-1', 9, 150); // before the workout
  await minute('dev-1', 10, 120);
  await minute('dev-1', 11, null);
  await minute('dev-1', 12, 130);
  await minute('dev-1', 13, 170); // the workout's end is open
  await minute('dev-2', 11, 190);
  assert.deepEqual(await readWorkoutMinutes(db, 'dev-1', 'huawei_history'), [
    { start: 10 * MIN, min: 120, max: 120 },
    { start: 12 * MIN, min: 130, max: 130 },
  ]);
});

test('workoutDays by week: a workout from Sunday 23:40 to Monday counts in the week of that Sunday', () => {
  const DAY = 24 * HOUR;
  const days = workoutDays([workout(6 * 24 + 23.5, 2400, 7 * 24 + 0.5)], [0, 7 * DAY]);
  assert.deepEqual(days.map((d) => [d.workouts.length, d.seconds]), [
    [1, 2400],
    [0, undefined],
  ]);
});

test('compareWorkout: first, longest so far, against the plain mean of the earlier ones of its type', () => {
  const walk = (hour: number, minutes: number | null, code: number | null = 2): StoredWorkout => ({
    ...workout(hour, minutes === null ? null : minutes * 60),
    activity_code: code,
  });
  const all = [walk(1, 13), walk(2, 56), walk(3, 20), walk(4, 56), walk(5, null), walk(6, 99, 140)];
  assert.deepEqual(compareWorkout(all[0]!, all), { kind: 'first' });
  assert.deepEqual(compareWorkout(all[1]!, all), { kind: 'longest', total: 2 });
  assert.deepEqual(compareWorkout(all[2]!, all), { kind: 'average', previous: 2, seconds: -14.5 * 60 });
  // A tie with the longest is not a new longest.
  assert.equal(compareWorkout(all[3]!, all)?.kind, 'average');
  // No duration: not compared, and not counted for the others.
  assert.equal(compareWorkout(all[4]!, all), undefined);
  assert.deepEqual(compareWorkout(walk(7, 10), all), { kind: 'average', previous: 4, seconds: 10 * 60 - ((13 + 56 + 20 + 56) * 60) / 4 });
  // Another type, and no type.
  assert.deepEqual(compareWorkout(all[5]!, all), { kind: 'first' });
  assert.equal(compareWorkout(walk(8, 30, null), all), undefined);
});

test('readWorkoutTotals skips a workout the band refuses and stops on any other failure', async () => {
  const totals = (number: number): WorkoutTotals => ({ number, startTime: number * 100, endTime: number * 100 + 60 });
  const refused = new HuaweiCodecError('COMMAND_REJECTED', 'status 123001');
  const read = await readWorkoutTotals((n) => (n === 2 ? Promise.reject(refused) : Promise.resolve(totals(n))), [1, 2, 3]);
  assert.deepEqual(read.workouts.map((w) => w.number), [1, 3]);
  assert.deepEqual(read.skipped, [{ number: 2, failure: refused }]);
  const timeout = new HuaweiCodecError('TIMEOUT', 'No reply');
  await assert.rejects(readWorkoutTotals((n) => (n === 2 ? Promise.reject(timeout) : Promise.resolve(totals(n))), [1, 2, 3]), timeout);
});

test('workoutsToNotify gives only new workouts that ended in the last 15 min, oldest first', () => {
  const now = 10_000;
  const ended = (number: number, endTime: number): WorkoutTotals => ({ number, startTime: endTime - 600, endTime });
  const notified = ended(1, now - 300);
  const old = ended(2, now - 16 * 60);
  const [newer, older] = [ended(3, now - 60), ended(4, now - 120)];
  assert.deepEqual(workoutsToNotify([notified, old, newer, older], notified.endTime, now).map((w) => w.number), [4, 3]);
  assert.deepEqual(workoutsToNotify([notified], notified.endTime, now), []);
});
