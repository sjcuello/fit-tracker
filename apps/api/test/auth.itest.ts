import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';

import {
  apiErrorSchema,
  loginResultSchema,
  meSchema,
} from '@fit-tracker/contracts';

import { changePassword, createAccount } from '../src/auth/accounts.ts';
import { DEV_ISSUER, signDevToken } from '../src/auth/identity.ts';
import { withClient } from '../src/db/migrate.ts';
import { AUTH_DEV_SECRET, startApi } from './support.ts';

const PASSWORD = 'correct horse battery';
let api: Awaited<ReturnType<typeof startApi>>;
let base: string;

const sql = <T extends object>(text: string, values: unknown[] = []) =>
  withClient(
    api.database,
    async client => (await client.query<T>(text, values)).rows,
  );
const post = (
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
const login = (
  username: string,
  password = PASSWORD,
  transport = 'token',
  headers: Record<string, string> = {},
) => post('/v1/auth/login', { username, password, transport }, headers);
const errorCode = async (response: Response) =>
  apiErrorSchema.parse(await response.json()).code;
const meStatus = async (token: string) =>
  (await api.call('/v1/me', token)).status;

async function tokenOf(username: string, password = PASSWORD) {
  const response = await login(username, password);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('set-cookie'), null);
  return loginResultSchema.parse(await response.json()).accessToken!;
}
const account = (username: string) =>
  createAccount(
    api.database,
    { username, displayName: username.toUpperCase(), timezone: 'UTC' },
    PASSWORD,
  );

before(async () => {
  api = await startApi('auth');
  base = (await api.app.getUrl()).replace('[::1]', '127.0.0.1');
  for (const name of ['carla', 'dario', 'elena', 'fabio', 'gina'])
    await account(name);
});
after(() => api.app.close());

test('opens a session of its own account and stores neither secret', async () => {
  const token = await tokenOf(' Carla ');
  const me = await api.call('/v1/me', token);
  assert.equal(meSchema.parse(me.json).displayName, 'CARLA');
  const stored = JSON.stringify([
    await sql('SELECT * FROM credentials'),
    await sql(`SELECT encode(token_hash, 'escape') AS t, * FROM sessions`),
  ]);
  assert.ok(!stored.includes(PASSWORD));
  assert.ok(!stored.includes(token) && !stored.includes(token.slice(4)));
});

test('answers the same for an unknown user, a wrong password and a synthetic account', async () => {
  const answers = [];
  for (const [user, password] of [
    ['nobody', PASSWORD],
    ['carla', 'wrong password'],
    ['carla', 'short'],
    ['alice', PASSWORD],
  ] as const) {
    const response = await login(user, password);
    const { code, message } = apiErrorSchema.parse(await response.json());
    answers.push({ status: response.status, code, message });
  }
  for (const answer of answers)
    assert.deepEqual(answer, {
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Wrong username or password',
    });
});

for (const username of ['dario', 'ghost'])
  test(`limits the attempts of ${username}, also when they arrive at once`, async () => {
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => login(username, 'wrong password')),
    );
    const statuses = responses.map(r => r.status).sort();
    assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429, 429, 429]);
    const blocked = await login(username);
    assert.equal(blocked.status, 429);
    const wait = Number(blocked.headers.get('retry-after'));
    assert.ok(wait > 0 && wait <= 900);
    assert.equal(await errorCode(blocked), 'TOO_MANY_ATTEMPTS');
  });

test('the limit ends with its window', async () => {
  await sql(
    `UPDATE login_attempts SET window_start = now() - interval '16 minutes' WHERE username = 'dario'`,
  );
  await tokenOf('dario');
  assert.deepEqual(
    await sql(`SELECT * FROM login_attempts WHERE username = 'dario'`),
    [],
  );
});

test('a session expires without use and is renewed with it', async () => {
  const token = await tokenOf('carla');
  const expireIn = (interval: string) =>
    sql(
      `UPDATE sessions SET expires_at = now() + $1::interval
       WHERE token_hash = sha256($2::bytea)`,
      [interval, token],
    );
  await expireIn('1 day');
  assert.equal(await meStatus(token), 200);
  const [session] = await sql<{ days: number }>(
    `SELECT extract(day FROM expires_at - now())::int AS days FROM sessions
     WHERE token_hash = sha256($1::bytea)`,
    [token],
  );
  assert.equal(session?.days, 29);
  await expireIn('-1 second');
  assert.equal(await meStatus(token), 401);
});

test('logout closes that session on the server and no other', async () => {
  const [phone, other] = [await tokenOf('carla'), await tokenOf('carla')];
  const response = await post(
    '/v1/auth/logout',
    {},
    { authorization: `Bearer ${phone}` },
  );
  assert.equal(response.status, 204);
  assert.equal(await meStatus(phone), 401);
  assert.equal(await meStatus(other), 200);
});

