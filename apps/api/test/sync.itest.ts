// Synthetic data only.
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { after, beforeEach, test } from 'node:test';

import {
  apiErrorSchema,
  dailySummarySchema,
  MAX_BATCH_BYTES,
  sleepNightsSchema,
  syncBatchAckSchema,
  timeseriesSchema,
  type MinuteMetricsRecord,
  type SleepSessionRecord,
  type SyncRecord,
} from '@fit-tracker/contracts';
import {
  migrate as migrateLocal,
  queueBatches,
  requeue,
  saveSleepSession,
  saveStepSamples,
  sendBatches,
  upsertDevice,
  type SendBatch,
} from '@fit-tracker/storage';
import { saveSimulation, simulate } from '@fit-tracker/simulator';
import { openNodeDatabase } from '@fit-tracker/storage/node';

import { withClient } from '../src/db/migrate.ts';
import { startApi } from './support.ts';

const { app, database, call, alice, bob } = await startApi('sync');
after(() => app.close());

const START = Date.parse('2026-01-01T10:00:00Z');
const at = (minute: number) => new Date(START + minute * 60_000).toISOString();
const minute = (
  n: number,
  fields: Partial<MinuteMetricsRecord> = {},
): SyncRecord => ({
  type: 'minute_metrics',
  source: 'simulator',
  startAt: at(n),
  revision: 1,
  receivedAt: at(60),
  stepsDelta: n,
  ...fields,
});
const night = (fields: Partial<SleepSessionRecord> = {}): SyncRecord => ({
  type: 'sleep_session',
  source: 'simulator',
  startAt: at(-600),
  endAt: at(-100),
  timezone: 'America/Argentina/Cordoba',
  revision: 1,
  receivedAt: at(60),
  avgHrvMs: 48.5,
  segments: [
    { startAt: at(-600), endAt: at(-300), stage: 'light', code: 1 },
    { startAt: at(-300), endAt: at(-100), stage: 'deep', code: 3 },
  ],
  ...fields,
});

let deviceId: string;
const register = (id: string, token = alice) =>
  call('/v1/devices', token, { id, manufacturer: 'Synthetic', model: 'Band' });
beforeEach(async () => {
  deviceId = randomUUID();
  await register(deviceId);
});

const batch = (records: SyncRecord[], batchId: string = randomUUID()) => ({
  schemaVersion: 1,
  batchId,
  deviceId,
  generatedAt: at(61),
  records,
});
const post = (body: unknown, token = alice) =>
  call('/v1/sync/batches', token, body);
const counts = ({ json }: { json: unknown }) => {
  const ack = syncBatchAckSchema.parse(json);
  return [ack.inserted, ack.updated, ack.duplicateOrOlder];
};
const code = ({ status, json }: { status: number; json: unknown }) => [
  status,
  apiErrorSchema.parse(json).code,
];
const rows = (sql: string) =>
  withClient(
    database,
    async c => (await c.query<Record<string, unknown>>(sql, [deviceId])).rows,
  );
const steps = () =>
  rows(
    'SELECT steps_delta s, revision r FROM minute_metrics WHERE device_id = $1 ORDER BY bucket_start',
  );

test('replays the same ACK for a repeated batch, whatever the key order', async () => {
  const body = batch([minute(1), minute(2), night()]);
  const first = await post(body);
  assert.deepEqual(counts(first), [3, 0, 0]);
  const again = await post(Object.fromEntries(Object.entries(body).reverse()));
  assert.deepEqual(again, first);
  assert.deepEqual(
    await call(`/v1/sync/batches/${body.batchId}`, alice),
    first,
  );
  assert.equal((await steps()).length, 2);
});

test('identical and overlapping batches in parallel neither duplicate nor deadlock', async () => {
  const body = batch([minute(1), minute(2)]);
  const same = await Promise.all(Array.from({ length: 5 }, () => post(body)));
  for (const result of same) assert.deepEqual(result, same[0]);

  const many = Array.from({ length: 200 }, (_, i) => minute(i + 10));
  const overlapping = await Promise.all([
    post(batch(many)),
    post(batch([...many].reverse())),
    post(batch(many)),
  ]);
  assert.deepEqual(
    overlapping.map(r => r.status),
    [200, 200, 200],
  );
  assert.equal(
    overlapping.reduce((n, r) => n + counts(r)[0]!, 0),
    200,
  );
  assert.equal((await steps()).length, 202);
});

