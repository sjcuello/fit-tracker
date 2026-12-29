import assert from 'node:assert/strict';
import test from 'node:test';

import { goalAt, goalStreaks } from './goal-streaks.ts';

test('a day without data pauses the streak, a missed one breaks it', () => {
  const r = goalStreaks([
    { value: 9000, goal: 8000 },
    { value: 7000, goal: 8000 },
    { value: 8000, goal: 8000 },
    { goal: 8000 },
    { value: 8500, goal: 8000 },
    { value: 300, goal: 8000, today: true },
  ]);
  assert.deepEqual(r, { days: ['met', 'missed', 'met', 'absent', 'met', 'pending'], current: 2, best: 2 });
});

test('today counts once met; days before the first goal are unknown', () => {
  assert.deepEqual(goalStreaks([{ value: 9000 }, { value: 9000, goal: 8000, today: true }]), { days: ['unknown', 'met'], current: 1, best: 1 });
});

test('the goal of a day is the last one set before it ended', () => {
  const history = [
    { value: 270, at: 100 },
    { value: 340, at: 200 },
    { value: 350, at: 300 },
  ];
  assert.equal(goalAt(history, 50), undefined);
  assert.equal(goalAt(history, 250), 340);
  assert.equal(goalAt(history, 1000), 350);
});
