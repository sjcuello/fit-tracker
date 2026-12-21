import assert from 'node:assert/strict';
import { test } from 'node:test';

import { migrate, readHours, upsertDevice } from '@fit-tracker/storage';
import { openNodeDatabase } from '@fit-tracker/storage/node';

import { saveSimulation, simulate } from './simulator.ts';

const until = Date.parse('2026-01-15T15:00:30Z') / 1000; // 12:00:30 in Cordoba
const week = { seed: 1, until, days: 7 };

test('the same seed gives the same data, another seed gives other data', () => {
  assert.deepEqual(simulate(week), simulate(week));
  assert.notDeepEqual(simulate(week), simulate({ ...week, seed: 2 }));
});

test('a later or longer window keeps what an earlier one returned', () => {
  for (const seed of [1, 2, 3]) {
    const first = simulate({ ...week, seed });
    const later = simulate({ seed, until: until + 86_400, days: 9 });
    const minutes = new Map(later.samples.map(s => [s.timestamp, s]));
    for (const s of first.samples)
      assert.deepEqual(minutes.get(s.timestamp), s);
    const nights = new Map(later.nights.map(n => [n.recordStart, n]));
    for (const n of first.nights)
      assert.deepEqual(nights.get(n.recordStart), n);
  }
});

test('nothing is in the future and no minute repeats', () => {
  const { samples, nights } = simulate(week);
  assert.ok(samples.every(s => s.timestamp % 60 === 0));
  assert.equal(samples.at(-1)!.timestamp, until - 30 - 60);
  assert.ok(nights.every(n => n.recordEnd <= until));
  assert.equal(new Set(samples.map(s => s.timestamp)).size, samples.length);
});

test('a month has nights over midnight, missing nights, gaps and runs', () => {
  const { samples, nights } = simulate({ ...week, days: 30 });
  assert.ok(nights.length < 30 && nights.length >= 24);
  const localDay = (s: number) => Math.floor((s - 3 * 3600) / 86_400);
  assert.ok(nights.some(n => localDay(n.recordStart) < localDay(n.recordEnd)));
  for (const n of nights) {
    let end = n.recordStart;
    for (const s of n.segments) {
      assert.equal(s.start, end);
      assert.ok(s.end > s.start);
      end = s.end;
    }
    assert.equal(end, n.recordEnd);
  }
  assert.ok(
    samples.some(
      (s, i) => i > 0 && s.timestamp - samples[i - 1]!.timestamp > 60,
    ),
  );
  assert.ok(samples.some(s => s.heartRate! > 130 && s.steps! > 140));
  assert.ok(samples.every(s => s.heartRate! > 40 && s.heartRate! < 180));
});

test('a run every third day is a workout, without calories or distance, the same in a later window', () => {
  const { samples, workouts } = simulate({ ...week, days: 30 });
  assert.ok(workouts.length >= 9 && workouts.length <= 11);
  for (const w of workouts) {
    const minutes = samples.filter(s => s.timestamp >= w.startTime && s.timestamp < w.endTime);
    assert.equal(w.duration, w.endTime - w.startTime);
    assert.equal(w.steps, minutes.reduce((sum, s) => sum + s.steps!, 0));
    assert.ok(w.minHeartRate! > 120 && w.maxHeartRate! < 180);
    assert.deepEqual([w.calories, w.distance], [undefined, undefined]);
  }
  const later = simulate({ ...week, until: until + 86_400, days: 31 }).workouts;
  for (const w of workouts) assert.deepEqual(later.find(x => x.startTime === w.startTime), w);
});

test('a firmware without HRV leaves it absent', () => {
  const { nights } = simulate({ ...week, hrv: false });
  assert.ok(nights.length > 0);
  assert.ok(nights.every(n => !('avgHrv' in n.summary)));
});

test('is stored as simulator, also out of order and repeated', async () => {
  const db = openNodeDatabase();
  await migrate(db);
  await upsertDevice(db, { id: 'synthetic', address: 'simulator' });
  const data = simulate({ ...week, days: 1 });
  await saveSimulation(db, 'synthetic', data, until);
  const shuffled = [...data.samples].reverse().concat(data.samples);
  await saveSimulation(db, 'synthetic', { ...data, samples: shuffled }, until);
  assert.deepEqual(
    await db.all(
      'SELECT source, max(revision) revision, count(*) n FROM minute_metrics GROUP BY source',
    ),
    [{ source: 'simulator', revision: 1, n: data.samples.length }],
  );
  assert.deepEqual(
    await db.all('SELECT DISTINCT source, revision FROM sleep_sessions'),
    [{ source: 'simulator', revision: 1 }],
  );
  assert.deepEqual(
    await db.all('SELECT source, max(revision) revision, count(*) n FROM workouts GROUP BY source'),
    data.workouts.length ? [{ source: 'simulator', revision: 1, n: data.workouts.length }] : [],
  );
  db.close();
});

test('hours read back from the database match the samples, without inventing the missing ones', async () => {
  const db = openNodeDatabase();
  await migrate(db);
  await upsertDevice(db, { id: 'synthetic', address: 'simulator' });
  const data = simulate({ ...week, days: 2 });
  await saveSimulation(db, 'synthetic', data, until);
  const from = Date.parse('2026-01-14T03:00:00Z');
  const to = from + 86_400_000;
  const hours = await readHours(db, 'synthetic', 'simulator', from, to);
  const own = data.samples.filter(
    s => s.timestamp * 1000 >= from && s.timestamp * 1000 < to,
  );
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  assert.equal(sum(hours.map(h => h.steps ?? 0)), sum(own.map(s => s.steps!)));
  assert.equal(sum(hours.map(h => h.stepMinutes)), own.length);
  assert.equal(
    Math.max(...hours.map(h => h.heartRateMax!)),
    Math.max(...own.map(s => s.heartRate!)),
  );
  assert.deepEqual(
    await readHours(db, 'synthetic', 'huawei_history', from, to),
    [],
  );
  db.close();
});
