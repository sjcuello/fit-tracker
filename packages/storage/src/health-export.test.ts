import assert from 'node:assert/strict';
import { test } from 'node:test';

import { migrate } from './database.ts';
import { BATCH_LIMIT, exportToHealth, resetHealthExport, type HealthPort, type HealthRecord, type HealthType } from './health-export.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { saveStepSamples, saveWorkouts, upsertDevice } from './repositories.ts';

const ALL: HealthType[] = ['exercise', 'heart_rate', 'distance', 'active_calories'];
// 22/12 13:42:12 UTC, in seconds like the band.
const START = 1_766_410_932;

async function setup() {
  const db = openNodeDatabase();
  await migrate(db);
  await upsertDevice(db, { id: 'dev-1', address: 'AA:BB:CC:DD:EE:FF', model: 'Band 10' }, 1);
  return db;
}

/** Remembers every call; `fail` makes the n-th call throw, `reject` refuses the ids it names. */
function fakePort(options: { fail?: number; reject?: string[] } = {}) {
  const calls: HealthRecord[][] = [];
  const port: HealthPort = {
    write: async (records) => {
      calls.push(records);
      if (calls.length === options.fail) throw new Error('rate limited');
      return { rejected: records.filter((r) => options.reject?.includes(r.id)).map((r) => ({ id: r.id, reason: 'overlap' })) };
    },
  };
  return { port, calls };
}

const lifting = { number: 1, startTime: START, endTime: START + 1115, type: 140, calories: 50, distance: 0 };

test('a workout becomes a session with its kcal, distance and one heart rate sample per measured minute', async () => {
  const db = await setup();
  await saveWorkouts(db, 'dev-1', [lifting], START + 2000, 5_000);
  // 19 minutes from the first after the start; 18 fall inside the window, one of them without heart rate.
  const minutes = Array.from({ length: 19 }, (_, i) => ({
    timestamp: Math.floor(START / 60) * 60 + 60 * (i + 1),
    steps: 0,
    ...(i === 7 ? {} : { heartRate: 65 + (i % 13) }),
    unknown: [],
  }));
  await saveStepSamples(db, 'dev-1', minutes, START + 2000, 4_000);
  const { port, calls } = fakePort();
  const result = await exportToHealth(db, 'dev-1', port, ALL);
  const [records = []] = calls;
  const by = (kind: string) => records.find((r) => r.kind === kind);
  assert.deepEqual(
    records.map((r) => r.id),
    ['workout', 'workout-hr', 'workout-kcal', 'workout-distance'].map((k) => `ft:${k}:dev-1:${START * 1000}`),
  );
  assert.deepEqual(by('workout'), {
    kind: 'workout',
    id: `ft:workout:dev-1:${START * 1000}`,
    version: 1e13 + 5_000,
    start: START * 1000,
    end: (START + 1115) * 1000,
    activity: 'strength_training',
    title: 'Levantamiento de pesas',
  });
  const hr = by('workout-hr');
  assert.equal(hr?.kind === 'workout-hr' && hr.samples.length, 17);
  assert.equal((by('workout-kcal') as { kcal: number }).kcal, 50);
  // A 0 the band sent is written as 0.
  assert.equal((by('workout-distance') as { meters: number }).meters, 0);
  assert.equal(result.written, 4);
});

test('absent kcal and distance give no record, and simulated workouts give nothing', async () => {
  const db = await setup();
  await saveWorkouts(db, 'dev-1', [{ number: 1, startTime: START, endTime: START + 600 }], START + 700, 1);
  await saveWorkouts(db, 'dev-1', [{ ...lifting, startTime: START + 3600, endTime: START + 4000 }], START + 5000, 1, 'simulator');
  const { port, calls } = fakePort();
  await exportToHealth(db, 'dev-1', port, ALL);
  assert.deepEqual(
    calls.flat().map((r) => [r.kind, r.kind === 'workout' && r.title]),
    [['workout', 'Tipo sin dato']],
  );
});

