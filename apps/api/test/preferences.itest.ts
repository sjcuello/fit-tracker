// Synthetic users only.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { apiErrorSchema } from '@fit-tracker/contracts';

import { startApi } from './support.ts';

const { app, call, alice, bob } = await startApi('preferences');
after(() => app.close());

async function put(token: string | undefined, body: unknown) {
  const response = await fetch(`${await app.getUrl()}/v1/me/preferences`, {
    method: 'PUT',
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const json: unknown = await response.json();
  if (!response.ok) apiErrorSchema.parse(json);
  return { status: response.status, json };
}
const theme = async (token: string) =>
  (await call('/v1/me/preferences', token)).json;

test('a user starts with the system theme', async () => {
  assert.deepEqual(await call('/v1/me/preferences', alice), {
    status: 200,
    json: { theme: 'system' },
  });
});

test('a change is returned and read back, only for its owner', async () => {
  assert.deepEqual(await put(alice, { theme: 'dark' }), {
    status: 200,
    json: { theme: 'dark' },
  });
  assert.deepEqual(await theme(alice), { theme: 'dark' });
  assert.deepEqual(await theme(bob), { theme: 'system' });
});

test('an invalid body is rejected and changes nothing', async () => {
  await put(alice, { theme: 'light' });
  for (const body of [{ theme: 'blue' }, {}, { theme: 'dark', userId: 'x' }])
    assert.equal((await put(alice, body)).status, 400);
  assert.deepEqual(await theme(alice), { theme: 'light' });
});

test('without a token there is no access', async () => {
  assert.equal((await call('/v1/me/preferences')).status, 401);
  assert.equal((await put(undefined, { theme: 'dark' })).status, 401);
  assert.deepEqual(await theme(bob), { theme: 'system' });
});
