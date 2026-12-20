// The only thing that changes the schema (ADR 0007). Each file runs once, in its own transaction,
// and an advisory lock keeps two runners from overlapping.

import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Client } from 'pg';

const LOCK_ID = 7_406_112;

export async function withClient<T>(
  url: string,
  task: (client: Client) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await task(client);
  } finally {
    await client.end();
  }
}

/** Applies the pending files and returns their names. */
export function migrate(url: string, directory: string): Promise<string[]> {
  return withClient(url, async client => {
    // Released when the connection closes, even if the process dies.
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
    const { rows } = await client.query<{ name: string; checksum: string }>(
      'SELECT name, checksum FROM schema_migrations ORDER BY name',
    );
    const applied = new Map(rows.map(r => [r.name, r.checksum]));
    const last = rows.at(-1)?.name ?? '';
    const files = (await readdir(directory))
      .filter(f => f.endsWith('.sql'))
      .sort();
    for (const name of applied.keys())
      if (!files.includes(name))
        throw new Error(`Applied migration ${name} is missing from the code`);

    const pending: string[] = [];
    for (const name of files) {
      const sql = await readFile(join(directory, name), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      if (applied.has(name)) {
        if (applied.get(name) !== checksum)
          throw new Error(`Migration ${name} changed after being applied`);
        continue;
      }
      if (name < last)
        throw new Error(
          `Migration ${name} sorts before ${last}, already applied`,
        );
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)',
          [name, checksum],
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw new Error(`Migration ${name} failed`, { cause: error });
      }
      pending.push(name);
    }
    return pending;
  });
}

/** Synthetic users. Refuses any database that is not on this machine. */
export async function seed(url: string, directory: string): Promise<void> {
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname))
    throw new Error('Seeds are only for a local database');
  const sql = await readFile(join(directory, 'dev-users.sql'), 'utf8');
  await withClient(url, client => client.query(sql));
}
