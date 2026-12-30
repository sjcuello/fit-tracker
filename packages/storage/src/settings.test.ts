import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MIGRATIONS, migrate } from './database.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { readSetting, writeSetting } from './settings.ts';

test('a setting comes back as written, and null deletes it', async () => {
  const db = openNodeDatabase();
  await migrate(db);
  await writeSetting(db, 'object', { a: 1, b: [true, null] });
  await writeSetting(db, 'number', 42);
  await writeSetting(db, 'text', 'dark');
  assert.deepEqual(await readSetting(db, 'object'), { a: 1, b: [true, null] });
  assert.equal(await readSetting(db, 'number'), 42);
  assert.equal(await readSetting(db, 'text'), 'dark');
  await writeSetting(db, 'text', null);
  assert.equal(await readSetting(db, 'text'), undefined);
  assert.equal(await readSetting(db, 'never'), undefined);
});

test('the theme stored as raw text reads back as JSON after the migration; other keys stay as they were', async () => {
  const db = openNodeDatabase();
  for (const [version, sql] of MIGRATIONS.slice(0, -1).entries()) {
    await db.exec(sql);
    await db.exec(`PRAGMA user_version = ${version + 1}`);
  }
  await db.run("INSERT INTO local_settings (key, value) VALUES ('ui.theme', 'light'), ('ui.theme.unsent', '1'), ('sync.lastSentAt', '1798659600000'), ('sync.owner', 'user-1')");
  await migrate(db);
  assert.equal(await readSetting(db, 'ui.theme'), 'light');
  assert.equal(await readSetting(db, 'ui.theme.unsent'), '1');
  assert.equal(await readSetting(db, 'sync.lastSentAt'), 1_798_659_600_000);
  assert.deepEqual(await db.all("SELECT value FROM local_settings WHERE key = 'sync.owner'"), [{ value: 'user-1' }]);
});
