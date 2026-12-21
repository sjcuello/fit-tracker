import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { test } from 'node:test';

import {
  canonicalJson,
  syncBatchSchema,
  type SyncBatchAck,
} from '@fit-tracker/contracts';

import { migrate } from './database.ts';
import { syncDevice } from './device-sync.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import {
  pendingSync,
  queueBatches,
  requeue,
  retryNow,
  sendBatches,
  type SendBatch,
} from './outbox.ts';
import {
  saveSleepSession,
  saveStepSamples,
  saveWorkouts,
  syncOwner,
  upsertDevice,
} from './repositories.ts';

const DEVICE = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
const sha256 = async (data: Uint8Array) =>
  new Uint8Array(createHash('sha256').update(data).digest());

async function setup() {
  const db = openNodeDatabase();
  await migrate(db);
  await upsertDevice(db, { id: DEVICE, address: 'AA' }, 1);
  const time = { now: 1_766_000_000_000 };
  const deps = {
    sha256,
    randomBytes: (n: number) => new Uint8Array(randomBytes(n)),
    now: () => time.now,
  };
  const steps = (minute: number, value: number) =>
    saveStepSamples(
      db,
      DEVICE,
      [{ timestamp: minute * 60, steps: value, unknown: [] }],
      minute * 60,
      time.now,
    );
  const batches = () =>
    db.all<{ batch_id: string; status: string; error: string | null }>(
      'SELECT batch_id, status, error FROM outbox_batches ORDER BY rowid',
    );
  return { db, deps, time, steps, batches };
}

/** In-memory server with the rules of master §8.3: idempotent by batch id, upsert by revision. */
function fakeServer() {
  const batches = new Map<string, { hash: string; ack: SyncBatchAck }>();
  const rows = new Map<string, { revision: number; record: unknown }>();
  let posts = 0;
  const post: SendBatch = async payload => {
    posts++;
    const batch = syncBatchSchema.parse(JSON.parse(payload));
    const hash = createHash('sha256')
      .update(canonicalJson(batch))
      .digest('hex');
    const seen = batches.get(batch.batchId);
    if (seen)
      return seen.hash === hash
        ? { status: 200, body: seen.ack }
        : { status: 409 };
    const ack = {
      batchId: batch.batchId,
      status: 'committed' as const,
      inserted: 0,
      updated: 0,
      duplicateOrOlder: 0,
      committedAt: batch.generatedAt,
    };
    for (const record of batch.records) {
      const key = `${record.type}|${record.source}|${record.startAt}`;
      const old = rows.get(key);
      if (old && old.revision >= record.revision) {
        ack.duplicateOrOlder++;
        continue;
      }
      if (old) ack.updated++;
      else ack.inserted++;
      rows.set(key, { revision: record.revision, record });
    }
    batches.set(batch.batchId, { hash, ack });
    return { status: 200, body: ack };
  };
  return { post, rows, batches, posts: () => posts };
}

const always =
  (status: number): SendBatch =>
  async () => ({ status });

const recordCount = (payload: string) =>
  (JSON.parse(payload) as { records: unknown[] }).records.length;

test('a lost response is retried with the same batch and creates no duplicates', async () => {
  const { db, deps, time, steps, batches } = await setup();
  const server = fakeServer();
  await steps(1, 10);
  await steps(2, 20);
  await queueBatches(db, DEVICE, deps);

  const sent: string[] = [];
  const losesFirst: SendBatch = async payload => {
    sent.push(payload);
    const result = await server.post(payload);
    if (sent.length === 1) throw new Error('connection reset');
    return result;
  };
  assert.equal((await sendBatches(db, losesFirst, deps)).retryLater, 1);
  assert.equal((await sendBatches(db, losesFirst, deps)).acked, 0); // backoff not elapsed
  assert.equal(sent.length, 1);

  time.now += 60_000;
  assert.equal((await sendBatches(db, losesFirst, deps)).acked, 1);
  assert.equal(sent[0], sent[1]);
  assert.equal(server.rows.size, 2);
  assert.equal(server.batches.size, 1);
  assert.equal((await batches())[0]!.status, 'acked');

  await queueBatches(db, DEVICE, deps); // nothing new: no empty batch
  assert.equal((await batches()).length, 1);
});

