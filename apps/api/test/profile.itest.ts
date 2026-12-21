// Synthetic users only.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { apiErrorSchema, EMPTY_PROFILE } from '@fit-tracker/contracts';

import { startApi } from './support.ts';

const { app, call, alice, bob } = await startApi('profile');
after(() => app.close());

async function put(token: string | undefined, body: unknown) {
  const response = await fetch(`${await app.getUrl()}/v1/me/profile`, {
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
const profile = async (token: string) =>
  (await call('/v1/me/profile', token)).json;

const saved = { ...EMPTY_PROFILE, heightCm: 178, weightKg: 74.5 };

test('a user starts with nothing given, not with zeros', async () => {
  assert.deepEqual(await call('/v1/me/profile', alice), {
    status: 200,
    json: EMPTY_PROFILE,
  });
});

test('a change is returned and read back, only for its owner', async () => {
  assert.deepEqual(await put(alice, saved), { status: 200, json: saved });
  assert.deepEqual(await profile(alice), saved);
  assert.deepEqual(await profile(bob), EMPTY_PROFILE);
  const full = { heightCm: 165, weightKg: 60.2, birthYear: 1992, sex: 'female' };
  assert.equal((await put(alice, full)).status, 200);
  assert.deepEqual(await profile(alice), full);
  assert.equal((await put(alice, saved)).status, 200);
  assert.deepEqual(await profile(alice), saved);
});

test('an invalid body is rejected and changes nothing', async () => {
  for (const body of [
    { ...saved, heightCm: 30 },
    { ...saved, weightKg: 74.25 },
    { heightCm: 178 },
    { ...saved, userId: 'x' },
  ])
    assert.equal((await put(alice, body)).status, 400, JSON.stringify(body));
  assert.deepEqual(await profile(alice), saved);
});

test('without a token there is no access', async () => {
  assert.equal((await call('/v1/me/profile')).status, 401);
  assert.equal((await put(undefined, saved)).status, 401);
  assert.deepEqual(await profile(bob), EMPTY_PROFILE);
});
