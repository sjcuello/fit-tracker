import { withClient } from '../src/db/migrate.ts';

export const MIGRATIONS = '../../infra/db/migrations';
export const SEEDS = '../../infra/db/seeds';
// The development server of docker-compose.yml.
const SERVER = 'postgres://fit_tracker:fit_tracker_dev@127.0.0.1:5432';

/** Recreates an empty database of its own for a test file; never the development one. */
export async function freshDatabase(name: string): Promise<string> {
  const database = `fit_tracker_test_${name}`;
  await withClient(`${SERVER}/postgres`, async client => {
    await client.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${database}`);
  });
  return `${SERVER}/${database}`;
}