test('retryNow skips the backoff and leaves finished batches alone', async () => {
  const { db, deps, steps, batches } = await setup();
  const server = fakeServer();
  await steps(1, 10);
  await queueBatches(db, DEVICE, deps);
  const offline: SendBatch = async () => {
    throw new Error('offline');
  };
  assert.equal((await sendBatches(db, offline, deps)).retryLater, 1);
  assert.equal((await sendBatches(db, server.post, deps)).acked, 0);
  assert.equal(await retryNow(db), 1);
  assert.equal((await sendBatches(db, server.post, deps)).acked, 1);
  assert.equal(await retryNow(db), 0);
  assert.equal((await batches())[0]!.status, 'acked');
});

test('a correction made while its batch is in flight stays pending and is sent next', async () => {
  const { db, deps, steps } = await setup();
  const server = fakeServer();
  await steps(1, 10);
  await queueBatches(db, DEVICE, deps);
  const correctsMeanwhile: SendBatch = async payload => {
    await steps(1, 12);
    return server.post(payload);
  };
  await sendBatches(db, correctsMeanwhile, deps);
  const state =
    'SELECT revision, queued_revision, synced_revision FROM minute_metrics';
  assert.deepEqual(await db.all(state), [
    { revision: 2, queued_revision: 1, synced_revision: 1 },
  ]);

  await queueBatches(db, DEVICE, deps);
  await sendBatches(db, server.post, deps);
  assert.deepEqual(await db.all(state), [
    { revision: 2, queued_revision: 2, synced_revision: 2 },
  ]);
  const [row] = server.rows.values();
  assert.equal((row!.record as { stepsDelta: number }).stepsDelta, 12);
  assert.equal(server.rows.size, 1);
});

test('a night travels with its stages, and corrected stages are sent again', async () => {
  const { db, deps } = await setup();
  const server = fakeServer();
  const save = (stage: 'light' | 'deep') =>
    saveSleepSession(
      db,
      DEVICE,
      {
        recordStart: 1_000,
        recordEnd: 4_600,
        timezone: 'America/Argentina/Cordoba',
        summary: { avgHrv: 48.5 },
        segments: [{ start: 1_000, end: 4_600, stage, code: 1 }],
      },
      1,
    );
  for (const stage of ['light', 'deep'] as const) {
    await save(stage);
    await queueBatches(db, DEVICE, deps);
    await sendBatches(db, server.post, deps);
  }
  const [row] = server.rows.values();
  const record = row!.record as Record<string, unknown>;
  assert.equal(row!.revision, 2);
  assert.equal(record.avgHrvMs, 48.5);
  assert.ok(!('sleepScore' in record));
  assert.equal((record.segments as { stage: string }[])[0]!.stage, 'deep');
  assert.deepEqual(await db.all('SELECT synced_revision FROM sleep_sessions'), [
    { synced_revision: 2 },
  ]);
});

test('splits by record count, and a 413 splits further without losing records', async () => {
  const { db, deps, batches } = await setup();
  const server = fakeServer();
  const samples = Array.from({ length: 1001 }, (_, i) => ({
    timestamp: i * 60,
    steps: i,
    unknown: [],
  }));
  await saveStepSamples(db, DEVICE, samples, 1001 * 60, 1);
  await queueBatches(db, DEVICE, deps);
  assert.equal((await batches()).length, 3);
  const small: SendBatch = async payload =>
    recordCount(payload) > 300 ? { status: 413 } : server.post(payload);
  await sendBatches(db, small, deps);
  assert.equal(server.rows.size, 1001);
  assert.ok((await batches()).every(b => b.status === 'acked'));
});

