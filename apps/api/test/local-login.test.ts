import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  requireKnownHost,
  requireSameOrigin,
  viaHttps,
} from '../src/auth/local-login.ts';
import { loadConfig } from '../src/config.ts';
import type { ApiRequest } from '../src/libs/http.ts';

const env = {
  NODE_ENV: 'test',
  AUTH_MODE: 'dev',
  AUTH_DEV_SECRET: 'x'.repeat(32),
  DATABASE_URL: 'postgres://u:p@127.0.0.1:5432/db',
};
const local = loadConfig(env);
const cloud = loadConfig({
  ...env,
  AUTH_MODE: 'password',
  PUBLIC_ORIGIN: 'https://fit.example.com',
});
// Behind CloudFront the API sees the name of its Function URL, not the public one.
const ORIGIN_HOST = 'abc.lambda-url.us-east-1.on.aws';
const request = (headers: Record<string, string>) =>
  ({ headers }) as unknown as ApiRequest;
const passes = (check: () => void) => {
  try {
    check();
    return true;
  } catch {
    return false;
  }
};

test('without new settings, only the same origin and a local name pass', () => {
  const web = request({ host: 'localhost:5173', origin: 'http://localhost:5173' });
  assert.ok(passes(() => requireSameOrigin(web, local)));
  assert.ok(passes(() => requireKnownHost(web, local)));
  assert.ok(!viaHttps(web, local));
  const other = request({ host: 'localhost:5173', origin: 'http://localhost:5174' });
  assert.ok(!passes(() => requireSameOrigin(other, local)));
  assert.ok(!passes(() => requireKnownHost(request({ host: ORIGIN_HOST }), local)));
});

test('the public origin passes whatever the Host, and nothing else does', () => {
  const web = request({ host: ORIGIN_HOST, origin: 'https://fit.example.com' });
  assert.ok(passes(() => requireSameOrigin(web, cloud)));
  assert.ok(passes(() => requireKnownHost(web, cloud)));
  assert.ok(viaHttps(web, cloud));
  for (const origin of ['https://evil.example', 'http://fit.example.com', 'null']) {
    const page = request({ host: ORIGIN_HOST, origin });
    assert.ok(!passes(() => requireSameOrigin(page, cloud)), origin);
    assert.ok(!passes(() => requireKnownHost(page, cloud)), origin);
  }
  // A forwarded name is not trusted.
  const forged = request({
    host: ORIGIN_HOST,
    origin: 'https://evil.example',
    'x-forwarded-host': 'fit.example.com',
  });
  assert.ok(!passes(() => requireSameOrigin(forged, cloud)));
});

test('in password mode a client without Origin, such as the phone, may log in', () => {
  const phone = request({ host: ORIGIN_HOST });
  assert.ok(passes(() => requireKnownHost(phone, cloud)));
  assert.ok(!passes(() => requireSameOrigin(phone, cloud)));
  assert.ok(!passes(() => requireKnownHost(phone, local)));
});
