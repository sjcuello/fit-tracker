import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadConfig } from '../src/config.ts';

const env = {
  NODE_ENV: 'development',
  AUTH_MODE: 'dev',
  AUTH_DEV_SECRET: 'x'.repeat(32),
  DATABASE_URL: 'postgres://u:p@127.0.0.1:5432/db',
};

test('loads a valid configuration, bound to the loopback by default', () => {
  const config = loadConfig(env);
  assert.equal(config.HOST, '127.0.0.1');
  assert.equal(config.PORT, 3000);
});

test('refuses development authentication in production', () => {
  assert.throws(
    () => loadConfig({ ...env, NODE_ENV: 'production' }),
    /AUTH_MODE: development authentication is not allowed/,
  );
});

test('has no implicit environment or auth mode, and does not print values', () => {
  assert.throws(() => loadConfig({ ...env, NODE_ENV: undefined }), /NODE_ENV/);
  assert.throws(
    () => loadConfig({ ...env, AUTH_MODE: undefined }),
    /AUTH_MODE/,
  );
  assert.throws(
    () => loadConfig({ ...env, AUTH_DEV_SECRET: 'short-secret' }),
    (error: Error) =>
      /AUTH_DEV_SECRET/.test(error.message) &&
      !error.message.includes('short-secret'),
  );
});

test('the password mode needs no development secret and may run in production', () => {
  const config = loadConfig({
    ...env,
    NODE_ENV: 'production',
    AUTH_MODE: 'password',
    AUTH_DEV_SECRET: undefined,
  });
  assert.equal(config.AUTH_MODE, 'password');
  assert.deepEqual(config.PUBLIC_ORIGIN, []);
});

test('the development mode needs its secret', () => {
  assert.throws(
    () => loadConfig({ ...env, AUTH_DEV_SECRET: undefined }),
    /AUTH_DEV_SECRET: required by AUTH_MODE=dev/,
  );
});

test('the public origins are a list of HTTPS origins', () => {
  const config = loadConfig({
    ...env,
    PUBLIC_ORIGIN: 'https://fit.example.com, https://d1.cloudfront.net:8443',
  });
  assert.deepEqual(config.PUBLIC_ORIGIN, [
    'https://fit.example.com',
    'https://d1.cloudfront.net:8443',
  ]);
  for (const wrong of [
    'http://fit.example.com',
    'https://fit.example.com/',
    'https://Fit.example.com',
    'fit.invalid',
  ])
    assert.throws(
      () => loadConfig({ ...env, PUBLIC_ORIGIN: wrong }),
      (error: Error) =>
        /PUBLIC_ORIGIN/.test(error.message) && !error.message.includes(wrong),
    );
});