test('splits by size too', async () => {
  const { db, deps } = await setup();
  for (let night = 0; night < 6; night++) {
    const start = night * 100_000;
    await saveSleepSession(
      db,
      DEVICE,
      {
        recordStart: start,
        recordEnd: start + 90_000,
        timezone: 'UTC',
        summary: {},
        segments: Array.from({ length: 1500 }, (_, i) => ({
          start: start + i * 60,
          end: start + (i + 1) * 60,
          stage: 'light' as const,
          code: 1,
        })),
      },
      1,
    );
  }
  await queueBatches(db, DEVICE, deps);
  const rows = await db.all<{ payload: string }>(
    'SELECT payload FROM outbox_batches',
  );
  assert.ok(rows.length > 1);
  assert.ok(rows.every(r => Buffer.byteLength(r.payload) <= 512 * 1024));
  assert.equal(
    rows.reduce((n, r) => n + recordCount(r.payload), 0),
    6,
  );
});

test('classifies the answers of the server', async () => {
  const notRegistered: SendBatch = async () => ({
    status: 404,
    body: {
      code: 'DEVICE_NOT_FOUND',
      message: '',
      requestId: '4b6abf75-84be-46d3-ac33-62be0f44d99a',
    },
  });
  const cases = [
    [always(400), 'dead_letter', 'http_400'],
    [always(422), 'dead_letter', 'http_422'],
    [always(413), 'dead_letter', 'http_413'], // a single record cannot be split
    [always(401), 'blocked', 'http_401'],
    [always(403), 'blocked', 'http_403'],
    [always(409), 'blocked', 'http_409'],
    [notRegistered, 'blocked', 'device_not_registered'],
    [always(404), 'retryable_error', 'http_404'],
    [always(503), 'retryable_error', 'http_503'],
    [always(200), 'retryable_error', 'invalid_ack'],
  ] as const;
  for (const [send, status, error] of cases) {
    const { db, deps, steps, batches } = await setup();
    await steps(1, 10);
    await queueBatches(db, DEVICE, deps);
    await sendBatches(db, send, deps);
    const [batch] = await batches();
    assert.deepEqual([batch!.status, batch!.error], [status, error]);
    assert.deepEqual(
      await db.all('SELECT synced_revision FROM minute_metrics'),
      [{ synced_revision: null }],
    );
  }
});

test('an expired session stops the cycle and the queue resumes after the login', async () => {
  const { db, deps, steps } = await setup();
  const server = fakeServer();
  await steps(1, 10);
  await queueBatches(db, DEVICE, deps);
  await sendBatches(db, always(401), deps);
  assert.equal((await sendBatches(db, server.post, deps)).acked, 0);
  assert.equal(await requeue(db, 'http_401'), 1);
  assert.equal((await sendBatches(db, server.post, deps)).acked, 1);
});

test('honours Retry-After', async () => {
  const { db, deps, time, steps } = await setup();
  const server = fakeServer();
  await steps(1, 10);
  await queueBatches(db, DEVICE, deps);
  const limited: SendBatch = async () => ({
    status: 429,
    retryAfterMs: 600_000,
  });
  await sendBatches(db, limited, deps);
  time.now += 599_999;
  assert.equal((await sendBatches(db, server.post, deps)).acked, 0);
  time.now += 1;
  assert.equal((await sendBatches(db, server.post, deps)).acked, 1);
});

test('a batch left in flight by a killed app is recovered when its lease expires', async () => {
  const { db, deps, time, steps } = await setup();
  const server = fakeServer();
  await steps(1, 10);
  await queueBatches(db, DEVICE, deps);
  let markStarted = () => {};
  const started = new Promise<void>(resolve => (markStarted = resolve));
  let answer = (_: { status: number }) => {};
  const answered = new Promise<{ status: number }>(
    resolve => (answer = resolve),
  );
  const hanging = sendBatches(
    db,
    async () => {
      markStarted();
      return answered;
    },
    deps,
  );
  await started;
  assert.equal((await sendBatches(db, server.post, deps)).acked, 0); // not sent twice at once
  time.now += 5 * 60_000;
  assert.equal((await sendBatches(db, server.post, deps)).acked, 1);

  answer({ status: 500 }); // the late failure does not undo the ACK
  await hanging;
  assert.deepEqual(await db.all('SELECT status FROM outbox_batches'), [
    { status: 'acked' },
  ]);
  assert.equal(server.posts(), 1);
});

