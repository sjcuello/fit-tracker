import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MIGRATIONS, migrate } from './database.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import {
  getCursor,
  saveSleepSession,
  saveStepSamples,
  upsertDevice,
} from './repositories.ts';

async function freshDb() {
  const db = openNodeDatabase();
  await migrate(db);
  await upsertDevice(
    db,
    { id: 'dev-1', address: 'AA:BB:CC:DD:EE:FF', model: 'Band 10' },
    1,
  );
  return db;
}

test('migrate sets user_version, is idempotent and refuses a newer schema', async () => {
  const db = openNodeDatabase();
  assert.equal(await migrate(db), MIGRATIONS.length);
  assert.equal(await migrate(db), MIGRATIONS.length);
  const [{ user_version } = { user_version: -1 }] = await db.all<{
    user_version: number;
  }>('PRAGMA user_version');
  assert.equal(user_version, MIGRATIONS.length);
  await db.exec(`PRAGMA user_version = ${MIGRATIONS.length + 1}`);
  await assert.rejects(migrate(db), /newer than this app/);
});

test('STRICT tables and foreign keys are enforced', async () => {
  const db = await freshDb();
  await assert.rejects(
    db.run(
      'INSERT INTO sync_cursors (device_id, kind, cursor, updated_at) VALUES (?, ?, ?, ?)',
      ['dev-1', 'steps', 'abc', 1],
    ),
    /cannot store TEXT value in INTEGER column/,
  );
  await assert.rejects(
    db.run(
      'INSERT INTO sync_cursors (device_id, kind, cursor, updated_at) VALUES (?, ?, ?, ?)',
      ['missing', 'steps', 1, 1],
    ),
    /FOREIGN KEY/,
  );
});

test('saveStepSamples stores minutes, keeps absent fields NULL and bumps the revision only on change', async () => {
  const db = await freshDb();
  const samples = [
    { timestamp: 60, steps: 10, heartRate: 70, unknown: [] },
    { timestamp: 120, unknown: [] }, // nothing measured: skipped
    { timestamp: 180, steps: 5, error: 'bad', unknown: [] }, // malformed: skipped
  ];
  assert.equal(await saveStepSamples(db, 'dev-1', samples, 200, 1), 1);
  assert.equal(await saveStepSamples(db, 'dev-1', samples, 200, 2), 0);
  assert.equal(
    await saveStepSamples(
      db,
      'dev-1',
      [{ timestamp: 60, steps: 12, heartRate: 70, unknown: [] }],
      200,
      3,
    ),
    1,
  );

  const rows = await db.all<Record<string, unknown>>(
    'SELECT * FROM minute_metrics',
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0]!.bucket_start, 60_000);
  assert.equal(rows[0]!.steps, 12);
  assert.equal(rows[0]!.spo2, null);
  assert.equal(rows[0]!.revision, 2);
  assert.equal(await getCursor(db, 'dev-1', 'steps'), 200_000);
});

test('the cursor never moves back and is rolled back with the data', async () => {
  const db = await freshDb();
  await saveStepSamples(db, 'dev-1', [], 500, 1);
  await saveStepSamples(db, 'dev-1', [], 100, 2);
  assert.equal(await getCursor(db, 'dev-1', 'steps'), 500_000);

  // steps < 0 violates a CHECK: nothing from this batch may stay, cursor included.
  await assert.rejects(
    saveStepSamples(
      db,
      'dev-1',
      [{ timestamp: 600, steps: -1, unknown: [] }],
      900,
      3,
    ),
  );
  assert.equal(await getCursor(db, 'dev-1', 'steps'), 500_000);
  assert.deepEqual(await db.all('SELECT * FROM minute_metrics'), []);
});

test('saveSleepSession replaces segments on re-read and keeps a stable id', async () => {
  const db = await freshDb();
  const night = {
    recordStart: 1_000,
    recordEnd: 4_600,
    timezone: 'America/Argentina/Cordoba',
    summary: { sleepScore: 81, avgOxygenSaturation: 96.5 },
    segments: [
      { start: 1_020, end: 2_220, stage: 'light' as const, code: 1 },
      { start: 2_220, end: 4_600, stage: 'deep' as const, code: 3 },
    ],
  };
  const id = await saveSleepSession(db, 'dev-1', night, 1);
  assert.equal(
    await saveSleepSession(
      db,
      'dev-1',
      { ...night, segments: night.segments.slice(0, 1) },
      2,
    ),
    id,
  );

  const [session] = await db.all<Record<string, unknown>>(
    'SELECT * FROM sleep_sessions',
  );
  assert.equal(session!.avg_spo2, 96.5);
  assert.equal(session!.revision, 1); // same summary and end: not a new revision
  assert.deepEqual(
    await db.all('SELECT seq, stage FROM sleep_segments ORDER BY seq'),
    [{ seq: 0, stage: 'light' }],
  );
  assert.equal(await getCursor(db, 'dev-1', 'sleep'), 4_600_000);
});
