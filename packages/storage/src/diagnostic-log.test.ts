import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MIGRATIONS, migrate } from './database.ts';
import { appendLog, clearStoredLog, LOG_KEEP_LINES, LOG_KEEP_MS, pruneLog, recentLog, type StoredLogLine } from './diagnostic-log.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { readSetting } from './settings.ts';

const NOW = 1_798_659_600_000;
const line = (groupId: number, at: number, text: string, extra: Partial<StoredLogLine> = {}): StoredLogLine => ({
  groupId,
  groupTitle: groupId === 1 ? 'General' : `Operación ${groupId}`,
  groupAt: at,
  at,
  text,
  error: false,
  ...extra,
});

test('a database with data from before the log gets the table and keeps its data', async () => {
  const db = openNodeDatabase();
  for (const [version, sql] of MIGRATIONS.slice(0, -2).entries()) {
    await db.exec(sql);
    await db.exec(`PRAGMA user_version = ${version + 1}`);
  }
  await db.run("INSERT INTO local_settings (key, value) VALUES ('ui.theme', 'dark')");
  await migrate(db);
  assert.equal(await readSetting(db, 'ui.theme'), 'dark');
  await appendLog(db, line(1, NOW, 'una línea'));
  assert.equal((await recentLog(db, 50)).length, 1);
});

test('the lines come back in order, with their group, error mark and folded detail', async () => {
  const db = openNodeDatabase();
  await migrate(db);
  await appendLog(db, line(1, NOW - 2000, 'Lectura automática'));
  await appendLog(db, line(2, NOW - 1000, 'Capacidades', { detail: ['01/01', '01/02'] }));
  await appendLog(db, line(2, NOW, 'Falló', { error: true }));
  assert.deepEqual(await recentLog(db, 50), [
    line(1, NOW - 2000, 'Lectura automática'),
    line(2, NOW - 1000, 'Capacidades', { detail: ['01/01', '01/02'] }),
    { ...line(2, NOW, 'Falló', { error: true }), groupAt: NOW },
  ]);
  // Only the last operation.
  assert.deepEqual((await recentLog(db, 1)).map((l) => l.text), ['Capacidades', 'Falló']);
});

test('pruning drops what is older than 3 days and what exceeds the line limit; clearing drops all', async () => {
  const db = openNodeDatabase();
  await migrate(db);
  await appendLog(db, line(1, NOW - LOG_KEEP_MS - 1, 'vieja'));
  await appendLog(db, line(1, NOW - LOG_KEEP_MS + 1, 'reciente'));
  await pruneLog(db, NOW);
  assert.deepEqual((await recentLog(db, 50)).map((l) => l.text), ['reciente']);

  for (let i = 0; i < LOG_KEEP_LINES; i++) await appendLog(db, line(1, NOW, `línea ${i}`));
  await pruneLog(db, NOW);
  const kept = await recentLog(db, 50);
  assert.equal(kept.length, LOG_KEEP_LINES);
  assert.equal(kept[0]!.text, 'línea 0');

  await clearStoredLog(db);
  assert.deepEqual(await recentLog(db, 50), []);
});