test('a record that breaks the contract is set aside without holding back the rest', async () => {
  const { db, deps, steps, batches } = await setup();
  const server = fakeServer();
  await steps(1, 10);
  await steps(2, 20);
  await db.run(
    "UPDATE minute_metrics SET source = 'unknown_source' WHERE bucket_start = 60000",
  );
  await queueBatches(db, DEVICE, deps);
  assert.equal((await sendBatches(db, server.post, deps)).acked, 1);
  assert.deepEqual(
    (await batches()).map(b => [b.status, b.error]),
    [
      ['acked', null],
      ['dead_letter', 'invalid_record'],
    ],
  );
});

test('the data is only sent by the account whose device the server accepted', async () => {
  const { db, deps, steps, batches } = await setup();
  const server = fakeServer();
  const device = { id: DEVICE, manufacturer: 'x', model: 'y' };
  const paths: string[] = [];
  const syncAs = (userId: string, registration: number | 'offline') =>
    syncDevice(
      db,
      device,
      'huawei_history',
      { id: userId, synthetic: false },
      async (path, body) => {
        paths.push(path);
        if (path === '/v1/sync/batches') return server.post(body);
        assert.deepEqual(JSON.parse(body), device);
        if (registration === 'offline') throw new TypeError('offline');
        return { status: registration };
      },
      deps,
    );
  await steps(1, 10);

  for (const [registration, reason] of [
    ['offline', 'offline'],
    [401, 'session'],
    [409, 'other_account'],
    [500, 'rejected'],
  ] as const) {
    await assert.rejects(syncAs('wrong', registration), { reason });
    // Refused: nothing sent, still queued, and the account did not keep the data.
    assert.equal(server.posts(), 0);
    assert.equal((await batches())[0]?.status, 'pending');
    assert.equal(await syncOwner(db), undefined);
  }

  assert.equal((await syncAs('owner', 200)).acked, 1);
  assert.equal(await syncOwner(db), 'owner');
  await steps(2, 20);
  paths.length = 0;
  // Even a server that would accept it: the other account is stopped before the network.
  await assert.rejects(syncAs('wrong', 200), { reason: 'other_account' });
  assert.deepEqual(paths, []);
  assert.equal((await syncAs('owner', 200)).acked, 1);
  assert.equal(server.rows.size, 2);
});

test('logging in again sends what an expired session left blocked', async () => {
  const { db, deps, steps, batches } = await setup();
  const server = fakeServer();
  await steps(1, 10);
  let expired = true;
  const sync = () =>
    syncDevice(
      db,
      { id: DEVICE, manufacturer: 'x', model: 'y' },
      'huawei_history',
      { id: 'owner', synthetic: false },
      async (path, body) => {
        if (path === '/v1/devices') return { status: 200 };
        return expired ? { status: 401 } : server.post(body);
      },
      deps,
    );
  assert.equal((await sync()).blocked, 1);
  assert.equal((await batches())[0]?.error, 'http_401');
  expired = false;
  assert.equal((await sync()).acked, 1);
});

test('real readings never go to a synthetic account nor mixed with simulated ones', async () => {
  const { db, deps, steps, batches } = await setup();
  const sync = (source: 'huawei_history' | 'simulator', synthetic: boolean) =>
    syncDevice(
      db,
      { id: DEVICE, manufacturer: 'x', model: 'y' },
      source,
      { id: 'user', synthetic },
      () => assert.fail('nothing may reach the network'),
      deps,
    );
  await steps(1, 10);
  await assert.rejects(sync('huawei_history', true), {
    reason: 'synthetic_account',
  });
  // The band database opened as if it were the simulated one, and a simulated row among real ones.
  await assert.rejects(sync('simulator', true), { reason: 'mixed_sources' });
  const sample = { timestamp: 120, steps: 1, unknown: [] };
  await saveStepSamples(db, DEVICE, [sample], 120, 1, 'simulator');
  await assert.rejects(sync('huawei_history', false), {
    reason: 'mixed_sources',
  });
  assert.deepEqual(await batches(), []);
});

