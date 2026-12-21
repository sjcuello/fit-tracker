// Synthetic data only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';

import { dataExportSchema, type SyncRecord } from '@fit-tracker/contracts';

import { withClient } from '../src/db/migrate.ts';
import { startApi } from './support.ts';

const { app, database, call, alice, bob } = await startApi('export');
after(() => app.close());

const START = Date.parse('2026-01-01T10:00:00Z');
const at = (minute: number) => new Date(START + minute * 60_000).toISOString();
const sql = (text: string, values: unknown[] = []) =>
  withClient(
    database,
    async c => (await c.query<Record<string, unknown>>(text, values)).rows,
  );

async function deviceWithData(token: string, records: SyncRecord[]) {
  const deviceId = randomUUID();
  await call('/v1/devices', token, {
    id: deviceId,
    manufacturer: 'Synthetic',
    model: 'Band',
  });
  const { status } = await call('/v1/sync/batches', token, {
    schemaVersion: 1,
    batchId: randomUUID(),
    deviceId,
    generatedAt: at(61),
    records,
  });
  assert.equal(status, 200);
  return deviceId;
}

const minute = (n: number, fields: object = {}): SyncRecord => ({
  type: 'minute_metrics',
  source: 'simulator',
  startAt: at(n),
  revision: 1,
  receivedAt: at(60),
  ...fields,
});

async function download(token: string, path = '/v1/export') {
  const response = await fetch((await app.getUrl()) + path, {
    headers: { authorization: `Bearer ${token}` },
  });
  return { response, text: await response.text() };
}

// Alice: measured zeros, absent values, a night with stages and a corrected one without.
const aliceDevice = await deviceWithData(alice, [
  minute(0, { stepsDelta: 0, heartRateBpm: 70 }),
  minute(1, { spo2Percent: 97 }),
  {
    type: 'sleep_session',
    source: 'simulator',
    startAt: at(-600),
    endAt: at(-100),
    timezone: 'America/Argentina/Cordoba',
    revision: 1,
    receivedAt: at(60),
    sleepScore: 0,
    segments: [
      { startAt: at(-600), endAt: at(-300), stage: 'light', code: 1 },
      { startAt: at(-300), endAt: at(-100), stage: 'deep', code: 3 },
    ],
  },
  {
    type: 'sleep_session',
    source: 'simulator',
    startAt: at(-2000),
    endAt: at(-1500),
    timezone: 'UTC',
    revision: 2,
    receivedAt: at(60),
    segments: [],
  },
  {
    type: 'workout',
    source: 'simulator',
    startAt: at(-90),
    endAt: at(-76),
    revision: 1,
    receivedAt: at(60),
    durationSeconds: 797,
    caloriesRaw: 0,
  },
]);
// More minutes than one page of the export, written straight to the table.
await sql(
  `INSERT INTO minute_metrics (device_id, user_id, bucket_start, source, revision, heart_rate_bpm,
     received_at)
   SELECT $1, '00000000-0000-4000-8000-00000000000a', $2::timestamptz + n * interval '1 minute',
     'simulator', 1, 60 + n % 40, $2
   FROM generate_series(10, 6009) n`,
  [aliceDevice, at(0)],
);
const bobDevice = await deviceWithData(bob, [minute(5, { stepsDelta: 12 })]);

test('needs a token', async () => {
  assert.equal((await call('/v1/export')).status, 401);
});

