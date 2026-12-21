import assert from 'node:assert/strict';

import { apiErrorSchema } from '@fit-tracker/contracts';

import { signDevToken } from '../src/auth/identity.ts';
import { createApp } from '../src/bootstrap.ts';
import { loadConfig } from '../src/config.ts';
import { migrate, seed, withClient } from '../src/db/migrate.ts';

export const MIGRATIONS = '../../infra/db/migrations';
export const SEEDS = '../../infra/db/seeds';
// The development server of docker-compose.yml, unless another one is given.
const SERVER =
  process.env['TEST_DATABASE_SERVER'] ??
  'postgres://fit_tracker:fit_tracker_dev@127.0.0.1:5432';

/** Recreates an empty database of its own for a test file; never the development one. */
export async function freshDatabase(name: string): Promise<string> {
  const database = `fit_tracker_test_${name}`;
  await withClient(`${SERVER}/postgres`, async client => {
    await client.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${database}`);
  });
  return `${SERVER}/${database}`;
}

export const AUTH_DEV_SECRET = 'integration-tests-only-'.padEnd(32, 'x');

/** The real application on its own migrated database, with a token for each synthetic user. */
export async function startApi(name: string, env: NodeJS.ProcessEnv = {}) {
  const database = await freshDatabase(name);
  await migrate(database, MIGRATIONS);
  await seed(database, SEEDS);
  const app = await createApp(
    loadConfig({
      NODE_ENV: 'test',
      AUTH_MODE: 'dev',
      AUTH_DEV_SECRET,
      DATABASE_URL: database,
      ...env,
    }),
  );
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();

  /** GET without a body, POST with one. Every error must match the contract. */
  async function call(path: string, token?: string, body?: unknown, method = body === undefined ? 'GET' : 'POST') {
    const response = await fetch(base + path, {
      method,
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
  return {
    app,
    database,
    call,
    alice: await signDevToken({ AUTH_DEV_SECRET }, 'alice'),
    bob: await signDevToken({ AUTH_DEV_SECRET }, 'bob'),
  };
}