test('the browser gets a cookie that its scripts and other pages cannot use', async () => {
  const origin = { origin: base };
  const refused: Record<string, string>[] = [
    {},
    { origin: 'http://127.0.0.1:1' },
    { origin: 'null' },
    { origin: 'https://evil.example' },
  ];
  for (const headers of refused)
    assert.equal(
      (await login('elena', PASSWORD, 'cookie', headers)).status,
      401,
    );
  const response = await login('elena', PASSWORD, 'cookie', origin);
  assert.deepEqual(await response.json(), {});
  const header = response.headers.get('set-cookie')!;
  assert.match(header, /; HttpOnly; SameSite=Strict; Path=\/v1; Max-Age=\d+$/);
  const cookie = `theme=dark; ${header.split(';')[0]!}`;

  const me = await fetch(`${base}/v1/me`, { headers: { cookie } });
  assert.equal(meSchema.parse(await me.json()).displayName, 'ELENA');

  const device = {
    id: 'f2a3c1d0-0000-4000-8000-000000000001',
    manufacturer: 'x',
    model: 'y',
  };
  const foreign: Record<string, string>[] = [
    { cookie },
    { cookie, origin: 'http://127.0.0.1:1' },
  ];
  for (const headers of foreign)
    for (const path of ['/v1/devices', '/v1/auth/logout'])
      assert.equal((await post(path, device, headers)).status, 401);
  // An invalid explicit token does not fall back to the cookie.
  const bad = await fetch(`${base}/v1/me`, {
    headers: { cookie, authorization: 'Bearer nope' },
  });
  assert.equal(bad.status, 401);

  const logout = await post('/v1/auth/logout', {}, { cookie, ...origin });
  assert.equal(logout.status, 204);
  assert.match(
    logout.headers.get('set-cookie')!,
    /^fit_session=; .*Max-Age=0$/,
  );
  const gone = await fetch(`${base}/v1/me`, { headers: { cookie } });
  assert.equal(gone.status, 401);
});

test('changing the password closes every session and the old one stops working', async () => {
  const token = await tokenOf('fabio');
  await changePassword(api.database, 'fabio', 'another long password');
  assert.equal(await meStatus(token), 401);
  assert.equal((await login('fabio')).status, 401);
  await tokenOf('fabio', 'another long password');
});

test('a login does not survive a password change that overtakes it', async () => {
  let answered = false;
  const [response] = await Promise.all([
    login('gina').finally(() => (answered = true)),
    // Commits while the login is deriving the key, or while it waits for this row.
    withClient(api.database, async client => {
      await client.query('BEGIN');
      await client.query(
        `UPDATE credentials SET password_hash = password_hash || 'x' WHERE user_id =
           (SELECT id FROM users WHERE auth_subject = 'gina')`,
      );
      // Without the lock the login answers on its own: the test has to fail, not to wait forever.
      while (!answered) {
        const { rows } = await client.query(
          `SELECT 1 FROM pg_stat_activity
           WHERE datname = current_database() AND wait_event_type = 'Lock'`,
        );
        if (rows.length > 0) break;
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      await client.query('COMMIT');
    }),
  ]);
  assert.equal(response.status, 401);
});

test('the access without password cannot open an account that has one', async () => {
  const forged = await signDevToken({ AUTH_DEV_SECRET }, 'carla');
  assert.equal(await meStatus(forged), 401);
  assert.equal(
    (await post('/v1/auth/dev/login', { user: 'carla' })).status,
    400,
  );
  const rows = await sql(
    `SELECT 1 FROM credentials c JOIN users u ON u.id = c.user_id WHERE u.auth_issuer = $1`,
    [DEV_ISSUER],
  );
  assert.deepEqual(rows, []);
});

test('an account cannot see nor take the device of another', async () => {
  const [carla, elena] = [await tokenOf('carla'), await tokenOf('elena')];
  const device = {
    id: 'f2a3c1d0-0000-4000-8000-000000000002',
    manufacturer: 'x',
    model: 'y',
  };
  assert.ok((await api.call('/v1/devices', carla, device)).status < 300);
  assert.equal((await api.call('/v1/devices', elena, device)).status, 409);
  assert.deepEqual((await api.call('/v1/devices', elena)).json, []);
});

test('real readings only enter an account with a password', async () => {
  const send = async (token: string, source: string) => {
    const deviceId = randomUUID();
    const device = { id: deviceId, manufacturer: 'x', model: 'y' };
    await api.call('/v1/devices', token, device);
    const startAt = '2026-01-01T10:00:00Z';
    const records = [
      { type: 'minute_metrics', source, startAt, revision: 1 },
    ].map(r => ({ ...r, receivedAt: startAt, stepsDelta: 1 }));
    const batch = { schemaVersion: 1, batchId: randomUUID(), deviceId };
    const { status } = await api.call('/v1/sync/batches', token, {
      ...batch,
      generatedAt: startAt,
      records,
    });
    const stored = await sql(
      'SELECT source FROM minute_metrics WHERE device_id = $1',
      [deviceId],
    );
    return { status, stored };
  };
  assert.deepEqual(await send(api.alice, 'huawei_history'), {
    status: 403,
    stored: [],
  });
  assert.equal((await send(api.alice, 'simulator')).status, 200);
  assert.deepEqual(await send(await tokenOf('carla'), 'huawei_history'), {
    status: 200,
    stored: [{ source: 'huawei_history' }],
  });
});

test('refuses a repeated account, a short password and an unknown user', async () => {
  await assert.rejects(account('carla'), /already exists/);
  await assert.rejects(changePassword(api.database, 'carla', 'short'));
  await assert.rejects(
    changePassword(api.database, 'nobody', PASSWORD),
    /no account/,
  );
});

test('a database failure is not mistaken for an expired session', async () => {
  const token = await tokenOf('carla');
  await sql('ALTER TABLE sessions RENAME TO sessions_gone');
  try {
    assert.equal(await meStatus(token), 500);
  } finally {
    await sql('ALTER TABLE sessions_gone RENAME TO sessions');
  }
});
