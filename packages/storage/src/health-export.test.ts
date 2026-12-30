import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { StepSample } from '@fit-tracker/protocols/huawei';

import { migrate } from './database.ts';
import { BATCH_LIMIT, exportToHealth, resetHealthExport, type HealthPort, type HealthRecord, type HealthType } from './health-export.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { saveSleepSession, saveStepSamples, saveWorkouts, upsertDevice } from './repositories.ts';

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

test('a workout becomes a session; its heart rate goes in the hours, one sample per measured minute', async () => {
  const db = await setup();
  await saveWorkouts(db, 'dev-1', [lifting], START + 2000, 5_000);
  // 19 minutes from the first after the start, one of them without heart rate.
  const minutes = Array.from({ length: 19 }, (_, i) => ({
    timestamp: Math.floor(START / 60) * 60 + 60 * (i + 1),
    steps: 0,
    ...(i === 7 ? {} : { heartRate: 65 + (i % 13) }),
    unknown: [],
  }));
  await saveStepSamples(db, 'dev-1', minutes, START + 2000, 4_000);
  const { port, calls } = fakePort();
  const result = await exportToHealth(db, 'dev-1', port, ALL);
  const records = calls.flat();
  assert.deepEqual(records[0], {
    kind: 'workout',
    id: `ft:workout:dev-1:${START * 1000}`,
    version: 1e13 + 5_000,
    start: START * 1000,
    end: (START + 1115) * 1000,
    activity: 'strength_training',
    title: 'Levantamiento de pesas',
  });
  // 13:43 to 14:01 UTC: 16 measured minutes in the first hour, 2 in the next; 0 steps and no calories or distance give
  // no 15-minute slot.
  const hours = records.filter((r) => r.kind === 'hr60');
  assert.deepEqual(
    hours.map((r) => r.kind === 'hr60' && r.samples.length),
    [16, 2],
  );
  assert.ok(hours.every((r) => r.start % 3_600_000 === 0 && r.end - r.start === 3_600_000));
  assert.equal(records.length, 3);
  assert.equal(result.written, 3);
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
  // A minute that only measured heart rate gives no 15-minute slot.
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
  assert.ok(!records.some((r) => r.kind !== 'hr60' && local(r) >= 18));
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

test("iteration 1's workout kcal, distance and heart rate are deleted once by id, each kind when its type is granted", async () => {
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
  assert.deepEqual(
    third.removed.map(([type, ids]) => [type, ids[0]]),
    [['heart_rate', `ft:workout-hr:dev-1:${START * 1000}`]],
  );
  const fourth = fakePort();
  await exportToHealth(db, 'dev-1', fourth.port, ALL);
  assert.deepEqual(fourth.removed, []);
});

test('an hour with heart rate in 40 minutes has 40 samples, each SpO2 is its own measurement, a late minute rewrites its hour', async () => {
  const db = await setup();
  const hour = DAY + 18 * 3600;
  const minutes: StepSample[] = Array.from({ length: 60 }, (_, i) => ({
    timestamp: hour + i * 60,
    ...(i < 40 ? { heartRate: 70 } : {}),
    // 15:51 local: 97 %. The other minutes have no SpO2 and give no record.
    ...(i === 51 ? { spo2: 97 } : {}),
    unknown: [],
  }));
  await saveStepSamples(db, 'dev-1', minutes, hour + 3600, 1_000);
  const first = fakePort();
  await exportToHealth(db, 'dev-1', first.port, ['heart_rate', 'oxygen_saturation']);
  const records = first.calls.flat();
  assert.deepEqual(
    records.map((r) => [r.kind, r.kind === 'hr60' ? r.samples.length : r.kind === 'spo2' && r.percent]),
    [
      ['hr60', 40],
      ['spo2', 97],
    ],
  );
  const spo2 = records.find((r) => r.kind === 'spo2');
  assert.equal(spo2?.start, (hour + 51 * 60) * 1000);
  assert.equal(spo2?.end, spo2?.start);
  await saveStepSamples(db, 'dev-1', [{ timestamp: hour + 45 * 60, heartRate: 80, unknown: [] }], hour + 3600, 2_000);
  const late = fakePort();
  await exportToHealth(db, 'dev-1', late.port, ['heart_rate', 'oxygen_saturation']);
  const rewritten = late.calls.flat();
  assert.deepEqual(
    rewritten.map((r) => [r.id, r.version, r.kind === 'hr60' && r.samples.length]),
    [
      [`ft:hr60:dev-1:${hour * 1000}`, 1e13 + 2_000, 41],
      [`ft:spo2:dev-1:${(hour + 51 * 60) * 1000}`, 1e13 + 1_000, false],
    ],
  );
});

test('a night is one sleep session with its stages inside it, in its own zone; a corrected night replaces it', async () => {
  const db = await setup();
  // 24 stages of 20 minutes from 23:40 Córdoba (02:40 UTC), with HRV and breathing in the summary.
  const begin = 1_766_457_600;
  const stages = ['light', 'deep', 'rem', 'awake', 'nap', 'unknown'] as const;
  const segments = Array.from({ length: 24 }, (_, i) => ({ start: begin + i * 1200, end: begin + (i + 1) * 1200, stage: stages[i % 6]!, code: 1 }));
  const night = { recordStart: begin, recordEnd: begin + 24 * 1200, timezone: 'America/Argentina/Cordoba', summary: { sleepScore: 80, avgHrv: 48, avgBreathRate: 15 }, segments };
  // As the band sends it: the time awake before falling asleep, before the night, and a last stage past its end.
  const awakeBefore = { start: begin - 600, end: begin, stage: 'awake' as const, code: 4 };
  const pastEnd = { ...segments[23]!, end: segments[23]!.end + 360 };
  await saveSleepSession(db, 'dev-1', { ...night, segments: [awakeBefore, ...segments.slice(0, 23), pastEnd] }, 1_000);
  await saveSleepSession(db, 'dev-1', { ...night, recordStart: begin + 86_400, recordEnd: begin + 90_000, segments: [] }, 1_000, 'simulator');
  const { port, calls } = fakePort();
  await exportToHealth(db, 'dev-1', port, ['sleep']);
  assert.equal(calls.length, 1);
  const [record] = calls[0]!;
  assert.deepEqual(Object.keys(record!).sort(), ['end', 'id', 'kind', 'stages', 'start', 'version', 'zone']);
  assert.ok(record?.kind === 'sleep');
  assert.equal(record.id, `ft:sleep:dev-1:${begin * 1000}`);
  assert.equal(record.zone, 'America/Argentina/Cordoba');
  assert.deepEqual(
    record.stages,
    segments.map((g) => ({ start: g.start * 1000, end: g.end * 1000, stage: g.stage })),
  );

  // The band sends the night again with one stage more, the end moved with it.
  const extra = { start: begin + 24 * 1200, end: begin + 25 * 1200, stage: 'light' as const, code: 1 };
  await saveSleepSession(db, 'dev-1', { ...night, recordEnd: extra.end, segments: [...segments, extra] }, 2_000);
  await exportToHealth(db, 'dev-1', port, ['sleep']);
  const corrected = calls[1]![0]!;
  assert.ok(corrected.kind === 'sleep');
  assert.equal(corrected.id, record.id);
  assert.ok(corrected.version > record.version);
  assert.equal(corrected.stages.length, 25);
  assert.equal(corrected.end, extra.end * 1000);
});
