import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { apiErrorSchema, deviceSchema, meSchema } from '@fit-tracker/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { SignJWT } from 'jose';
import { DataSource } from 'typeorm';

import { signDevToken } from '../src/auth/identity.ts';
import { createApp, openApiDocument } from '../src/bootstrap.ts';
import { loadConfig } from '../src/config.ts';
import { migrate, seed, withClient } from '../src/db/migrate.ts';
import { freshDatabase, MIGRATIONS, SEEDS } from './support.ts';

const DEVICE = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
const AUTH_DEV_SECRET = 'integration-tests-only-'.padEnd(32, 'x');
const band = { id: DEVICE, manufacturer: 'Synthetic', model: 'Band' };

let app: NestExpressApplication;
let database: string;
let base: string;
let alice: string;
let bob: string;

before(async () => {
  database = await freshDatabase('api');
  await migrate(database, MIGRATIONS);
  await seed(database, SEEDS);
  app = await createApp(
    loadConfig({
      NODE_ENV: 'test',
      AUTH_MODE: 'dev',
      AUTH_DEV_SECRET,
      DATABASE_URL: database,
    }),
  );
  await app.listen(0, '127.0.0.1');
  base = await app.getUrl();
  alice = await signDevToken({ AUTH_DEV_SECRET }, 'alice');
  bob = await signDevToken({ AUTH_DEV_SECRET }, 'bob');
});
after(() => app?.close());

async function call(path: string, token?: string, body?: unknown) {
  const response = await fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      'content-type': 'application/json',
    },
    ...(body === undefined
      ? {}
      : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  const json: unknown = await response.json();
  if (!response.ok) {
    const error = apiErrorSchema.parse(json);
    assert.equal(error.requestId, response.headers.get('x-request-id'));
  }
  return { status: response.status, json };
}

test('health needs no token', async () => {
  assert.equal((await call('/health/live')).status, 200);
  assert.equal((await call('/health/ready')).status, 200);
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
    '/v1/devices',
    '/v1/me',
  ]);
  const post = JSON.stringify(paths['/v1/devices']!.post);
  assert.ok(
    post.includes('"manufacturer"') &&
      post.includes('"additionalProperties":false'),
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
