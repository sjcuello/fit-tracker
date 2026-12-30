import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canonicalJson,
  dailyQuerySchema,
  dailySummarySchema,
  dataExportSchema,
  preferencesSchema,
  profileSchema,
  kcal,
  workoutDistance,
  workoutDuration,
  workoutName,
  healthActivity,
  profileForm,
  parseProfileForm,
  EMPTY_PROFILE,
  sleepNightsSchema,
  sleepQuerySchema,
  syncBatchSchema,
  syncStatusSchema,
  timeseriesQuerySchema,
  type SyncBatch,
} from './index.ts';

// Synthetic values.
const minute = {
  type: 'minute_metrics',
  source: 'simulator',
  startAt: '2026-01-01T10:00:00Z',
  revision: 1,
  receivedAt: '2026-01-01T10:05:00Z',
  stepsDelta: 0,
  heartRateBpm: 72,
} as const;
const night = {
  type: 'sleep_session',
  source: 'simulator',
  startAt: '2026-01-01T02:00:00Z',
  endAt: '2026-01-01T09:00:00Z',
  timezone: 'America/Argentina/Cordoba',
  revision: 1,
  receivedAt: '2026-01-01T10:05:00Z',
  segments: [
    {
      startAt: '2026-01-01T02:00:00Z',
      endAt: '2026-01-01T09:00:00Z',
      stage: 'light',
      code: 1,
    },
  ],
} as const;
const workout = {
  type: 'workout',
  source: 'simulator',
  startAt: '2026-01-01T18:00:00Z',
  endAt: '2026-01-01T18:14:00Z',
  revision: 1,
  receivedAt: '2026-01-01T19:00:00Z',
  durationSeconds: 797,
  steps: 441,
  minHeartRateBpm: 76,
  maxHeartRateBpm: 108,
} as const;
const batch = (...records: unknown[]) => ({
  schemaVersion: 1,
  batchId: '4b6abf75-84be-46d3-ac33-62be0f44d99a',
  deviceId: '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a',
  generatedAt: '2026-01-01T10:06:00Z',
  records,
});
const valid = (value: unknown) => syncBatchSchema.safeParse(value).success;

test('accepts a valid batch and keeps 0 distinct from absent', () => {
  const parsed: SyncBatch = syncBatchSchema.parse(batch(minute, night));
  const [first] = parsed.records;
  assert.ok(first?.type === 'minute_metrics');
  assert.equal(first.stepsDelta, 0);
  assert.ok(!('spo2Percent' in first));
});

test('rejects what must never be stored', () => {
  assert.ok(!valid(batch()));
  const minutes = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      ...minute,
      startAt: new Date(i * 60_000).toISOString(),
    }));
  assert.ok(valid(batch(...minutes(500))));
  assert.ok(!valid(batch(...minutes(501))));
  assert.ok(!valid(batch(minute, { ...minute, revision: 2 }))); // same identity twice
  assert.ok(!valid({ ...batch(minute), userId: 'someone' }));
  assert.ok(!valid({ ...batch(minute), schemaVersion: 2 }));
  assert.ok(!valid(batch({ ...minute, heartRateBpm: 0 })));
  assert.ok(!valid(batch({ ...minute, spo2Percent: null })));
  assert.ok(!valid(batch({ ...minute, startAt: '2026-01-01T10:00:00' })));
  assert.ok(!valid(batch({ ...minute, revision: 0 })));
  assert.ok(!valid(batch({ ...minute, stepsDelta: 2 ** 31 })));
  assert.ok(!valid(batch({ ...minute, startAt: '0000-01-01T00:00:00Z' })));
  assert.ok(!valid(batch({ ...night, timezone: 'UTC\u0000' })));
  assert.ok(!valid(batch({ ...night, endAt: '2026-01-01T01:00:00Z' })));
});

test('canonicalJson ignores key order and undefined, and rejects NaN', () => {
  assert.equal(
    canonicalJson({ b: [1, { d: 'ñ', c: null }], a: undefined, B: 1.5 }),
    '{"B":1.5,"b":[1,{"c":null,"d":"ñ"}]}',
  );
  assert.equal(
    canonicalJson(batch(minute)),
    canonicalJson(Object.fromEntries(Object.entries(batch(minute)).reverse())),
  );
  assert.throws(() => canonicalJson({ a: NaN }), TypeError);
  assert.throws(() => canonicalJson([undefined]), TypeError);
});