test('the same batch id with other content is a conflict and changes nothing', async () => {
  const body = batch([minute(1)]);
  await post(body);
  assert.deepEqual(
    code(await post({ ...body, records: [minute(1, { stepsDelta: 99 })] })),
    [409, 'BATCH_CONFLICT'],
  );
  assert.deepEqual(await steps(), [{ s: 1, r: 1 }]);
});

test('a newer revision replaces, an older or equal one does not', async () => {
  await post(batch([minute(1), night()]));
  const corrected = [
    minute(1, { revision: 3, heartRateBpm: 70, stepsDelta: undefined }),
    night({
      revision: 2,
      endAt: at(-90),
      segments: [{ startAt: at(-600), endAt: at(-90), stage: 'rem', code: 2 }],
    }),
  ];
  assert.deepEqual(counts(await post(batch(corrected))), [0, 2, 0]);
  assert.deepEqual(counts(await post(batch(corrected))), [0, 0, 2]);
  assert.deepEqual(
    counts(await post(batch([minute(1, { revision: 2 }), night()]))),
    [0, 0, 2],
  );
  assert.deepEqual(await steps(), [{ s: null, r: 3 }]); // absent, not 0
  assert.deepEqual(
    await rows(
      `SELECT s.revision, s.avg_hrv_ms, s.sleep_score, array_agg(g.stage) stages
       FROM sleep_sessions s JOIN sleep_segments g ON g.session_id = s.id WHERE s.device_id = $1 GROUP BY s.id`,
    ),
    [{ revision: 2, avg_hrv_ms: 48.5, sleep_score: null, stages: ['rem'] }],
  );
});

test('a conflicting revision rolls back the whole batch', async () => {
  await post(batch([minute(1), night()]));
  const conflicts = [
    [minute(5), night({ avgHrvMs: 10 })],
    [minute(5), minute(1, { stepsDelta: 99 })],
  ];
  for (const records of conflicts) {
    const body = batch(records);
    assert.deepEqual(code(await post(body)), [409, 'REVISION_CONFLICT']);
    assert.deepEqual(
      code(await call(`/v1/sync/batches/${body.batchId}`, alice)),
      [404, 'BATCH_NOT_FOUND'],
    );
  }
  assert.deepEqual(await steps(), [{ s: 1, r: 1 }]);
});

test('a user cannot write to, or read from, the device and batches of another', async () => {
  const body = batch([minute(1)]);
  assert.deepEqual(code(await post(body, bob)), [404, 'DEVICE_NOT_FOUND']);
  await post(body);
  assert.equal(
    (await call(`/v1/sync/batches/${body.batchId}`, bob)).status,
    404,
  );
  const query = `/v1/metrics/timeseries?deviceId=${deviceId}&metric=steps&source=simulator&from=${at(0)}&to=${at(60)}`;
  assert.deepEqual(code(await call(query, bob)), [404, 'DEVICE_NOT_FOUND']);
  assert.equal((await post(body, '')).status, 401);

  // The same batch id used by another user is another batch.
  const other = randomUUID();
  await register(other, bob);
  assert.deepEqual(
    counts(await post({ ...body, deviceId: other }, bob)),
    [1, 0, 0],
  );
});

test('accepts a batch up to the size limit and answers 413 above it', async () => {
  const pad = (bytes: number) => {
    const json = JSON.stringify(batch([minute(1)]));
    return json + ' '.repeat(bytes - json.length);
  };
  assert.equal((await post(pad(MAX_BATCH_BYTES))).status, 200);
  assert.equal((await post(pad(MAX_BATCH_BYTES + 1))).status, 413);
});

