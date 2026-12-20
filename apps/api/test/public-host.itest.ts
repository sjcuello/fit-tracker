import assert from 'node:assert/strict';
import { request } from 'node:http';
import { after, before, test } from 'node:test';

import { createAccount } from '../src/auth/accounts.ts';
import { startApi } from './support.ts';

// The name `tailscale serve` gives this API (ADR 0011); the proxy adds X-Forwarded-For.
const PUBLIC = 'fit-mac.example.ts.net';
const RELAYED = { host: PUBLIC, 'x-forwarded-for': '100.64.0.2' };
const PASSWORD = 'correct horse battery';
let api: Awaited<ReturnType<typeof startApi>>;
let port: number;

/** fetch cannot choose the Host header: node:http can. */
const post = (path: string, body: unknown, headers: Record<string, string>) =>
  new Promise<{ status: number; cookie: string }>((resolve, reject) => {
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
        r.resume();
        resolve({
          status: r.statusCode!,
          cookie: String(r.headers['set-cookie'] ?? ''),
        });
      },
    )
      .on('error', reject)
      .end(text);
  });
const login = (transport: string, headers: Record<string, string>) =>
  post(
    '/v1/auth/login',
    { username: 'hana', password: PASSWORD, transport },
    headers,
  );

before(async () => {
  api = await startApi('public_host', { PUBLIC_HOST: PUBLIC });
  port = Number(new URL(await api.app.getUrl()).port);
  await createAccount(
    api.database,
    { username: 'hana', displayName: 'Hana', timezone: 'UTC' },
    PASSWORD,
  );
});
after(() => api.app.close());

test('the password login answers by the public name, with a Secure cookie', async () => {
  assert.equal((await login('token', RELAYED)).status, 200);
  const web = await login('cookie', { ...RELAYED, origin: `https://${PUBLIC}` });
  assert.equal(web.status, 200);
  assert.match(web.cookie, /; Secure$/);
  const local = await login('cookie', {
    host: `127.0.0.1:${port}`,
    origin: `http://127.0.0.1:${port}`,
  });
  assert.equal(local.status, 200);
  assert.doesNotMatch(local.cookie, /Secure/);
});

test('the password login refuses any other name', async () => {
  assert.equal((await login('token', { host: 'attacker.example' })).status, 401);
});

test('the login without password refuses the public name and anything relayed', async () => {
  const dev = (headers: Record<string, string>) =>
    post('/v1/auth/dev/login', { user: 'alice' }, headers);
  assert.equal((await dev(RELAYED)).status, 401);
  for (const [name, value] of [
    ['x-forwarded-for', '100.64.0.2'],
    ['forwarded', 'for=100.64.0.2'],
    ['tailscale-user-login', 'someone@example.com'],
  ] as const)
    assert.equal((await dev({ host: '127.0.0.1', [name]: value })).status, 401);
  assert.equal((await dev({ host: '127.0.0.1' })).status, 200);
});
