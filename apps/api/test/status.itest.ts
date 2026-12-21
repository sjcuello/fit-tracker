// Synthetic data only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';

import {
  apiErrorSchema,
  deviceSchema,
  sleepNightDetailSchema,
  sleepNightsSchema,
  syncBatchAckSchema,
  syncStatusSchema,
  type SyncRecord,
} from '@fit-tracker/contracts';

import { startApi } from './support.ts';

const { app, call, alice, bob } = await startApi('status');
const limited = await startApi('status_limit', {
  SYNC_BATCHES_PER_MINUTE: '3',
});
after(() => Promise.all([app.close(), limited.app.close()]));

const START = Date.parse('2026-01-01T10:00:00Z');
const at = (minute: number) => new Date(START + minute * 60_000).toISOString();
const minute = (n: number): SyncRecord => ({
  type: 'minute_metrics',
  source: 'simulator',
  startAt: at(n),
  revision: 1,
  receivedAt: at(60),
  stepsDelta: n,
});
const night: SyncRecord = {
  type: 'sleep_session',
  source: 'simulator',
  startAt: at(-600),
  endAt: at(-100),
  timezone: 'America/Argentina/Cordoba',
  revision: 1,
  receivedAt: at(60),
  segments: [{ startAt: at(-600), endAt: at(-100), stage: 'light', code: 1 }],
};
const batch = (deviceId: string, records: SyncRecord[]) => ({
  schemaVersion: 1,
  batchId: randomUUID(),
  deviceId,
  generatedAt: at(61),
  records,
});
const post = (body: unknown, token = alice, api = { call }) =>
  api.call('/v1/sync/batches', token, body);
const code = ({ status, json }: { status: number; json: unknown }) => [
  status,
  apiErrorSchema.parse(json).code,
];
async function newDevice(api = { call }, token = alice) {
  const id = randomUUID();
  const registered = await api.call('/v1/devices', token, {
    id,
    manufacturer: 'Synthetic',
    model: 'Band',
  });
  assert.equal(registered.status, 200);
  return id;
}
const statusOf = async (token: string, deviceId: string) => {
  const { status, json } = await call('/v1/sync/status', token);
  assert.equal(status, 200);
  const { devices } = syncStatusSchema.parse(json);
  return devices.find(d => d.deviceId === deviceId);
};

test('a device is read only by its owner; another one gets the same 404 as none', async () => {
  const id = await newDevice();
  const own = await call(`/v1/devices/${id}`, alice);
  assert.equal(own.status, 200);
  assert.equal(deviceSchema.parse(own.json).id, id);
  const missing = [404, 'DEVICE_NOT_FOUND'];
  assert.deepEqual(code(await call(`/v1/devices/${id}`, bob)), missing);
  const unknown = `/v1/devices/${randomUUID()}`;
  assert.deepEqual(code(await call(unknown, alice)), missing);
  assert.equal((await call('/v1/devices/not-a-uuid', alice)).status, 400);
  assert.equal((await call(`/v1/devices/${id}`)).status, 401);
});

test('only the owner renames a device; null removes the name', async () => {
  const id = await newDevice();
  const path = `/v1/devices/${id}`;
  const named = await call(path, alice, { nickname: '  Band de Santi ' }, 'PATCH');
  assert.equal(named.status, 200);
  assert.equal(deviceSchema.parse(named.json).nickname, 'Band de Santi');
  assert.equal(deviceSchema.parse((await call(path, alice)).json).nickname, 'Band de Santi');
  assert.deepEqual(code(await call(path, bob, { nickname: 'mía' }, 'PATCH')), [404, 'DEVICE_NOT_FOUND']);
  assert.equal((await call(path, alice, { nickname: '' }, 'PATCH')).status, 400);
  assert.equal((await call(path, alice, { nickname: 'x'.repeat(41) }, 'PATCH')).status, 400);
  assert.equal((await call(path, alice, { manufacturer: 'Otra' }, 'PATCH')).status, 400);
  assert.equal((await call(path, undefined, { nickname: 'x' }, 'PATCH')).status, 401);
  const cleared = await call(path, alice, { nickname: null }, 'PATCH');
  assert.equal(deviceSchema.parse(cleared.json).nickname, undefined);
});