test('the same data gives the same version, a correction a newer one under the same id, and no change no call', async () => {
  const db = await setup();
  await saveWorkouts(db, 'dev-1', [lifting], START + 2000, 5_000);
  const first = fakePort();
  await exportToHealth(db, 'dev-1', first.port, ['exercise']);
  const again = fakePort();
  await saveWorkouts(db, 'dev-1', [lifting], START + 2000, 6_000);
  await exportToHealth(db, 'dev-1', again.port, ['exercise']);
  assert.equal(again.calls.length, 0);
  await saveWorkouts(db, 'dev-1', [{ ...lifting, endTime: START + 1200 }], START + 2000, 7_000);
  const corrected = fakePort();
  await exportToHealth(db, 'dev-1', corrected.port, ['exercise']);
  const [before] = first.calls.flat();
  const [after] = corrected.calls.flat();
  assert.equal(after?.id, before?.id);
  assert.ok((after?.version ?? 0) > (before?.version ?? 0));
  assert.equal(after?.end, (START + 1200) * 1000);
});

test('a heart rate minute arriving after its workout sends the workout again', async () => {
  const db = await setup();
  await saveWorkouts(db, 'dev-1', [lifting], START + 2000, 5_000);
  await exportToHealth(db, 'dev-1', fakePort().port, ALL);
  await saveStepSamples(db, 'dev-1', [{ timestamp: START + 120, steps: 0, heartRate: 70, unknown: [] }], START + 2000, 9_000);
  const { port, calls } = fakePort();
  await exportToHealth(db, 'dev-1', port, ALL);
  const hr = calls.flat().find((r) => r.kind === 'workout-hr');
  assert.equal(hr?.version, 1e13 + 9_000);
});

test('the history goes in batches, a failed call resumes there, a refused record does not stop the rest', async () => {
  const db = await setup();
  // 1.200 workouts with only a session each: batches of 1000 and 200.
  const many = Array.from({ length: 1200 }, (_, i) => ({ number: i, startTime: START + i * 3600, endTime: START + i * 3600 + 60 }));
  await saveWorkouts(db, 'dev-1', many, START + 1300 * 3600, 1);
  const cut = fakePort({ fail: 2 });
  const stopped = await exportToHealth(db, 'dev-1', cut.port, ['exercise']);
  assert.deepEqual(cut.calls.map((c) => c.length), [BATCH_LIMIT, 200]);
  assert.equal(stopped.remaining, 200);
  assert.ok(stopped.failure);
  const refusedId = `ft:workout:dev-1:${(START + 1100 * 3600) * 1000}`;
  const resumed = fakePort({ reject: [refusedId] });
  const done = await exportToHealth(db, 'dev-1', resumed.port, ['exercise']);
  // Nothing accepted is sent again.
  assert.deepEqual(resumed.calls.map((c) => c.length), [200]);
  assert.equal(done.written, 199);
  assert.deepEqual(done.rejected, [{ id: refusedId, reason: 'overlap' }]);
  assert.equal(done.remaining, 0);
  // Back to zero, everything again.
  await resetHealthExport(db);
  const all = fakePort();
  await exportToHealth(db, 'dev-1', all.port, ['exercise']);
  assert.deepEqual(all.calls.map((c) => c.length), [BATCH_LIMIT, 200]);
});

test('only granted types are written, a newly granted type sends the history again, none granted sends nothing', async () => {
  const db = await setup();
  await saveWorkouts(db, 'dev-1', [lifting], START + 2000, 5_000);
  const none = fakePort();
  await exportToHealth(db, 'dev-1', none.port, []);
  assert.equal(none.calls.length, 0);
  const some = fakePort();
  await exportToHealth(db, 'dev-1', some.port, ['exercise', 'distance']);
  assert.deepEqual(some.calls.flat().map((r) => r.kind), ['workout', 'workout-distance']);
  const more = fakePort();
  await exportToHealth(db, 'dev-1', more.port, ['exercise', 'distance', 'active_calories']);
  assert.deepEqual(more.calls.flat().map((r) => r.kind), ['workout', 'workout-kcal', 'workout-distance']);
});
