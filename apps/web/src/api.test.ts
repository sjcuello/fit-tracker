import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { ApiFailure, exportData } from './api.ts';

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
