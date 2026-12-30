import assert from 'node:assert/strict';
import test from 'node:test';

import { mifflinStJeor } from './basal-metabolism.ts';

test('Mifflin-St Jeor for a man and a woman', () => {
  assert.equal(mifflinStJeor({ weightKg: 80, heightCm: 175, age: 32, sex: 'male' }), 1738.75);
  assert.equal(mifflinStJeor({ weightKg: 60, heightCm: 165, age: 30, sex: 'female' }), 1320.25);
});

test('any absent field, no estimate', () => {
  assert.equal(mifflinStJeor({ weightKg: null, heightCm: 175, age: 32, sex: 'male' }), undefined);
  assert.equal(mifflinStJeor({ weightKg: 80, heightCm: 175, age: 32, sex: null }), undefined);
});