test('timeseries queries have a bounded range and page', () => {
  const query = {
    deviceId: '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a',
    metric: 'steps',
    source: 'simulator',
    from: '2026-01-01T00:00:00Z',
    to: '2026-02-01T00:00:00Z',
  };
  const ok = (extra: object) =>
    timeseriesQuerySchema.safeParse({ ...query, ...extra }).success;
  assert.ok(ok({ limit: '10' }));
  assert.ok(!ok({ to: '2026-02-01T00:00:01Z' }));
  assert.ok(!ok({ to: query.from }));
  assert.ok(!ok({ limit: '1441' }));
  assert.ok(!ok({ metric: 'user_id' }));
});

test('sleep queries are bounded, and a night is the one ingested without a 0 for what is absent', () => {
  const deviceId = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
  const query = {
    deviceId,
    source: 'simulator',
    from: '2026-01-01T00:00:00Z',
    to: '2026-02-01T00:00:00Z',
  };
  const ok = (extra: object) =>
    sleepQuerySchema.safeParse({ ...query, ...extra }).success;
  assert.ok(ok({ limit: '31', cursor: deviceId }));
  assert.ok(!ok({ to: '2026-02-01T00:00:01Z' }));
  assert.ok(!ok({ to: query.from }));
  assert.ok(!ok({ limit: '32' }));
  assert.ok(!ok({ cursor: 'x' }));
  assert.ok(!ok({ userId: deviceId }));

  const { type: _, source, receivedAt: __, ...measured } = night;
  const answer = (extra: object) => ({
    deviceId,
    source,
    sessions: [{ id: deviceId, ...measured, ...extra }],
  });
  const parsed = sleepNightsSchema.parse(answer({}));
  assert.ok(!('sleepScore' in parsed.sessions[0]!));
  const valid = (extra: object) =>
    sleepNightsSchema.safeParse(answer(extra)).success;
  assert.ok(valid({ segments: [], sleepScore: 0 }));
  assert.ok(!valid({ sleepScore: null }));
  assert.ok(!valid({ userId: deviceId }));
});

test('daily queries take local dates of at most a month, and an absent day is not a 0', () => {
  const deviceId = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
  const query = {
    deviceId,
    source: 'simulator',
    from: '2026-01-01',
    to: '2026-02-01',
  };
  const ok = (extra: object) =>
    dailyQuerySchema.safeParse({ ...query, ...extra }).success;
  assert.ok(ok({}));
  assert.ok(!ok({ to: '2026-02-02' }));
  assert.ok(!ok({ to: query.from }));
  assert.ok(!ok({ from: '2026-01-01T00:00:00Z' }));
  assert.ok(!ok({ userId: deviceId }));

  const answer = (day: object) => ({
    deviceId,
    source: 'simulator',
    timezone: 'America/Argentina/Cordoba',
    days: [{ date: '2026-01-01', ...day }],
    total: {},
  });
  const valid = (day: object) =>
    dailySummarySchema.safeParse(answer(day)).success;
  assert.ok(valid({}));
  assert.ok(valid({ steps: { total: 0, minutes: 1 } }));
  const heartRate = { averageBpm: 70, minBpm: 60, maxBpm: 80, minutes: 3 };
  assert.ok(valid({ heartRate: { ...heartRate, hours: 2 } }));
  assert.ok(!valid({ heartRate }));
  assert.ok(!valid({ steps: null }));
  assert.ok(!valid({ sleep: { sessions: 0, longestMinutes: 0 } }));
});

test('a workout is a record of the batch; it may not end before it starts', () => {
  assert.ok(valid(batch(minute, workout)));
  assert.ok(!valid(batch({ ...workout, endAt: '2026-01-01T17:59:00Z' })));
  assert.ok(!valid(batch({ ...workout, maxHeartRateBpm: 0 })));
  assert.ok(!valid(batch({ ...workout, calories: 41 })));
  // The same workout twice in one batch.
  assert.ok(!valid(batch(workout, { ...workout, revision: 2 })));
});

