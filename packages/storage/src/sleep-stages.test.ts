import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sleepStages } from './sleep-stages.ts';

const MIN = 60_000;

test('a night without segments has no stages', () => {
  assert.equal(sleepStages([]), undefined);
});

test('time and share per stage, nap and unknown together only when present', () => {
  const night = sleepStages([
    { start_at: 0, end_at: 30 * MIN, stage: 'light' },
    { start_at: 30 * MIN, end_at: 60 * MIN, stage: 'deep' },
    { start_at: 60 * MIN, end_at: 90 * MIN, stage: 'light' },
    { start_at: 90 * MIN, end_at: 100 * MIN, stage: 'unknown' },
  ]);
  assert.deepEqual(night, [
    { stage: 'deep', ms: 30 * MIN, share: 0.3 },
    { stage: 'light', ms: 60 * MIN, share: 0.6 },
    { stage: 'rem', ms: 0, share: 0 },
    { stage: 'awake', ms: 0, share: 0 },
    { stage: 'other', ms: 10 * MIN, share: 0.1 },
  ]);
  assert.equal(sleepStages([{ start_at: 0, end_at: MIN, stage: 'rem' }])!.length, 4);
});
