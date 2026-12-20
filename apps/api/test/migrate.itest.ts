import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, beforeEach, test } from 'node:test';

import { migrate, seed, withClient } from '../src/db/migrate.ts';
import { freshDatabase, MIGRATIONS, SEEDS } from './support.ts';

const directory = await mkdtemp(join(tmpdir(), 'migrations-'));
after(() => rm(directory, { recursive: true }));
const file = (name: string, sql: string) =>
  writeFile(join(directory, name), sql);

let url: string;
beforeEach(async () => {
  url = await freshDatabase('migrate');
  await file('0001_a.sql', 'CREATE TABLE a (id int);');
  await rm(join(directory, '0002_b.sql'), { force: true });
});
const tables = () =>
  withClient(url, async client => {
    const { rows } = await client.query<{ t: string }>(
      "SELECT table_name t FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1",
    );
    return rows.map(r => r.t);
  });

test('applies each file once, also with two runners at the same time', async () => {
  const runs = await Promise.all([
    migrate(url, directory),
    migrate(url, directory),
  ]);
  assert.deepEqual(runs.flat(), ['0001_a.sql']);
  assert.deepEqual(await migrate(url, directory), []);
});

test('a failing file leaves nothing behind and can be fixed', async () => {
  await file('0002_b.sql', 'CREATE TABLE b (id int); SELECT broken;');
  await assert.rejects(migrate(url, directory), /0002_b.sql failed/);
  assert.deepEqual(await tables(), ['a', 'schema_migrations']);
  await file('0002_b.sql', 'CREATE TABLE b (id int);');
  assert.deepEqual(await migrate(url, directory), ['0002_b.sql']);
});

test('refuses history that no longer matches the code', async () => {
  await migrate(url, directory);
  await file('0001_a.sql', 'CREATE TABLE a (id bigint);');
  await assert.rejects(migrate(url, directory), /changed after being applied/);
  await rm(join(directory, '0001_a.sql'));
  await assert.rejects(migrate(url, directory), /missing from the code/);
});

test('the real migrations and seed apply on an empty database', async () => {
  assert.ok((await migrate(url, MIGRATIONS)).length > 0);
  await seed(url, SEEDS);
  await seed(url, SEEDS);
  await withClient(url, async client => {
    const { rows } = await client.query(
      'SELECT auth_subject FROM users ORDER BY 1',
    );
    assert.deepEqual(rows, [
      { auth_subject: 'alice' },
      { auth_subject: 'bob' },
    ]);
  });
  await assert.rejects(
    seed('postgres://u:p@db.example.com/x', SEEDS),
    /only for a local/,
  );
});
