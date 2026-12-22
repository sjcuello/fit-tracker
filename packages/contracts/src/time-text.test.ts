import assert from 'node:assert/strict';
import { test } from 'node:test';

import { profileFormErrors } from './profile.ts';
import { shortTime } from './time-text.ts';

test('shortTime: relative while recent, the hour today or yesterday, the date before', () => {
  const now = new Date(2026, 11, 22, 17, 30).getTime();
  assert.equal(shortTime(now - 20_000, now), 'hace un momento');
  assert.equal(shortTime(now - 5 * 60_000, now), 'hace 5 min');
  assert.match(shortTime(new Date(2026, 11, 22, 14, 30).getTime(), now), /^hoy 14:30/);
  assert.match(shortTime(new Date(2026, 11, 21, 22, 10).getTime(), now), /^ayer 22:10/);
  assert.equal(shortTime(new Date(2026, 11, 3, 9, 0).getTime(), now), '3 dic');
});

test('profileFormErrors names only the fields out of range', () => {
  const form = { heightCm: '30', weightKg: '74,5', birthYear: '', sex: '' as const };
  assert.deepEqual(Object.keys(profileFormErrors(form)), ['heightCm']);
  assert.deepEqual(profileFormErrors({ ...form, heightCm: '178' }), {});
});