test('timeseries returns only measured minutes of one source, in pages', async () => {
  await post(
    batch([
      minute(1, { stepsDelta: 0 }),
      minute(2, { stepsDelta: undefined, heartRateBpm: 60 }),
      minute(3),
      minute(4, { caloriesRaw: 1500, stressScore: 42 }),
      minute(60),
    ]),
  );
  // The same minute from the band: Alice cannot send it, so it is written directly.
  await withClient(database, c =>
    c.query(
      `INSERT INTO minute_metrics (device_id, user_id, bucket_start, source, revision, received_at, steps_delta)
       SELECT device_id, user_id, bucket_start, 'huawei_history', revision, received_at, 500
       FROM minute_metrics WHERE device_id = $1 AND bucket_start = $2`,
      [deviceId, at(3)],
    ),
  );
  const get = async (metric: string, from: string, extra = '') =>
    timeseriesSchema.parse(
      (
        await call(
          `/v1/metrics/timeseries?deviceId=${deviceId}&metric=${metric}&source=simulator&from=${from}&to=${at(60)}${extra}`,
          alice,
        )
      ).json,
    );
  const first = await get('steps', at(0), '&limit=2');
  assert.deepEqual(first.points, [
    { startAt: at(1), value: 0 },
    { startAt: at(3), value: 3 },
  ]);
  const second = await get('steps', first.nextFrom!);
  assert.deepEqual(second.points, [{ startAt: at(4), value: 4 }]);
  assert.equal(second.nextFrom, undefined);
  const heart = await get('heartRate', at(0));
  assert.equal(heart.unit, 'bpm');
  assert.deepEqual(heart.points, [{ startAt: at(2), value: 60 }]);
  // As the band sends them: small calories, without converting.
  const calories = await get('calories', at(0));
  assert.equal(calories.unit, 'cal');
  assert.deepEqual(calories.points, [{ startAt: at(4), value: 1500 }]);
  // The band's stress score, only where it was measured.
  const stress = await get('stress', at(0));
  assert.equal(stress.unit, 'score');
  assert.deepEqual(stress.points, [{ startAt: at(4), value: 42 }]);
  const year0 = `deviceId=${deviceId}&metric=steps&source=simulator&from=0000-01-01T00:00:00Z&to=0000-01-02T00:00:00Z`;
  for (const query of ['metric=steps', year0])
    assert.equal(
      (await call(`/v1/metrics/timeseries?${query}`, alice)).status,
      400,
    );
});

test('the real outbox reaches PostgreSQL once, through a lost response and a correction', async () => {
  const local = openNodeDatabase();
  await migrateLocal(local);
  const id = randomUUID();
  await upsertDevice(local, { id, address: 'synthetic' });
  let now = START;
  const deps = {
    sha256: async (data: Uint8Array) =>
      new Uint8Array(createHash('sha256').update(data).digest()),
    randomBytes: (n: number) => new Uint8Array(randomBytes(n)),
    now: () => now,
  };
  const save = (value: number) =>
    saveStepSamples(
      local,
      id,
      Array.from({ length: 700 }, (_, i) => ({
        timestamp: START / 1000 + i * 60,
        steps: i === 0 ? value : i,
        unknown: [],
      })),
      START / 1000,
      now,
      'simulator',
    );
  await save(10);
  await saveSleepSession(
    local,
    id,
    {
      recordStart: START / 1000,
      recordEnd: START / 1000 + 3600,
      timezone: 'America/Argentina/Cordoba',
      summary: { avgHrv: 48.5 },
      segments: [
        {
          start: START / 1000,
          end: START / 1000 + 3600,
          stage: 'deep',
          code: 3,
        },
      ],
    },
    now,
    'simulator',
  );

  const send: SendBatch = async payload => {
    const { status, json } = await post(payload);
    return { status, body: json };
  };
  await queueBatches(local, id, deps);
  assert.equal((await sendBatches(local, send, deps)).blocked, 2); // not registered yet
  await register(id);
  assert.equal(await requeue(local, 'device_not_registered'), 2);

  let lost = false;
  const losesFirst: SendBatch = async payload => {
    const result = await send(payload);
    if (lost) return result;
    lost = true;
    throw new Error('connection reset');
  };
  assert.equal((await sendBatches(local, losesFirst, deps)).retryLater, 1);
  now += 60_000;
  assert.equal((await sendBatches(local, losesFirst, deps)).acked, 2);

  await save(12);
  await queueBatches(local, id, deps);
  assert.equal((await sendBatches(local, send, deps)).acked, 1);

  deviceId = id;
  const stored = await steps();
  assert.equal(stored.length, 700);
  assert.deepEqual(stored[0], { s: 12, r: 2 });
  assert.deepEqual(
    await rows(
      'SELECT count(*)::int batches, sum(inserted)::int inserted, sum(updated)::int updated FROM sync_batches WHERE device_id = $1',
    ),
    [{ batches: 3, inserted: 701, updated: 1 }],
  );
  assert.deepEqual(
    await local.all(
      `SELECT count(*) n FROM minute_metrics WHERE synced_revision IS NOT revision
       UNION ALL SELECT count(*) FROM sleep_sessions WHERE synced_revision IS NOT revision`,
    ),
    [{ n: 0 }, { n: 0 }],
  );
  local.close();
});

