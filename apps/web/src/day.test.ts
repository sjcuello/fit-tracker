import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  coverage,
  dayRange,
  gaps,
  HOUR,
  hourly,
  localDate,
  MINUTE,
  runs,
  summarize,
  ticks,
} from './day.ts';

const CORDOBA = 'America/Argentina/Cordoba';
const iso = (at: number) => new Date(at).toISOString();

test('the day is the one of the user, not the one of the browser or UTC', () => {
  const { from, to } = dayRange('2026-01-15', CORDOBA);
  assert.equal(iso(from), '2026-01-15T03:00:00.000Z');
  assert.equal(to - from, 24 * HOUR);
  assert.equal(localDate(from, CORDOBA), '2026-01-15');
  assert.equal(localDate(from - 1, CORDOBA), '2026-01-14');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('days of 23 and 25 hours, also when midnight does not exist', () => {
  const hours = (date: string, zone: string) => {
    const { from, to } = dayRange(date, zone);
    return (to - from) / HOUR;
  };
  assert.equal(hours('2026-03-29', 'Europe/Madrid'), 23);
  assert.equal(hours('2026-10-25', 'Europe/Madrid'), 25);
  // Sao Paulo, 2018: the clock went from 23:59 to 01:00.
  const start = dayRange('2018-11-04', 'America/Sao_Paulo').from;
  assert.equal(iso(start), '2018-11-04T03:00:00.000Z');
  assert.equal(hours('2018-11-04', 'America/Sao_Paulo'), 23);
});

const at = (minute: number, value = 60) => ({ at: minute * MINUTE, value });

test('the line breaks after more than five minutes without data', () => {
  const points = [at(0), at(1), at(6), at(12), at(13)];
  assert.deepEqual(
    runs(points).map(r => r.length),
    [3, 2],
  );
  assert.deepEqual(runs([]), []);
  assert.deepEqual(gaps(points, 0, 30 * MINUTE), [
    { from: 7 * MINUTE, to: 12 * MINUTE },
    { from: 14 * MINUTE, to: 30 * MINUTE },
  ]);
  assert.deepEqual(gaps([], 0, HOUR), [{ from: 0, to: HOUR }]);
});

test('an hour without data has no total, an hour of zeros has 0', () => {
  const hours = hourly(
    [at(0, 0), at(59, 0), at(120, 7), at(121, 5)],
    0,
    3 * HOUR,
  );
  assert.deepEqual(
    hours.map(h => h.summary?.sum),
    [0, undefined, 12],
  );
  assert.deepEqual(summarize([at(0, 50), at(1, 70)]), {
    minutes: 2,
    sum: 120,
    min: 50,
    max: 70,
    average: 60,
  });
});

test('heart rate coverage counts hours with a value among the ones begun', () => {
  // Three minutes in the first hour, one in the third, none in the second.
  const points = [at(0), at(1), at(59), at(150)];
  assert.deepEqual(coverage(points, 0, 24 * HOUR, 24 * HOUR), {
    hours: 2,
    of: 24,
  });
  // Today at 02:31: the third hour has begun, later ones have not happened.
  assert.deepEqual(coverage(points, 0, 24 * HOUR, 151 * MINUTE), {
    hours: 2,
    of: 3,
  });
  assert.deepEqual(coverage([], 0, 24 * HOUR, 24 * HOUR), {
    hours: 0,
    of: 24,
  });
});

test('axis values are round and cover the data', () => {
  assert.deepEqual(ticks(0, 3170), [0, 1000, 2000, 3000, 4000]);
  assert.deepEqual(ticks(53, 159), [50, 100, 150, 200]);
  assert.deepEqual(ticks(60, 60), [60, 61]);
  assert.deepEqual(ticks(0, 0), [0, 1]);
});
