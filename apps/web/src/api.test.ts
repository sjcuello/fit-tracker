import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { ApiFailure, exportData, preferences } from './api.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
const answer = (response: Response) => {
  const calls: [string, RequestInit][] = [];
  globalThis.fetch = (async (path: string, init: RequestInit) => {
    calls.push([path, init]);
    return response;
  }) as typeof fetch;
  return calls;
};

test('the export is downloaded as it comes, with the token when there is one', async () => {
  const calls = answer(new Response('{"schemaVersion":1}'));
  const file = await exportData('token-1');
  assert.equal(await file.text(), '{"schemaVersion":1}');
  assert.deepEqual(calls, [
    ['/v1/export', { headers: { authorization: 'Bearer token-1' } }],
  ]);
});

test('an export refused or cut short says why', async () => {
  answer(new Response('{}', { status: 401 }));
  await assert.rejects(
    exportData(undefined),
    (e: unknown) => e instanceof ApiFailure && e.kind === 'unauthenticated',
  );
  globalThis.fetch = () => Promise.reject(new TypeError('network'));
  await assert.rejects(
    exportData(undefined),
    (e: unknown) => e instanceof ApiFailure && e.kind === 'unreachable',
  );
});

test('preferences are read and saved with the token, and a 404 keeps the local copy', async () => {
  const calls = answer(new Response('{"theme":"dark"}'));
  assert.deepEqual(await preferences('token-1'), { theme: 'dark' });
  answer(new Response(null, { status: 204 }));
  assert.deepEqual(await preferences(undefined, { theme: 'light' }), {
    theme: 'light',
  });
  assert.equal(calls[0]![0], '/v1/me/preferences');
  answer(new Response('{}', { status: 404 }));
  assert.equal(await preferences(undefined, { theme: 'light' }), undefined);
  answer(new Response('{}', { status: 500 }));
  await assert.rejects(
    preferences(undefined),
    (e: unknown) => e instanceof ApiFailure && e.status === 500,
  );
});
