// Synthetic users only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';

import {
  DELETION_PHRASE,
  EMPTY_PROFILE,
  dataExportSchema,
  type SyncRecord,
} from '@fit-tracker/contracts';

import { withClient } from '../src/db/migrate.ts';
import { startApi } from './support.ts';

const { app, database, call, alice, bob } = await startApi('deletion');
after(() => app.close());

const at = (minute: number) =>
  new Date(Date.parse('2026-01-01T10:00:00Z') + minute * 60_000).toISOString();
const records: SyncRecord[] = [
  {
    type: 'minute_metrics',
    source: 'simulator',
    startAt: at(0),
    revision: 1,
    receivedAt: at(60),
    stepsDelta: 10,
  },
  {
    type: 'sleep_session',
    source: 'simulator',
    startAt: at(-600),
    endAt: at(-100),
    timezone: 'America/Argentina/Cordoba',
    revision: 1,
    receivedAt: at(60),
    segments: [{ startAt: at(-600), endAt: at(-100), stage: 'light', code: 1 }],
  },
  {
    type: 'workout',
    source: 'simulator',
    startAt: at(-90),
    endAt: at(-76),
    revision: 1,
    receivedAt: at(60),
    steps: 441,
  },
];

/** A band with one minute and one night, and a profile. */
async function fill(token: string) {
  const deviceId = randomUUID();
  await call('/v1/devices', token, {
    id: deviceId,
    manufacturer: 'Synthetic',
    model: 'Band',
  });
  const batch = {
    schemaVersion: 1,
    batchId: randomUUID(),
    deviceId,
    generatedAt: at(61),
    records,
  };
  assert.equal((await call('/v1/sync/batches', token, batch)).status, 200);
  const response = await fetch(`${await app.getUrl()}/v1/me/profile`, {
    method: 'PUT',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ ...EMPTY_PROFILE, heightCm: 170 }),
  });
  assert.equal(response.status, 200);
  return { deviceId, batch };
}

const exported = async (token: string) =>
  dataExportSchema.parse((await call('/v1/export', token)).json);
const segments = () =>
  withClient(database, async c =>
    (await c.query<{ n: number }>('SELECT count(*)::int AS n FROM sleep_segments')).rows[0]!.n,
  );

test('deletes only the data of the actor, keeps its account and bands, and the phone can send again', async () => {
  const mine = await fill(alice);
  await fill(bob);
  assert.equal(await segments(), 2);

  assert.deepEqual(
    await call('/v1/me/data/delete', alice, { confirm: DELETION_PHRASE }),
    {
      status: 200,
      json: { minuteMetrics: 1, sleepSessions: 1, workouts: 1, syncBatches: 1, profiles: 1 },
    },
  );
  const after = await exported(alice);
  assert.deepEqual(
    [after.minuteMetrics, after.sleepSessions, after.workouts, after.devices.map(d => d.id)],
    [[], [], [], [mine.deviceId]],
  );
  assert.deepEqual((await call('/v1/me/profile', alice)).json, EMPTY_PROFILE);
  assert.equal(await segments(), 1);

  const theirs = await exported(bob);
  assert.deepEqual([theirs.minuteMetrics.length, theirs.sleepSessions.length, theirs.workouts.length], [1, 1, 1]);
  assert.equal(((await call('/v1/me/profile', bob)).json as { heightCm: number }).heightCm, 170);

  // The same band keeps working: a new batch is ingested like any other.
  const again = { ...mine.batch, batchId: randomUUID() };
  assert.equal((await call('/v1/sync/batches', alice, again)).status, 200);
  assert.equal((await exported(alice)).minuteMetrics.length, 1);
});

test('without the exact phrase nothing is deleted, and without a token there is no access', async () => {
  await fill(alice);
  const before = (await exported(alice)).minuteMetrics.length;
  for (const body of [{}, { confirm: 'borrar' }, { confirm: DELETION_PHRASE, userId: 'x' }])
    assert.equal((await call('/v1/me/data/delete', alice, body)).status, 400);
  assert.equal(
    (await call('/v1/me/data/delete', undefined, { confirm: DELETION_PHRASE })).status,
    401,
  );
  assert.equal((await exported(alice)).minuteMetrics.length, before);
});