test('two simulated days reach the API complete, and again without duplicates', async () => {
  const until = START / 1000;
  const data = simulate({ seed: 7, until, days: 2 });
  const deps = {
    sha256: async (bytes: Uint8Array) =>
      new Uint8Array(createHash('sha256').update(bytes).digest()),
    randomBytes: (n: number) => new Uint8Array(randomBytes(n)),
  };
  // The second upload is another phone with an empty database: new batch ids, same data.
  for (let upload = 0; upload < 2; upload++) {
    const local = openNodeDatabase();
    await migrateLocal(local);
    await upsertDevice(local, { id: deviceId, address: 'simulator' });
    await saveSimulation(local, deviceId, data, until);
    await queueBatches(local, deviceId, deps);
    const summary = await sendBatches(
      local,
      async payload => {
        const { status, json } = await post(payload);
        return { status, body: json };
      },
      deps,
    );
    assert.deepEqual(
      [summary.blocked, summary.deadLetter, summary.retryLater],
      [0, 0, 0],
    );
    local.close();
  }
  const heartRate = timeseriesSchema.parse(
    (
      await call(
        `/v1/metrics/timeseries?deviceId=${deviceId}&metric=heartRate&source=simulator&from=${at(-1440)}&to=${at(0)}`,
        alice,
      )
    ).json,
  );
  const from = until - 86_400;
  assert.deepEqual(
    heartRate.points,
    data.samples
      .filter(s => s.timestamp >= from)
      .map(s => ({
        startAt: new Date(s.timestamp * 1000).toISOString(),
        value: s.heartRate,
      })),
  );
  assert.ok(data.nights.length > 0);
  assert.deepEqual(
    await rows(
      `SELECT (SELECT count(*)::int FROM minute_metrics WHERE device_id = $1) minutes,
              (SELECT count(*)::int FROM sleep_sessions WHERE device_id = $1) nights`,
    ),
    [{ minutes: data.samples.length, nights: data.nights.length }],
  );
});

const sleep = (params: Record<string, string> = {}, token = alice) => {
  const query = new URLSearchParams({
    deviceId,
    source: 'simulator',
    from: at(-1000),
    to: at(0),
    ...params,
  });
  return call(`/v1/sleep/sessions?${query.toString()}`, token);
};
const nights = async (params: Record<string, string> = {}) => {
  const { status, json } = await sleep(params);
  assert.equal(status, 200);
  return sleepNightsSchema.parse(json);
};

test('sleep returns the night with its stages, and leaves out what was not measured', async () => {
  assert.deepEqual((await nights()).sessions, []);
  await post(batch([night({ sleepScore: 0 })]));
  const { sessions, nextCursor } = await nights();
  assert.equal(nextCursor, undefined);
  const { id, ...content } = sessions[0]!;
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(
    [sessions.length, content],
    [
      1,
      {
        startAt: at(-600),
        endAt: at(-100),
        timezone: 'America/Argentina/Cordoba',
        revision: 1,
        sleepScore: 0,
        avgHrvMs: 48.5,
        segments: [
          { startAt: at(-600), endAt: at(-300), stage: 'light', code: 1 },
          { startAt: at(-300), endAt: at(-100), stage: 'deep', code: 3 },
        ],
      },
    ],
  );
});

