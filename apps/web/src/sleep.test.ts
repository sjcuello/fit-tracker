import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SleepNight } from '@fit-tracker/contracts';

import { HOUR, MINUTE } from './day.ts';
import {
  baseline,
  duration,
  mainNight,
  outsideSession,
  pieces,
  total,
  type Stage,
} from './sleep.ts';

const iso = (minute: number) => new Date(minute * MINUTE).toISOString();
const night = (...segments: [number, number, Stage][]): SleepNight => ({
  id: '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a',
  startAt: iso(0),
  endAt: iso(60),
  timezone: 'America/Argentina/Cordoba',
  revision: 1,
  segments: segments.map(([from, to, stage]) => ({
    startAt: iso(from),
    endAt: iso(to),
    stage,
    code: 1,
  })),
});
const minutes = (n: SleepNight) =>
  pieces(n).map(p => [p.from / MINUTE, p.to / MINUTE, p.stage]);

test('the stretches without a stage are part of the night, the edges included', () => {
  assert.deepEqual(minutes(night([5, 20, 'light'], [30, 50, 'deep'])), [
    [0, 5, undefined],
    [5, 20, 'light'],
    [20, 30, undefined],
    [30, 50, 'deep'],
    [50, 60, undefined],
  ]);
  assert.deepEqual(minutes(night([0, 60, 'unknown'])), [[0, 60, 'unknown']]);
  assert.deepEqual(minutes(night()), []);
});

test('totals add each stage, and a stage that did not appear has no total', () => {
  const all = pieces(
    night([0, 10, 'light'], [10, 25, 'rem'], [25, 40, 'light']),
  );
  assert.equal(total(all, 'light'), 25 * MINUTE);
  assert.equal(total(all, 'rem'), 15 * MINUTE);
  assert.equal(total(all, undefined), 20 * MINUTE);
  assert.equal(total(all, 'deep'), undefined);
});

test('durations in hours and minutes', () => {
  assert.equal(duration(7 * HOUR + 5 * MINUTE), '7 h 5 min');
  assert.equal(duration(59.6 * MINUTE), '1 h 0 min');
  assert.equal(duration(25 * MINUTE), '25 min');
});

test('the night of the summary is the longest one, and there is none without nights', () => {
  const nap = { ...night(), id: 'nap', startAt: iso(0), endAt: iso(30) };
  const long = { ...night(), id: 'long', startAt: iso(-400), endAt: iso(60) };
  assert.equal(mainNight([nap, long])?.id, 'long');
  assert.equal(mainNight([]), undefined);
});

test('the baseline is the median of the main night of each day with the value, and needs 7 of them', () => {
  const zone = 'UTC';
  // Ends at noon of that day of December 2026, so its local date is that day.
  const on = (day: number, extra: Partial<SleepNight> = {}): SleepNight => ({
    ...night(),
    id: `night-${day}`,
    startAt: new Date(Date.UTC(2026, 11, day, 4)).toISOString(),
    endAt: new Date(Date.UTC(2026, 11, day, 12)).toISOString(),
    ...extra,
  });
  const hrv = (n: SleepNight) => n.avgHrvMs;
  const sample = [
    on(-12, { avgHrvMs: 999 }), // November 18, 29 days before: outside the window
    ...[40, 50, 60, 45, 55, 70].map((v, i) => on(10 + i, { avgHrvMs: v })),
    on(16), // without HRV: skipped, not a 0
    on(17, { avgHrvMs: 65 }),
    // A nap of the same day with HRV does not count as another night.
    {
      ...on(17, { avgHrvMs: 10 }),
      id: 'nap',
      startAt: new Date(Date.UTC(2026, 11, 17, 11)).toISOString(),
    },
  ];

  assert.deepEqual(baseline(sample, '2026-12-17', zone, hrv), {
    count: 7,
    median: 55,
    last: { date: '2026-12-17', value: 65 },
  });
  // Six nights with the value: not enough, and the latest night says it has none.
  assert.deepEqual(baseline(sample, '2026-12-16', zone, hrv), {
    count: 6,
    median: undefined,
    last: { date: '2026-12-16', value: undefined },
  });
  // An even count takes the middle two.
  const even = [...sample, on(18, { avgHrvMs: 80 })];
  assert.equal(baseline(even, '2026-12-18', zone, hrv).median, 57.5);
  assert.deepEqual(baseline([], '2026-12-18', zone, hrv), {
    count: 0,
    median: undefined,
    last: undefined,
  });
});

test('stages before the start or after the end of the session are told apart, the session unchanged', () => {
  const n = night([-21, 0, 'awake'], [0, 50, 'light'], [50, 66, 'awake']);
  const outside = (x: SleepNight) =>
    outsideSession(pieces(x), x).map(p => [p.from / MINUTE, p.to / MINUTE, p.stage]);
  assert.deepEqual(outside(n), [
    [-21, 0, 'awake'],
    [60, 66, 'awake'],
  ]);
  assert.deepEqual(outside(night([0, 60, 'light'])), []);
  assert.deepEqual(outside(night([-5, 10, 'light'])), [[-5, 0, 'light']]);
});
