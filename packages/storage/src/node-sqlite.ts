// SqlDatabase over Node's built-in node:sqlite, for tests: no dependency, same SQL as the app.

import { DatabaseSync } from 'node:sqlite';

import type { SqlDatabase, SqlValue } from './database.ts';

export function openNodeDatabase(
  path = ':memory:',
): SqlDatabase & { close(): void } {
  const db = new DatabaseSync(path);
  let inTransaction = false;
  const api: SqlDatabase & { close(): void } = {
    exec: async sql => db.exec(sql),
    run: async (sql, params = []) => ({
      changes: Number(db.prepare(sql).run(...(params as SqlValue[])).changes),
    }),
    all: async <T>(sql: string, params: readonly SqlValue[] = []) =>
      // node:sqlite rows have a null prototype; expo-sqlite returns plain objects.
      db
        .prepare(sql)
        .all(...(params as SqlValue[]))
        .map(row => ({ ...row })) as T[],
    async transaction(task) {
      if (inTransaction)
        throw new Error('Nested transactions are not supported');
      inTransaction = true;
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = await task(api);
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      } finally {
        inTransaction = false;
      }
    },
    close: () => db.close(),
  };
  return api;
}
