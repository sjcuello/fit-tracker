import assert from 'node:assert/strict';
import { request } from 'node:http';
import { after, test } from 'node:test';

import {
  apiErrorSchema,
  deviceSchema,
  devSessionSchema,
  meSchema,
} from '@fit-tracker/contracts';
import { SignJWT } from 'jose';
import { DataSource } from 'typeorm';

import { signDevToken } from '../src/auth/identity.ts';
import { openApiDocument } from '../src/bootstrap.ts';
import { withClient } from '../src/db/migrate.ts';
import { AUTH_DEV_SECRET, startApi } from './support.ts';

const DEVICE = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
const band = { id: DEVICE, manufacturer: 'Synthetic', model: 'Band' };

const { app, database, call, alice, bob } = await startApi('api');
after(() => app.close());

test('health needs no token', async () => {
  assert.equal((await call('/health/live')).status, 200);
  assert.equal((await call('/health/ready')).status, 200);
});

test('the development login opens a session of the chosen user only', async () => {
  const login = (body: unknown) => call('/v1/auth/dev/login', undefined, body);
  const { status, json } = await login({ user: 'bob' });
  assert.equal(status, 200);
  const { accessToken } = devSessionSchema.parse(json);
  const me = await call('/v1/me', accessToken);
  assert.equal(meSchema.parse(me.json).displayName, 'Bob (dev)');
  assert.equal((await login({ user: 'eve' })).status, 400);
});

test('the development login refuses a page of another domain', async () => {
  const { port } = new URL(await app.getUrl());
  const status = await new Promise((resolve, reject) => {
    const body = JSON.stringify({ user: 'alice' });
    const headers = {
      host: 'attacker.example',
      'content-type': 'application/json',
      'content-length': body.length,
    };
    request(
      {
        host: '127.0.0.1',
        port,
        path: '/v1/auth/dev/login',
        method: 'POST',
        headers,
      },
      r => resolve(r.resume().statusCode),
    )
      .on('error', reject)
      .end(body);
  });
  assert.equal(status, 401);
});

test('the development login does not exist when the API is open to the network', async () => {
  // Only the configuration says 0.0.0.0: the test still listens on loopback.
  const open = await startApi('open', { HOST: '0.0.0.0' });
  try {
    const { status } = await open.call('/v1/auth/dev/login', open.alice, {
      user: 'alice',
    });
    assert.equal(status, 404);
    const login = { username: 'x', password: 'y', transport: 'token' };
    const real = await open.call('/v1/auth/login', undefined, login);
    assert.equal(real.status, 404);
  } finally {
    await open.app.close();
  }
});

test('the development login exists in a container published on the loopback', async () => {
  const container = await startApi('container', {
    HOST: '0.0.0.0',
    PUBLISHED_ON_LOOPBACK: 'true',
  });
  try {
    const { status } = await container.call('/v1/auth/dev/login', undefined, {
      user: 'alice',
    });
    assert.equal(status, 200);
  } finally {
    await container.app.close();
  }
});

test('rejects every token that is not valid', async () => {
  const sign = (issuer: string, audience: string, secret = AUTH_DEV_SECRET) =>
    new SignJWT()
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(issuer)
      .setAudience(audience)
      .setSubject('alice')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(secret));
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const payload = part({
    iss: 'fit-tracker-dev',
    aud: 'fit-tracker-api',
    sub: 'alice',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 600,
  });
  const tokens = {
    missing: undefined,
    garbage: 'not-a-token',
    unsigned: `${part({ alg: 'none' })}.${payload}.`,
    'other key': await sign(
      'fit-tracker-dev',
      'fit-tracker-api',
      'y'.repeat(32),
    ),
    'other issuer': await sign('someone-else', 'fit-tracker-api'),
    'other audience': await sign('fit-tracker-dev', 'other-api'),
    expired: await signDevToken(
      { AUTH_DEV_SECRET },
      'alice',
      new Date(Date.now() - 60_000),
    ),
    'unknown user': await signDevToken({ AUTH_DEV_SECRET }, 'mallory'),
  };
  for (const [name, token] of Object.entries(tokens))
    assert.equal((await call('/v1/me', token)).status, 401, name);
});

