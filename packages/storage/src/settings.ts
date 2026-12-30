// The phone's settings: one JSON value per key in local_settings (change code-health). `sync.owner` is the exception,
// a raw text written once by repositories.ts.

import type { SqlDatabase } from './database.ts';

export async function readSetting<T>(db: SqlDatabase, key: string): Promise<T | undefined> {
  const [row] = await db.all<{ value: string }>('SELECT value FROM local_settings WHERE key = ?', [key]);
  return row && (JSON.parse(row.value) as T);
}

/** `null` deletes the key: reading it again gives undefined. */
export async function writeSetting(db: SqlDatabase, key: string, value: unknown): Promise<void> {
  if (value === null) await db.run('DELETE FROM local_settings WHERE key = ?', [key]);
  else await db.run('INSERT INTO local_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, JSON.stringify(value)]);
}
