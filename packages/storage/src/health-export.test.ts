import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { StepSample } from '@fit-tracker/protocols/huawei';

import { migrate } from './database.ts';
import { BATCH_LIMIT, exportToHealth, resetHealthExport, type HealthPort, type HealthRecord, type HealthType } from './health-export.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { saveStepSamples, saveWorkouts, upsertDevice } from './repositories.ts';

const ALL: HealthType[] = ['exercise', 'heart_rate', 'distance', 'active_calories', 'steps'];
// 22/12 13:42:12 UTC, in seconds like the band.
const START = 1_766_410_932;

async function setup() {
  const db = openNodeDatabase();
  await migrate(db);
  await upsertDevice(db, { id: 'dev-1', address: 'AA:BB:CC:DD:EE:FF', model: 'Band 10' }, 1);
  return db;
}

/** Remembers every call; `fail` makes the n-th write throw, `reject` refuses the ids it names. */
function fakePort(options: { fail?: number; reject?: string[] } = {}) {
  const calls: HealthRecord[][] = [];
  const removed: [HealthType, string[]][] = [];
  const port: HealthPort = {
    write: async (records) => {
      calls.push(records);
      if (calls.length === options.fail) throw new Error('rate limited');
      return { rejected: records.filter((r) => options.reject?.includes(r.id)).map((r) => ({ id: r.id, reason: 'overlap' })) };
    },
    removeIds: async (type, ids) => {
      removed.push([type, ids]);
    },
  };
  return { port, calls, removed };
}

const lifting = { number: 1, startTime: START, endTime: START + 1115, type: 140, calories: 50, distance: 0 };

test('a workout becomes a session with one heart rate sample per measured minute; its kcal and distance stay in the slots', async () => {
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
    ['workout', 'workout-hr'].map((k) => `ft:${k}:dev-1:${START * 1000}`),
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
  // The minutes have 0 steps and no calories or distance: no slot record.
  assert.equal(calls.length, 1);
  assert.equal(result.written, 2);
});

test('a workout without a type is titled so, and simulated workouts give nothing', async () => {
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
  await saveStepSamples(db, 'dev-1', [{ timestamp: START + 60, steps: 30, calories: 4000, distance: 20, unknown: [] }], START + 2000, 6_000);
  const some = fakePort();
  await exportToHealth(db, 'dev-1', some.port, ['exercise', 'distance']);
  assert.deepEqual(some.calls.flat().map((r) => r.kind), ['workout', 'distance15']);
  // A new type of the slots sends the slots again, not the workouts.
  const more = fakePort();
  await exportToHealth(db, 'dev-1', more.port, ['exercise', 'distance', 'steps']);
  assert.deepEqual(more.calls.flat().map((r) => r.kind), ['steps15', 'distance15']);
});

// 22/12 03:00 UTC (00:00 in Córdoba), in seconds.
const DAY = 1_766_372_400;

test('the day goes in 15-minute slots: sums of the minutes, cal to kcal, nothing where nothing was measured', async () => {
  const db = await setup();
  // From 08:00 local, 557 minutes of 10 steps, 208 of them with 1000 cal and 1 m; nothing measured after 17:17.
  const minutes: StepSample[] = Array.from({ length: 557 }, (_, i) => ({
    timestamp: DAY + 8 * 3600 + i * 60,
    steps: 10,
    ...(i < 208 ? { calories: 1000, distance: 1 } : {}),
    unknown: [],
  }));
  // A minute that only measured heart rate gives no slot.
  minutes.push({ timestamp: DAY + 22 * 3600, heartRate: 60, unknown: [] });
  await saveStepSamples(db, 'dev-1', minutes, DAY + 86_400, 1_000);
  const { port, calls } = fakePort();
  await exportToHealth(db, 'dev-1', port, ALL);
  const records = calls.flat();
  const sum = (kind: string, field: 'count' | 'kcal' | 'meters') =>
    records.filter((r) => r.kind === kind).reduce((n, r) => n + (r as unknown as Record<string, number>)[field]!, 0);
  assert.equal(sum('steps15', 'count'), 5570);
  assert.equal(sum('kcal15', 'kcal'), 208);
  assert.equal(sum('distance15', 'meters'), 208);
  const slots = records.filter((r) => r.kind === 'steps15');
  // 557 minutes from 08:00 fill 37 slots and part of the 38th.
  assert.equal(slots.length, 38);
  assert.ok(slots.every((r) => r.start % (15 * 60_000) === 0 && r.end - r.start === 15 * 60_000));
  assert.equal(slots[0]?.id, `ft:steps15:dev-1:${(DAY + 8 * 3600) * 1000}`);
  const local = (r: HealthRecord) => new Date(r.start - 3 * 3_600_000).getUTCHours();
  assert.ok(!records.some((r) => local(r) >= 18));
});

test('a late minute rewrites only its slot, with a newer version', async () => {
  const db = await setup();
  await saveStepSamples(db, 'dev-1', [{ timestamp: DAY + 600, steps: 5, unknown: [] }], DAY + 3600, 1_000);
  await exportToHealth(db, 'dev-1', fakePort().port, ['steps']);
  await saveStepSamples(db, 'dev-1', [{ timestamp: DAY + 660, steps: 7, unknown: [] }], DAY + 3600, 2_000);
  const { port, calls } = fakePort();
  await exportToHealth(db, 'dev-1', port, ['steps']);
  assert.deepEqual(
    calls.flat().map((r) => [r.id, r.version, r.kind === 'steps15' && r.count]),
    [[`ft:steps15:dev-1:${DAY * 1000}`, 1e13 + 2_000, 12]],
  );
});

test("iteration 1's workout kcal and distance are deleted once by id, each type when it is granted", async () => {
  const db = await setup();
  await saveWorkouts(db, 'dev-1', [lifting, { ...lifting, startTime: START + 7200, endTime: START + 7500 }], START + 8000, 5_000);
  const first = fakePort();
  await exportToHealth(db, 'dev-1', first.port, ['exercise', 'active_calories']);
  assert.deepEqual(first.removed, [
    ['active_calories', [`ft:workout-kcal:dev-1:${START * 1000}`, `ft:workout-kcal:dev-1:${(START + 7200) * 1000}`]],
  ]);
  const second = fakePort();
  await exportToHealth(db, 'dev-1', second.port, ['exercise', 'active_calories', 'distance']);
  assert.deepEqual(
    second.removed.map(([type]) => type),
    ['distance'],
  );
  const third = fakePort();
  await exportToHealth(db, 'dev-1', third.port, ALL);
  assert.deepEqual(third.removed, []);
});