test('me returns the user of the token', async () => {
  assert.equal(
    meSchema.parse((await call('/v1/me', alice)).json).displayName,
    'Alice (dev)',
  );
  assert.equal(
    meSchema.parse((await call('/v1/me', bob)).json).displayName,
    'Bob (dev)',
  );
});

test('registering is idempotent, also in parallel, and keeps the known firmware', async () => {
  const results = await Promise.all([
    call('/v1/devices', alice, { ...band, firmware: '5.0' }),
    call('/v1/devices', alice, { ...band, firmware: '5.0' }),
  ]);
  assert.deepEqual(
    results.map(r => r.status),
    [200, 200],
  );
  const again = await call('/v1/devices', alice, { ...band, model: 'Band 2' });
  const device = deviceSchema.parse(again.json);
  assert.equal(device.model, 'Band 2');
  assert.equal(device.firmware, '5.0');
  const list = deviceSchema
    .array()
    .parse((await call('/v1/devices', alice)).json);
  assert.deepEqual(
    list.map(d => d.id),
    [DEVICE],
  );
});

test('a user cannot see or take the device of another', async () => {
  assert.equal((await call('/v1/devices', alice, band)).status, 200);
  assert.deepEqual((await call('/v1/devices', bob)).json, []);
  assert.equal(
    (await call('/v1/devices', bob, { ...band, model: 'Stolen' })).status,
    409,
  );
  const [mine] = deviceSchema
    .array()
    .parse((await call('/v1/devices', alice)).json);
  assert.notEqual(mine!.model, 'Stolen');
});

test('rejects bodies outside the contract without echoing their values', async () => {
  const cases: unknown[] = [
    {},
    { ...band, id: 'secret-value' },
    { ...band, userId: '00000000-0000-4000-8000-00000000000b' },
    { ...band, firmware: null },
    '{"id": secret-value',
  ];
  for (const body of cases) {
    const { status, json } = await call('/v1/devices', alice, body);
    assert.equal(status, 400);
    assert.ok(!JSON.stringify(json).includes('secret-value'));
  }
  assert.equal((await call('/v1/nothing', alice)).status, 404);
});

test('OpenAPI documents the routes with the shared contract', async () => {
  const { paths } = openApiDocument(app);
  assert.deepEqual(Object.keys(paths).sort(), [
    '/health/live',
    '/health/ready',
    '/v1/auth/dev/login',
    '/v1/auth/login',
    '/v1/auth/logout',
    '/v1/devices',
    '/v1/devices/{id}',
    '/v1/export',
    '/v1/me',
    '/v1/me/data/delete',
    '/v1/me/preferences',
    '/v1/me/profile',
    '/v1/metrics/daily',
    '/v1/metrics/timeseries',
    '/v1/sleep/sessions',
    '/v1/sleep/sessions/{id}',
    '/v1/sync/batches',
    '/v1/sync/batches/{id}',
    '/v1/sync/status',
    '/v1/workouts',
    '/v1/workouts/{id}',
  ]);
  const post = JSON.stringify(paths['/v1/devices']!.post);
  assert.ok(
    post.includes('"manufacturer"') &&
      post.includes('"additionalProperties":false'),
  );
  const daily = JSON.stringify(paths['/v1/metrics/daily']!.get);
  assert.ok(
    daily.includes('"format":"date"') && daily.includes('"averageBpm"'),
  );
});

test('an unexpected database error is a 500 without details', async () => {
  await withClient(database, c =>
    c.query('ALTER TABLE devices RENAME TO devices_gone'),
  );
  try {
    const { status, json } = await call('/v1/devices', alice);
    assert.equal(status, 500);
    assert.equal(apiErrorSchema.parse(json).message, 'Unexpected error');
  } finally {
    await withClient(database, c =>
      c.query('ALTER TABLE devices_gone RENAME TO devices'),
    );
  }
});

// Last: it leaves the application without a database.
test('without a database it is alive but not ready', async () => {
  await app.get(DataSource).destroy();
  assert.equal((await call('/health/live')).status, 200);
  assert.equal((await call('/health/ready')).status, 503);
});
