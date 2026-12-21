// SPDX-License-Identifier: AGPL-3.0-or-later
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  calculateLevel,
  calculateNormalizedFinalScore,
  calculateScoreFactor,
  calculateStressHrvParameters,
  calibrateScoreFactor,
} from './stress-hrv.ts';

// 75 beats (~60 s) around 800 ms: integer jitter plus an 8-beat "breathing" swing, and every
// 17th beat with sqi 0. Expected values come from running Gadgetbridge's Java classes
// (@ b7bbf2c3b, JDK, slf4j stubbed) on exactly this input.
const BREATH = [0, 20, 35, 20, 0, -20, -35, -20];
const rri = Array.from({ length: 75 }, (_, i) => 800 + ((i * 37) % 61) - 30 + BREATH[i % 8]!);
const sqi = rri.map((_, i) => (i % 17 === 5 ? 0 : 100));
const JAVA_PARAMS = [18.0, 2.689725, 140.0, 1.6916043, 34.430984, 800.0, 0.74443597, 173.48997, 36.391678, 17.045832];

const close = (actual: number, expected: number, tolerance = 1e-5): void =>
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)), `${actual} != ${expected}`);

describe('calculateStressHrvParameters', () => {
  it('matches the Java output on a steady synthetic series', () => {
    const params = calculateStressHrvParameters(rri, sqi, 60);
    assert.ok(params);
    assert.equal(params.length, 10);
    params.forEach((value, i) => close(value, JAVA_PARAMS[i]!));
    assert.deepEqual(calculateStressHrvParameters(rri, sqi, 60), params);
  });

  it('returns undefined where Java returns null', () => {
    assert.equal(calculateStressHrvParameters(rri.slice(0, 29), sqi, 60), undefined); // < 30 RR
    assert.equal(calculateStressHrvParameters(rri, sqi, 50), undefined); // signal time out of range
    assert.equal(calculateStressHrvParameters(rri, sqi.slice(0, 40), 60), undefined); // fewer sqi than RR
    assert.equal(calculateStressHrvParameters(rri, sqi.map(() => 0), 60), undefined); // no good signal
    assert.equal(calculateStressHrvParameters(rri.map(() => 800), sqi, 60), undefined); // no variability
  });
});

describe('stress score', () => {
  it('matches the Java score chain', () => {
    const factor = calculateScoreFactor(JAVA_PARAMS);
    close(factor, 3.298043);
    assert.equal(calculateNormalizedFinalScore(factor), 47);
    close(calibrateScoreFactor(55, factor), 3.745323);

    const other = calculateScoreFactor([20, 6, 180, 30, 35, 700, 0.4, 150, 200, 40]);
    close(other, 3.8616369);
    assert.equal(calculateNormalizedFinalScore(other), 55);
    close(calibrateScoreFactor(70, other), 4.715184);
    close(calibrateScoreFactor(10, 3.5), 2.9285715); // user score clamped to 40
  });

  it('clamps and maps to levels', () => {
    assert.equal(calculateNormalizedFinalScore(-1), 15);
    assert.equal(calculateNormalizedFinalScore(100), 90);
    assert.equal(calculateNormalizedFinalScore(3), 43); // (int)(3 * 14 + 1.5)
    assert.deepEqual([15, 29, 30, 59, 60, 79, 80, 90].map(calculateLevel), [1, 1, 2, 2, 3, 3, 4, 4]);
  });
});
