import assert from 'node:assert/strict';
import test from 'node:test';

import { edwardsTrimp, loadTrend } from './training-load.ts';

test("Edwards' TRIMP: zone minutes times the zone, nothing for below zone 1 or missing", () => {
  assert.equal(edwardsTrimp({ zones: [10, 0, 5, 0, 2], below: 4, missing: 1 }), 35);
});

test('the week against the mean of the 4 before', () => {
  assert.equal(loadTrend(140, [100, 100, 100, 100])?.trend, 'higher');
  assert.deepEqual(loadTrend(60, [100, 0, 100, 100]), { usual: 75, ratio: 0.8, trend: 'similar' });
  assert.equal(loadTrend(50, [100, 100, 100, 100])?.trend, 'lower');
  assert.equal(loadTrend(50, [0, 0, 0, 0]), undefined);
  assert.equal(loadTrend(50, [100, 100, 100]), undefined);
});
