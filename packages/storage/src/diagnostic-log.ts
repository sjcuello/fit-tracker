// The Diagnóstico log as stored on the phone (change code-health): the last 3 days and at most 5000 lines, so a restart
// keeps the evidence of a physical test. The app decides what goes in; never keys, tokens or full MACs.

import type { SqlDatabase } from './database.ts';

export const LOG_KEEP_MS = 3 * 86_400_000;
export const LOG_KEEP_LINES = 5000;

export interface StoredLogLine {
  groupId: number;
  groupTitle: string;
  /** Epoch milliseconds. */
  groupAt: number;
  at: number;
  text: string;
  error: boolean;
  /** Folded lines under the entry. */
  detail?: string[];
}

interface Row {
  group_id: number;
  group_title: string;
  group_at: number;
  at: number;
  text: string;
  error: number;
  detail: string | null;
}

export async function appendLog(db: SqlDatabase, line: StoredLogLine): Promise<void> {
  await db.run(
    'INSERT INTO diagnostic_log (group_id, group_title, group_at, at, text, error, detail) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [line.groupId, line.groupTitle, line.groupAt, line.at, line.text, line.error ? 1 : 0, line.detail ? JSON.stringify(line.detail) : null],
  );
}

/** Drops what is older than 3 days and what exceeds the last 5000 lines. */
export async function pruneLog(db: SqlDatabase, now: number): Promise<void> {
  await db.run(
    'DELETE FROM diagnostic_log WHERE at < ? OR id <= (SELECT max(id) FROM diagnostic_log) - ?',
    [now - LOG_KEEP_MS, LOG_KEEP_LINES],
  );
}

/** The lines of the last `groups` operations, in the order they were written. */
export async function recentLog(db: SqlDatabase, groups: number): Promise<StoredLogLine[]> {
  const rows = await db.all<Row>(
    `SELECT group_id, group_title, group_at, at, text, error, detail FROM diagnostic_log
     WHERE group_id IN (SELECT group_id FROM diagnostic_log GROUP BY group_id ORDER BY max(id) DESC LIMIT ?)
     ORDER BY id`,
    [groups],
  );
  return rows.map((r) => ({
    groupId: r.group_id,
    groupTitle: r.group_title,
    groupAt: r.group_at,
    at: r.at,
    text: r.text,
    error: r.error === 1,
    ...(r.detail === null ? {} : { detail: JSON.parse(r.detail) as string[] }),
  }));
}

export async function clearStoredLog(db: SqlDatabase): Promise<void> {
  await db.run('DELETE FROM diagnostic_log');
}
