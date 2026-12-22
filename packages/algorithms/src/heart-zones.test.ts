import assert from 'node:assert/strict';
import test from 'node:test';

import { maxHeartRate, observedMaxHeartRate, tanakaMaxHeartRate, zoneMinutes, zoneOf } from './heart-zones.ts';

const MINUTE = 60_000;
const minutes = (...bpm: number[]) => bpm.map((b, i) => ({ start: i * MINUTE, min: b, max: b }));

test('Tanaka by age: born 1995, in 2026', () => {
  assert.equal(tanakaMaxHeartRate(2026 - 1995), 186);
  assert.deepEqual(maxHeartRate(31, observedMaxHeartRate(minutes(150, 160, 155))), { bpm: 186, source: 'estimated', version: 'heart-zones@1' });
});

test('a maximum held 2 minutes in a row beats the estimate; a lone spike does not', () => {
  assert.deepEqual(maxHeartRate(31, observedMaxHeartRate(minutes(170, 190, 192, 180))), {
    bpm: 190,
    source: 'observed',
    at: MINUTE,
    version: 'heart-zones@1',
  });
  assert.equal(maxHeartRate(31, observedMaxHeartRate(minutes(150, 200, 150))).bpm, 186);
  // Two minutes apart are not in a row.
  assert.equal(observedMaxHeartRate([{ start: 0, min: 199, max: 199 }, { start: 2 * MINUTE, min: 199, max: 199 }]), undefined);
});

test('zone edges with a maximum of 190', () => {
  assert.deepEqual([94, 95, 114, 133, 152, 171, 200].map((b) => zoneOf(b, 190)), [0, 1, 2, 3, 4, 5, 5]);
  assert.deepEqual(zoneMinutes(minutes(94, 95, 114, 133, 152, 171), 190, 6), { zones: [1, 1, 1, 1, 1], below: 1, missing: 0 });
});

test('minutes without a reading are missing, never in a zone', () => {
  const z = zoneMinutes(minutes(...Array<number>(18).fill(120)), 186, 19);
  assert.equal(z.zones.reduce((a, b) => a + b, 0) + z.below, 18);
  assert.equal(z.missing, 1);
});
