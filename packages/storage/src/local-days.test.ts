import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, dayStart, localDate, weekStart } from './local-days.ts';

// Brazil still had daylight saving in 2018: on 4/11 the clock jumped from 00:00 to 01:00.
process.env.TZ = 'America/Sao_Paulo';

test('the Monday of a Sunday is the Monday before', () => {
  const sunday = new Date(2026, 11, 27, 22, 30).getTime();
  assert.equal(weekStart(sunday), new Date(2026, 11, 21).getTime());
  assert.equal(weekStart(new Date(2026, 11, 21, 0, 0).getTime()), new Date(2026, 11, 21).getTime());
});

test('addDays across a daylight saving change lands on local midnight, where 48 h would not', () => {
  const saturday = new Date(2018, 10, 3).getTime();
  const monday = addDays(saturday, 2);
  assert.deepEqual([new Date(monday).getDate(), new Date(monday).getHours()], [5, 0]);
  assert.equal(new Date(saturday + 2 * 86_400_000).getHours(), 1);
  assert.equal(addDays(monday, -2), saturday);
  assert.equal(dayStart(monday + 3_600_000), monday);
});

test('localDate of 23:59 is that day', () => {
  assert.equal(localDate(new Date(2026, 11, 30, 23, 59).getTime()), '2026-12-30');
  assert.equal(localDate(new Date(2027, 0, 1, 0, 0).getTime()), '2027-01-01');
});