test('the export names every absent value with null and refuses what it does not define', () => {
  const at = '2026-01-01T10:00:00.000Z';
  const id = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
  const exported = {
    schemaVersion: 1,
    exportedAt: at,
    user: { id: id, displayName: 'Alice', timezone: 'UTC' },
    devices: [],
    minuteMetrics: [
      {
        deviceId: id,
        source: 'simulator',
        startAt: at,
        revision: 1,
        stepsDelta: 0,
        caloriesRaw: null,
        distanceRaw: null,
        heartRateBpm: 72,
        restingHeartRateBpm: null,
        spo2Percent: null,
        stressScore: null,
        receivedAt: at,
        ingestedAt: at,
      },
    ],
    sleepSessions: [],
    workouts: [],
  };
  assert.equal(
    dataExportSchema.parse(exported).minuteMetrics[0]!.stepsDelta,
    0,
  );
  const valid = (extra: object) =>
    dataExportSchema.safeParse({
      ...exported,
      minuteMetrics: [{ ...exported.minuteMetrics[0], ...extra }],
    }).success;
  assert.ok(!valid({ caloriesRaw: undefined }));
  assert.ok(!valid({ userId: id }));
  assert.ok(
    !dataExportSchema.safeParse({ ...exported, schemaVersion: 2 }).success,
  );
});

test('preferences accept only the three themes and nothing else', () => {
  for (const theme of ['system', 'light', 'dark'])
    assert.ok(preferencesSchema.safeParse({ theme }).success);
  assert.ok(!preferencesSchema.safeParse({ theme: 'blue' }).success);
  assert.ok(!preferencesSchema.safeParse({}).success);
  assert.ok(
    !preferencesSchema.safeParse({ theme: 'dark', userId: 'x' }).success,
  );
});

test('a profile takes null for what was not given and refuses what is out of range', () => {
  const valid = (change: object) =>
    profileSchema.safeParse({ ...EMPTY_PROFILE, ...change }).success;
  assert.ok(valid({}));
  assert.ok(valid({ heightCm: 178, weightKg: 74.3, birthYear: 1990, sex: 'male' }));
  for (const change of [
    { heightCm: 30 },
    { heightCm: 178.5 },
    { weightKg: 0 },
    { weightKg: 74.25 },
    { birthYear: new Date().getFullYear() + 1 },
    { sex: 'other' },
    { userId: 'x' },
  ])
    assert.ok(!valid(change), JSON.stringify(change));
  assert.ok(!profileSchema.safeParse({ heightCm: 178 }).success);
});

test('a profile form turns empty text into null and reads a decimal comma', () => {
  const form = { heightCm: ' 178 ', weightKg: '74,5', birthYear: '', sex: '' } as const;
  const parsed = { ...EMPTY_PROFILE, heightCm: 178, weightKg: 74.5 };
  assert.deepEqual(parseProfileForm(form), parsed);
  assert.deepEqual(profileForm(parsed), { heightCm: '178', weightKg: '74,5', birthYear: '', sex: '' });
  assert.equal(parseProfileForm({ ...form, heightCm: 'alto' }), undefined);
  assert.equal(parseProfileForm({ ...form, heightCm: '30' }), undefined);
});

test('the small calories of the band become the kilocalories it shows', () => {
  assert.equal(kcal(207_909), 208);
  assert.equal(kcal(0), 0);
});

test('the sync status leaves out what never arrived instead of a null or a 0', () => {
  const deviceId = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
  const status = (device: object) =>
    syncStatusSchema.safeParse({
      devices: [{ deviceId, batches: 0, sources: [], ...device }],
    }).success;
  assert.ok(status({}));
  assert.ok(
    status({ sources: [{ source: 'simulator', lastMinuteAt: '2026-01-01T00:00:00Z' }] }),
  );
  assert.ok(!status({ lastBatch: null }));
  assert.ok(!status({ sources: [{ source: 'simulator', lastMinuteAt: null }] }));
  assert.ok(!status({ batches: -1 }));
  assert.ok(!status({ userId: deviceId }));
});

test('a workout says its confirmed type and its duration with seconds', () => {
  assert.equal(workoutName(140), 'Levantamiento de pesas');
  assert.equal(workoutName(2), 'Caminata al aire libre');
  assert.equal(workoutName(144), 'Tipo desconocido (código 144)');
  assert.equal(workoutName(undefined), 'Tipo sin dato');
  assert.equal(workoutDuration(1113), '18 min 33 s');
  assert.equal(workoutDuration(3910), '1 h 05 min 10 s');
  assert.equal(workoutDistance(110), '0,11\u00a0km');
  assert.equal(workoutDistance(1234), '1,23\u00a0km');
});

test('a workout goes to health stores as a neutral kind, other when it has none', () => {
  assert.equal(healthActivity(2), 'walking');
  assert.equal(healthActivity(140), 'strength_training');
  // Pádel is not tennis: the title says it.
  assert.equal(healthActivity(224), 'other');
  assert.equal(healthActivity(250), 'other');
  assert.equal(healthActivity(undefined), 'other');
});
