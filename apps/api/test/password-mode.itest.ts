import assert from 'node:assert/strict';
import { request } from 'node:http';
import { after, before, test } from 'node:test';

import { createAccount } from '../src/auth/accounts.ts';
import { startApi } from './support.ts';

// Behind CloudFront: the Host is the one of the Function URL, the Origin the public one.
const PUBLIC = 'https://fit.example.com';
const ORIGIN_HOST = 'abc.lambda-url.us-east-1.on.aws';
const PASSWORD = 'correct horse battery';
let api: Awaited<ReturnType<typeof startApi>>;
let port: number;

/** fetch cannot choose the Host header: node:http can. */
const post = (path: string, body: unknown, headers: Record<string, string>) =>
  new Promise<{ status: number; cookie: string; body: string }>(
    (resolve, reject) => {
      const text = JSON.stringify(body);
      request(
        {
          host: '127.0.0.1',
          port,
          path,
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'content-length': text.length,
            ...headers,
          },
        },
        r => {
          let answer = '';
          r.on('data', (chunk: Buffer) => (answer += chunk.toString()));
          r.on('end', () =>
            resolve({
              status: r.statusCode!,
              cookie: String(r.headers['set-cookie'] ?? ''),
              body: answer,
            }),
          );
        },
      )
        .on('error', reject)
        .end(text);
    },
  );
const login = (transport: string, headers: Record<string, string>) =>
  post(
    '/v1/auth/login',
    { username: 'ines', password: PASSWORD, transport },
    headers,
  );

before(async () => {
  api = await startApi('password_mode', {
    AUTH_MODE: 'password',
    AUTH_DEV_SECRET: undefined,
    HOST: '0.0.0.0',
    PUBLIC_ORIGIN: PUBLIC,
  });
  port = Number(new URL(await api.app.getUrl()).port);
  await createAccount(
    api.database,
    { username: 'ines', displayName: 'Ines', timezone: 'UTC' },
    PASSWORD,
  );
});
after(() => api.app.close());

test('the login without password does not exist, from anywhere', async () => {
  for (const host of ['127.0.0.1', ORIGIN_HOST])
    assert.equal(
      (await post('/v1/auth/dev/login', { user: 'alice' }, { host })).status,
      404,
    );
});

test('a signed development token opens nothing', async () => {
  assert.equal((await api.call('/v1/me', api.alice)).status, 401);
});

test('the phone logs in behind the proxy and uses its session', async () => {
  const phone = await login('token', { host: ORIGIN_HOST });
  assert.equal(phone.status, 200);
  const { accessToken } = JSON.parse(phone.body) as { accessToken: string };
  assert.equal((await api.call('/v1/me', accessToken)).status, 200);
});

test('the web logs in from the public origin with a Secure cookie, and can write', async () => {
  const web = await login('cookie', { host: ORIGIN_HOST, origin: PUBLIC });
  assert.equal(web.status, 200);
  assert.match(web.cookie, /SameSite=Strict/);
  assert.match(web.cookie, /; Secure$/);
  const session = web.cookie.split(';')[0]!;
  const out = await post('/v1/auth/logout', {}, {
    host: ORIGIN_HOST,
    origin: 'https://evil.example',
    cookie: session,
  });
  assert.equal(out.status, 401);
  const logout = await post('/v1/auth/logout', {}, {
    host: ORIGIN_HOST,
    origin: PUBLIC,
    cookie: session,
  });
  assert.equal(logout.status, 204);
});

test('another origin cannot log in, even naming the public one in a forwarded header', async () => {
  for (const transport of ['cookie', 'token'])
    assert.equal(
      (
        await login(transport, {
          host: ORIGIN_HOST,
          origin: 'https://evil.example',
          'x-forwarded-host': 'fit.example.com',
        })
      ).status,
      401,
    );
});
