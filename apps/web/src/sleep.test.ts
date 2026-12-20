import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SleepNight } from '@fit-tracker/contracts';

import { HOUR, MINUTE } from './day.ts';
import { duration, mainNight, pieces, total, type Stage } from './sleep.ts';

const iso = (minute: number) => new Date(minute * MINUTE).toISOString();
const night = (...segments: [number, number, Stage][]): SleepNight => ({
  id: '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a',
  startAt: iso(0),
  endAt: iso(60),
  timezone: 'America/Argentina/Cordoba',
  revision: 1,
  segments: segments.map(([from, to, stage]) => ({
    startAt: iso(from),
    endAt: iso(to),
    stage,
    code: 1,
  })),
});
const minutes = (n: SleepNight) =>
  pieces(n).map(p => [p.from / MINUTE, p.to / MINUTE, p.stage]);

test('the stretches without a stage are part of the night, the edges included', () => {
  assert.deepEqual(minutes(night([5, 20, 'light'], [30, 50, 'deep'])), [
    [0, 5, undefined],
    [5, 20, 'light'],
    [20, 30, undefined],
    [30, 50, 'deep'],
    [50, 60, undefined],
  ]);
  assert.deepEqual(minutes(night([0, 60, 'unknown'])), [[0, 60, 'unknown']]);
  assert.deepEqual(minutes(night()), []);
});

test('totals add each stage, and a stage that did not appear has no total', () => {
  const all = pieces(
    night([0, 10, 'light'], [10, 25, 'rem'], [25, 40, 'light']),
  );
  assert.equal(total(all, 'light'), 25 * MINUTE);
  assert.equal(total(all, 'rem'), 15 * MINUTE);
  assert.equal(total(all, undefined), 20 * MINUTE);
  assert.equal(total(all, 'deep'), undefined);
});

test('durations in hours and minutes', () => {
  assert.equal(duration(7 * HOUR + 5 * MINUTE), '7 h 5 min');
  assert.equal(duration(59.6 * MINUTE), '1 h 0 min');
  assert.equal(duration(25 * MINUTE), '25 min');
});

test('the night of the summary is the longest one, and there is none without nights', () => {
  const nap = { ...night(), id: 'nap', startAt: iso(0), endAt: iso(30) };
  const long = { ...night(), id: 'long', startAt: iso(-400), endAt: iso(60) };
  assert.equal(mainNight([nap, long])?.id, 'long');
  assert.equal(mainNight([]), undefined);
});
