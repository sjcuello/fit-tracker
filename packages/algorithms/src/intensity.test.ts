import assert from 'node:assert/strict';
import test from 'node:test';

import { intensityMinutes } from './intensity.ts';

const minutes = (...bpm: number[]) => bpm.map((b, i) => ({ start: i * 60_000, min: b, max: b }));

test('ACSM thresholds with a maximum of 200; vigorous count double', () => {
  assert.deepEqual(intensityMinutes(minutes(127, 128, 153, 154, 190), 200), { moderate: 2, vigorous: 2, equivalent: 6 });
});

test('no readings, no minutes', () => {
  assert.deepEqual(intensityMinutes([], 186), { moderate: 0, vigorous: 0, equivalent: 0 });
});
