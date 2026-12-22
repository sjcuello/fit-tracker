import assert from 'node:assert/strict';
import { test } from 'node:test';

import { profileFormErrors } from './profile.ts';
import { dayAndHour, shortTime } from './time-text.ts';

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

test('dayAndHour: today, tomorrow, yesterday or the weekday, in 24 hours', () => {
  const now = new Date(2026, 11, 22, 17, 30).getTime();
  assert.equal(dayAndHour(new Date(2026, 11, 22, 20, 59).getTime(), now), 'hoy 20:59');
  assert.equal(dayAndHour(new Date(2026, 11, 23, 2, 59).getTime(), now), 'mañana 02:59');
  assert.equal(dayAndHour(new Date(2026, 11, 21, 22, 10).getTime(), now), 'ayer 22:10');
  assert.equal(dayAndHour(new Date(2026, 11, 24, 2, 59).getTime(), now), 'el jue 24 02:59');
});
