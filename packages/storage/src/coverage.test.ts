import assert from 'node:assert/strict';
import { test } from 'node:test';

import { heartRateCoverage } from './coverage.ts';

const HOUR = 3_600_000;
const hour = (i: number, heartRateMinutes: number) => ({ start: i * HOUR, stepMinutes: 10, heartRateMinutes, stressCount: 0, spo2Count: 0 });

test('counts hours with heart rate, not hours with only steps', () => {
  const hours = [hour(0, 3), hour(1, 0), hour(2, 1), hour(30, 5)];
  assert.deepEqual(heartRateCoverage(hours, 0, 24 * HOUR, true), { withHeartRate: 2, elapsed: 24, incomplete: true });
});

test('today counts the current hour and is never incomplete', () => {
  assert.deepEqual(heartRateCoverage([hour(0, 3)], 0, 9 * HOUR + 1), { withHeartRate: 1, elapsed: 10, incomplete: false });
});

test('a finished day with 12 hours is complete, with none is absent', () => {
  const twelve = Array.from({ length: 12 }, (_, i) => hour(i, 2));
  assert.equal(heartRateCoverage(twelve, 0, 24 * HOUR, true).incomplete, false);
  assert.equal(heartRateCoverage(twelve.slice(1), 0, 24 * HOUR, true).incomplete, true);
  assert.deepEqual(heartRateCoverage([], 0, 24 * HOUR, true), { withHeartRate: 0, elapsed: 24, incomplete: false });
});