test('sleep belongs to the range the night ends in, not the one it starts in', async () => {
  await post(batch([night()]));
  const count = async (from: number, to: number) =>
    (await nights({ from: at(from), to: at(to) })).sessions.length;
  assert.equal(await count(-100, 0), 1); // from is inclusive
  assert.equal(await count(-700, -100), 0); // to is exclusive
  assert.equal(await count(-700, -99), 1);
  assert.equal(await count(-99, 0), 0);
});

test('sleep shows only the last revision, also when the stages are gone', async () => {
  await post(batch([night()]));
  const before = (await nights()).sessions[0]!;
  await post(
    batch([night({ revision: 2, endAt: at(-90), segments: [], avgHrvMs: 50 })]),
  );
  const { sessions } = await nights();
  assert.deepEqual(sessions, [
    { ...before, revision: 2, endAt: at(-90), avgHrvMs: 50, segments: [] },
  ]);
});

test('sleep pages neither repeat nor skip nights that end at the same instant', async () => {
  await post(
    batch([
      night(),
      night({ startAt: at(-500) }),
      night({ startAt: at(-400) }),
      night({ startAt: at(-50), endAt: at(-20), segments: [] }),
    ]),
  );
  const all = (await nights()).sessions;
  assert.equal(all.length, 4);
  assert.equal(all[3]!.startAt, at(-50));
  const paged = [];
  let cursor: string | undefined;
  do {
    const page = await nights({ limit: '1', ...(cursor ? { cursor } : {}) });
    assert.equal(page.sessions.length, 1);
    paged.push(...page.sessions);
    cursor = page.nextCursor;
  } while (cursor);
  assert.deepEqual(paged, all);
});

test('sleep keeps users and sources apart, and rejects an invalid query', async () => {
  await post(batch([night()]));
  const { sessions } = await nights();
  assert.deepEqual(code(await sleep({}, bob)), [404, 'DEVICE_NOT_FOUND']);
  assert.deepEqual(code(await sleep({ deviceId: randomUUID() })), [
    404,
    'DEVICE_NOT_FOUND',
  ]);
  assert.equal((await sleep({}, '')).status, 401);
  assert.deepEqual((await nights({ source: 'huawei_history' })).sessions, []);
  // The night of another user as a cursor does not open anything.
  const other = randomUUID();
  await register(other, bob);
  assert.deepEqual(
    (await sleep({ deviceId: other, cursor: sessions[0]!.id }, bob)).json,
    { deviceId: other, source: 'simulator', sessions: [] },
  );
  const invalid: Record<string, string>[] = [
    { from: at(0) },
    { to: at(60 * 24 * 32) },
    { limit: '32' },
    { cursor: 'x' },
    { source: 'all' },
  ];
  for (const wrong of invalid)
    assert.deepEqual(code(await sleep(wrong)), [400, 'VALIDATION_FAILED']);
});

// Alice lives in America/Argentina/Cordoba (UTC-3): START is 07:00 of 2026-01-01 there, and minute
// 1020 is the local midnight that opens 2026-01-02.
const MIDNIGHT = 1020;
const daily = (params: Record<string, string> = {}, token = alice) => {
  const query = new URLSearchParams({
    deviceId,
    source: 'simulator',
    from: '2026-01-01',
    to: '2026-01-04',
    ...params,
  });
  return call(`/v1/metrics/daily?${query.toString()}`, token);
};
const summary = async (params: Record<string, string> = {}) => {
  const { status, json } = await daily(params);
  assert.equal(status, 200);
  return dailySummarySchema.parse(json);
};