test('the export is what PostgreSQL stores, absent values as null', async () => {
  const { response, text } = await download(alice);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type')!, /^application\/json/);
  assert.match(
    response.headers.get('content-disposition')!,
    /^attachment; filename="fit-tracker-\d{4}-\d{2}-\d{2}\.json"$/,
  );
  const exported = dataExportSchema.parse(JSON.parse(text));

  assert.equal(exported.user.displayName, 'Alice (dev)');
  assert.deepEqual(
    exported.devices.map(d => d.id),
    [aliceDevice],
  );

  const stored = await sql(
    `SELECT bucket_start, steps_delta, heart_rate_bpm, spo2_percent, received_at, ingested_at
     FROM minute_metrics WHERE device_id = $1 ORDER BY bucket_start`,
    [aliceDevice],
  );
  assert.equal(exported.minuteMetrics.length, 6002);
  assert.deepEqual(
    exported.minuteMetrics.map(m => [
      m.startAt,
      m.stepsDelta,
      m.heartRateBpm,
      m.spo2Percent,
      m.receivedAt,
      m.ingestedAt,
    ]),
    stored.map(r => [
      (r['bucket_start'] as Date).toISOString(),
      r['steps_delta'],
      r['heart_rate_bpm'],
      r['spo2_percent'],
      (r['received_at'] as Date).toISOString(),
      (r['ingested_at'] as Date).toISOString(),
    ]),
  );
  // Measured zero stays 0; what was not measured is null.
  assert.deepEqual(exported.minuteMetrics.slice(0, 2), [
    {
      deviceId: aliceDevice,
      source: 'simulator',
      startAt: at(0),
      revision: 1,
      stepsDelta: 0,
      caloriesRaw: null,
      distanceRaw: null,
      heartRateBpm: 70,
      restingHeartRateBpm: null,
      spo2Percent: null,
      stressScore: null,
      receivedAt: at(60),
      ingestedAt: exported.minuteMetrics[0]!.ingestedAt,
    },
    {
      ...exported.minuteMetrics[1]!,
      stepsDelta: null,
      heartRateBpm: null,
      spo2Percent: 97,
    },
  ]);

  // By start: the corrected night began earlier.
  assert.equal(exported.sleepSessions.length, 2);
  const [corrected, night] = exported.sleepSessions;
  assert.equal(night!.sleepScore, 0);
  assert.equal(night!.avgHrvMs, null);
  assert.deepEqual(
    night!.segments.map(s => [s.startAt, s.stage, s.code]),
    [
      [at(-600), 'light', 1],
      [at(-300), 'deep', 3],
    ],
  );
  assert.deepEqual(
    [corrected!.startAt, corrected!.revision, corrected!.segments],
    [at(-2000), 2, []],
  );
  // A workout: measured zero stays 0, the rest is null.
  const [workout] = exported.workouts;
  assert.deepEqual(
    { ...workout, id: undefined, ingestedAt: undefined },
    {
      id: undefined,
      deviceId: aliceDevice,
      source: 'simulator',
      startAt: at(-90),
      endAt: at(-76),
      revision: 1,
      activityCode: null,
      durationSeconds: 797,
      steps: null,
      caloriesRaw: 0,
      distanceRaw: null,
      minHeartRateBpm: null,
      maxHeartRateBpm: null,
      receivedAt: at(60),
      ingestedAt: undefined,
    },
  );
  // Internal and account data stay out.
  for (const hidden of ['content_hash', 'contentHash', 'password', 'auth', 'batch'])
    assert.ok(!text.includes(hidden), hidden);
});

test('a user exports only their own data, whatever the query says', async () => {
  const { text } = await download(bob, `/v1/export?userId=${aliceDevice}`);
  const exported = dataExportSchema.parse(JSON.parse(text));
  assert.equal(exported.user.displayName, 'Bob (dev)');
  assert.deepEqual(
    exported.devices.map(d => d.id),
    [bobDevice],
  );
  assert.deepEqual(
    exported.minuteMetrics.map(m => [m.deviceId, m.stepsDelta]),
    [[bobDevice, 12]],
  );
  assert.deepEqual(exported.sleepSessions, []);
  assert.deepEqual(exported.workouts, []);
  assert.ok(!text.includes(aliceDevice));
  assert.ok(!text.includes('Alice'));
});

test('a download cut short leaves no transaction open', async () => {
  const abort = new AbortController();
  const response = await fetch((await app.getUrl()) + '/v1/export', {
    headers: { authorization: `Bearer ${alice}` },
    signal: abort.signal,
  });
  await response.body!.getReader().read();
  abort.abort();
  const open = () =>
    sql(
      `SELECT count(*)::int AS n FROM pg_stat_activity
       WHERE datname = current_database() AND state LIKE 'idle in transaction%'`,
    );
  for (let i = 0; i < 50 && (await open())[0]!['n'] !== 0; i++)
    await new Promise(resolve => setTimeout(resolve, 100));
  assert.deepEqual(await open(), [{ n: 0 }]);
});