test('what could not be sent is counted, nights included, until it is corrected', async () => {
  const { db, deps } = await setup();
  const server = fakeServer();
  const night = (avgHeartRate: number) =>
    saveSleepSession(db, DEVICE, {
      recordStart: 600,
      recordEnd: 1200,
      timezone: 'UTC',
      summary: { avgHeartRate },
      segments: [],
    });
  const minute = (heartRate: number) =>
    saveStepSamples(
      db,
      DEVICE,
      [
        { timestamp: 60, heartRate, unknown: [] },
        { timestamp: 120, steps: 1, unknown: [] },
      ],
      120,
    );
  const sync = async () => {
    await queueBatches(db, DEVICE, deps);
    return sendBatches(db, server.post, deps);
  };
  await minute(255);
  await night(-1);
  const all = { minutes: 2, nights: 1, workouts: 0, rejected: 0 };
  assert.deepEqual(await pendingSync(db, DEVICE), all);

  assert.equal((await sync()).acked, 1);
  const refused = { minutes: 1, nights: 1, workouts: 0, rejected: 2 };
  assert.deepEqual(await pendingSync(db, DEVICE), refused);
  assert.equal((await sync()).acked, 0);
  assert.deepEqual(await pendingSync(db, DEVICE), refused);

  // A later reading brings valid values: they are a new revision.
  await minute(70);
  await night(55);
  assert.deepEqual(await pendingSync(db, DEVICE), { ...refused, rejected: 0 });
  assert.equal((await sync()).acked, 1);
  const none = { minutes: 0, nights: 0, workouts: 0, rejected: 0 };
  assert.deepEqual(await pendingSync(db, DEVICE), none);
});

test('a workout is stored once, sent with its values, and a correction is a new revision', async () => {
  const { db, deps, time } = await setup();
  const server = fakeServer();
  // As the band sent the #4 of 2026-12-21, with an unmeasured heart rate byte at 0.
  const band = { number: 4, startTime: 1_766_000_000, endTime: 1_766_000_840, duration: 797, steps: 441, distance: 280, calories: 41, minHeartRate: 0, maxHeartRate: 108 };
  assert.equal(await saveWorkouts(db, DEVICE, [band], 1_766_001_000, time.now), 1);
  assert.equal(await saveWorkouts(db, DEVICE, [band], 1_766_001_000, time.now), 0);
  assert.deepEqual(await pendingSync(db, DEVICE), { minutes: 0, nights: 0, workouts: 1, rejected: 0 });

  await queueBatches(db, DEVICE, deps);
  assert.equal((await sendBatches(db, server.post, deps)).acked, 1);
  assert.deepEqual(server.rows.get('workout|huawei_history|2025-12-17T19:33:20.000Z'), {
    revision: 1,
    record: {
      type: 'workout',
      source: 'huawei_history',
      startAt: '2025-12-17T19:33:20.000Z',
      endAt: '2025-12-17T19:47:20.000Z',
      revision: 1,
      receivedAt: new Date(time.now).toISOString(),
      durationSeconds: 797,
      steps: 441,
      caloriesRaw: 41,
      distanceRaw: 280,
      maxHeartRateBpm: 108,
    },
  });
  assert.equal((await pendingSync(db, DEVICE)).workouts, 0);

  assert.equal(await saveWorkouts(db, DEVICE, [{ ...band, steps: 450 }], 1_766_001_000, time.now), 1);
  await queueBatches(db, DEVICE, deps);
  await sendBatches(db, server.post, deps);
  const stored = server.rows.get('workout|huawei_history|2025-12-17T19:33:20.000Z')!;
  assert.deepEqual([stored.revision, (stored.record as { steps: number }).steps], [2, 450]);
});