test('daily cuts days at the local midnight, weighs every minute and leaves empty days empty', async () => {
  const late = { receivedAt: at(2000) };
  await post(
    batch([
      minute(0, { stepsDelta: 0, heartRateBpm: 60, caloriesRaw: 1500 }),
      minute(MIDNIGHT - 1, { stepsDelta: 100, caloriesRaw: 2500 }),
      minute(MIDNIGHT, { stepsDelta: 5, heartRateBpm: 100, ...late }),
      ...[1, 2].map(n =>
        minute(MIDNIGHT + n, {
          stepsDelta: undefined,
          heartRateBpm: 100,
          ...late,
        }),
      ),
      // Ends on the 1st, unscored.
      night(),
      // Starts on the 1st and ends on the 2nd: it belongs to the 2nd.
      night({
        startAt: at(MIDNIGHT - 120),
        endAt: at(MIDNIGHT + 360),
        sleepScore: 80,
        segments: [],
        ...late,
      }),
      // A nap of the 2nd: counted, never added to the night.
      night({
        startAt: at(MIDNIGHT + 600),
        endAt: at(MIDNIGHT + 630),
        segments: [],
        sleepScore: 99,
        ...late,
      }),
    ]),
  );
  const { days, total, timezone } = await summary();
  assert.equal(timezone, 'America/Argentina/Cordoba');
  assert.deepEqual(days, [
    {
      date: '2026-01-01',
      steps: { total: 100, minutes: 2 },
      calories: { cal: 4000, minutes: 2 },
      heartRate: {
        averageBpm: 60,
        minBpm: 60,
        maxBpm: 60,
        minutes: 1,
        hours: 1,
      },
      sleep: { sessions: 1, longestMinutes: 500 },
    },
    {
      date: '2026-01-02',
      // Steps without calories: no calories, not 0.
      steps: { total: 5, minutes: 1 },
      // Three minutes of the same local hour: one hour with heart rate.
      heartRate: {
        averageBpm: 100,
        minBpm: 100,
        maxBpm: 100,
        minutes: 3,
        hours: 1,
      },
      sleep: { sessions: 2, longestMinutes: 480, sleepScore: 80 },
    },
    { date: '2026-01-03' },
  ]);
  // 90 from the four minutes, not 80 from the two days.
  assert.deepEqual(total, {
    steps: { total: 105, minutes: 3, days: 2 },
    calories: { cal: 4000, minutes: 2, days: 1 },
    heartRate: {
      averageBpm: 90,
      minBpm: 60,
      maxBpm: 100,
      minutes: 4,
      hours: 2,
      days: 2,
    },
    sleep: {
      days: 2,
      averageLongestMinutes: 490,
      sleepScore: { average: 80, days: 1 },
    },
  });
  // A range that starts at the local midnight leaves the 1st out, also its late minute.
  const second = await summary({ from: '2026-01-02', to: '2026-01-03' });
  assert.deepEqual(second.days.map(d => d.date), ['2026-01-02']);
  assert.deepEqual(second.total.steps, { total: 5, minutes: 1, days: 1 });
});

test('daily of a range without data says so, and keeps users and sources apart', async () => {
  const empty = await summary({ from: '2026-01-05', to: '2026-02-05' });
  assert.equal(empty.days.length, 31);
  assert.ok(empty.days.every(d => Object.keys(d).length === 1));
  assert.deepEqual(empty.total, {});

  await post(batch([minute(1), night()]));
  assert.equal((await summary()).total.steps?.total, 1);
  assert.deepEqual(code(await daily({}, bob)), [404, 'DEVICE_NOT_FOUND']);
  assert.deepEqual(code(await daily({ deviceId: randomUUID() })), [
    404,
    'DEVICE_NOT_FOUND',
  ]);
  assert.equal((await daily({}, '')).status, 401);
  assert.deepEqual((await summary({ source: 'huawei_history' })).total, {});
  const invalid: Record<string, string>[] = [
    { from: '2026-01-04' },
    { to: '2026-02-02' },
    { from: '2026-01-01T00:00:00Z' },
    { source: 'all' },
    { userId: randomUUID() },
  ];
  for (const wrong of invalid)
    assert.deepEqual(code(await daily(wrong)), [400, 'VALIDATION_FAILED']);
});