test('unpairing is logical: the time stays until paired again, and data still arrives', async () => {
  const id = await newDevice();
  const path = `/v1/devices/${id}`;
  const patch = async (body: unknown) => deviceSchema.parse((await call(path, alice, body, 'PATCH')).json);
  const first = (await patch({ paired: false })).unpairedAt;
  assert.ok(first);
  assert.equal((await patch({ paired: false })).unpairedAt, first, 'the first time is kept');
  assert.equal((await post(batch(id, [minute(1)]))).status, 200);
  assert.equal((await patch({ paired: true })).unpairedAt, undefined);
  assert.equal((await call(path, alice, {}, 'PATCH')).status, 400);
  assert.deepEqual(code(await call(path, bob, { paired: false }, 'PATCH')), [404, 'DEVICE_NOT_FOUND']);
});

test('a night by id is the one of the list, with its stages, and only for its owner', async () => {
  const deviceId = await newDevice();
  assert.equal((await post(batch(deviceId, [night]))).status, 200);
  const query = `deviceId=${deviceId}&source=simulator&from=${at(-1000)}&to=${at(0)}`;
  const list = await call(`/v1/sleep/sessions?${query}`, alice);
  const [listed] = sleepNightsSchema.parse(list.json).sessions;
  const one = await call(`/v1/sleep/sessions/${listed!.id}`, alice);
  assert.equal(one.status, 200);
  assert.deepEqual(sleepNightDetailSchema.parse(one.json), {
    ...listed,
    deviceId,
    source: 'simulator',
  });
  // Absent values stay absent, not null nor 0.
  assert.ok(!('sleepScore' in (one.json as object)));

  const path = `/v1/sleep/sessions/${listed!.id}`;
  const missing = [404, 'SLEEP_SESSION_NOT_FOUND'];
  assert.deepEqual(code(await call(path, bob)), missing);
  const unknown = `/v1/sleep/sessions/${randomUUID()}`;
  assert.deepEqual(code(await call(unknown, alice)), missing);
  assert.equal((await call(path)).status, 401);
});

test('the sync status says what arrived per own device, and leaves out what did not', async () => {
  const deviceId = await newDevice();
  assert.deepEqual(await statusOf(alice, deviceId), {
    deviceId,
    batches: 0,
    sources: [],
  });

  const sent = await post(batch(deviceId, [minute(1), minute(5)]));
  const last = await post(batch(deviceId, [night]));
  assert.deepEqual(await statusOf(alice, deviceId), {
    deviceId,
    batches: 2,
    lastBatch: syncBatchAckSchema.parse(last.json),
    sources: [
      { source: 'simulator', lastMinuteAt: at(5), lastNightEndAt: at(-100) },
    ],
  });
  assert.notDeepEqual(sent.json, last.json);

  assert.equal(await statusOf(bob, deviceId), undefined);
  assert.equal((await call('/v1/sync/status')).status, 401);
});

test('too many batches in a minute get 429 with Retry-After, for that user only', async () => {
  const deviceId = await newDevice(limited);
  const body = batch(deviceId, [minute(1)]);
  for (let i = 0; i < 3; i++)
    assert.equal((await post(body, limited.alice, limited)).status, 200);
  assert.deepEqual(code(await post(body, limited.alice, limited)), [
    429,
    'TOO_MANY_ATTEMPTS',
  ]);
  // The helper drops the headers.
  const refused = await fetch(`${await limited.app.getUrl()}/v1/sync/batches`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${limited.alice}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  assert.equal(refused.status, 429);
  const retryAfter = Number(refused.headers.get('retry-after'));
  assert.ok(retryAfter >= 1 && retryAfter <= 60);

  const bobs = await newDevice(limited, limited.bob);
  const other = await post(batch(bobs, [minute(1)]), limited.bob, limited);
  assert.equal(other.status, 200);
});
