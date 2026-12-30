import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MIGRATIONS, migrate } from './database.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import {
  claimSyncOwner,
  getCursor,
  readHeartRate,
  readHours,
  saveSleepSession,
  saveStepSamples,
  syncOwner,
  upsertDevice,
} from './repositories.ts';
import { exportLocal } from './local-export.ts';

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

test('the data stays with the first account it was sent to', async () => {
  const db = await freshDb();
  assert.equal(await syncOwner(db), undefined);
  await claimSyncOwner(db, 'user-1');
  await claimSyncOwner(db, 'user-1');
  await assert.rejects(claimSyncOwner(db, 'user-2'), /another account/);
  assert.equal(await syncOwner(db), 'user-1');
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
  assert.equal(session!.revision, 2); // corrected stages are a new revision
  assert.deepEqual(
    await db.all('SELECT seq, stage FROM sleep_segments ORDER BY seq'),
    [{ seq: 0, stage: 'light' }],
  );
  assert.equal(await getCursor(db, 'dev-1', 'sleep'), 4_600_000);
});

test('re-reading an identical night does not create a revision', async () => {
  const db = await freshDb();
  const night = {
    recordStart: 1_000,
    recordEnd: 4_600,
    timezone: 'America/Argentina/Cordoba',
    summary: { sleepScore: 81 },
    segments: [{ start: 1_020, end: 2_220, stage: 'light' as const, code: 1 }],
  };
  await saveSleepSession(db, 'dev-1', night, 1);
  await saveSleepSession(db, 'dev-1', night, 2);
  assert.deepEqual(await db.all('SELECT revision FROM sleep_sessions'), [
    { revision: 1 },
  ]);
});

test('migration 2 keeps v1 data under UUID device ids', async () => {
  const db = openNodeDatabase();
  await db.exec(
    `PRAGMA foreign_keys = ON; ${MIGRATIONS[0]} PRAGMA user_version = 1;`,
  );
  const old = '00112233445566778899aabbccddeeff';
  await db.exec(`
    INSERT INTO local_devices (id, address, created_at) VALUES ('${old}', 'AA', 1);
    INSERT INTO sync_cursors VALUES ('${old}', 'steps', 5, 1);
    INSERT INTO minute_metrics (device_id, bucket_start, source, steps, received_at) VALUES ('${old}', 60000, 'huawei-band', 13, 1);
    INSERT INTO sleep_sessions (id, device_id, source, source_record_start, start_at, end_at, timezone, summary_json, received_at)
      VALUES ('${old}:huawei-band:1000', '${old}', 'huawei-band', 1000000, 1000000, 4600000, 'UTC', '{}', 1);
    INSERT INTO sleep_segments VALUES ('${old}:huawei-band:1000', 0, 1000000, 4600000, 'light', 1);
  `);
  await migrate(db);
  const id = '00112233-4455-6677-8899-aabbccddeeff';
  assert.deepEqual(await db.all('SELECT id FROM local_devices'), [{ id }]);
  assert.equal(await getCursor(db, id, 'steps'), 5);
  assert.deepEqual(
    await db.all('SELECT device_id, source, steps FROM minute_metrics'),
    [{ device_id: id, source: 'huawei_history', steps: 13 }],
  );
  const session_id = `${id}:huawei_history:1000`;
  assert.deepEqual(await db.all('SELECT session_id FROM sleep_segments'), [
    { session_id },
  ]);
  assert.deepEqual(await db.all('PRAGMA foreign_key_check'), []);
});

test('readHeartRate gives min and max per span and leaves out spans without heart rate', async () => {
  const db = await freshDb();
  const minute = (m: number, heartRate?: number) => ({ timestamp: m * 60, steps: 1, heartRate, unknown: [] });
  // Span 0: 70 and 90; span 1: steps only; span 2: 60.
  await saveStepSamples(db, 'dev-1', [minute(0, 70), minute(5, 90), minute(16), minute(31, 60)], 3600, 1);
  assert.deepEqual(await readHeartRate(db, 'dev-1', 'huawei_history', 0, 3_600_000, 15 * 60_000), [
    { start: 0, min: 70, max: 90 },
    { start: 30 * 60_000, min: 60, max: 60 },
  ]);
});

test('readHours sums the calories of the band and leaves them out of an hour without any', async () => {
  const db = await freshDb();
  // Hour 0: 1500 + 2500 small calories; hour 1: steps only.
  await saveStepSamples(
    db,
    'dev-1',
    [
      { timestamp: 0, steps: 1, calories: 1500, unknown: [] },
      { timestamp: 60, steps: 1, calories: 2500, unknown: [] },
      { timestamp: 3600, steps: 1, unknown: [] },
    ],
    7200,
    1,
  );
  const hours = await readHours(db, 'dev-1', 'huawei_history', 0, 7_200_000);
  assert.deepEqual(hours.map(h => h.calories), [4000, undefined]);
});

test('readHours gives the SpO2 range and sum of an hour and leaves it out of an hour without any', async () => {
  const db = await freshDb();
  await saveStepSamples(
    db,
    'dev-1',
    [
      { timestamp: 0, spo2: 98, unknown: [] },
      { timestamp: 60, spo2: 95, unknown: [] },
      { timestamp: 120, steps: 3, unknown: [] },
      { timestamp: 3600, steps: 1, unknown: [] },
    ],
    7200,
    1,
  );
  const hours = await readHours(db, 'dev-1', 'huawei_history', 0, 7_200_000);
  assert.deepEqual(
    hours.map(h => [h.spo2Count, h.spo2Min, h.spo2Max, h.spo2Sum]),
    [
      [2, 95, 98, 193],
      [0, undefined, undefined, undefined],
    ],
  );
});

test('exportLocal writes every record with null for what was not measured, and no band address', async () => {
  const db = await freshDb();
  await saveStepSamples(db, 'dev-1', [{ timestamp: 60, steps: 10, unknown: [] }], 120, 1_000);
  await saveSleepSession(
    db,
    'dev-1',
    {
      recordStart: 1_000,
      recordEnd: 4_600,
      timezone: 'America/Argentina/Cordoba',
      summary: { sleepScore: 81 },
      segments: [{ start: 1_000, end: 4_600, stage: 'light' as const, code: 1 }],
    },
    2_000,
  );
  const exported = await exportLocal(db, 3_000);
  const text = JSON.stringify(exported);
  assert.ok(!text.includes('AA:BB'));
  assert.deepEqual(exported.devices, [
    { id: 'dev-1', model: 'Band 10', firmware: null, createdAt: '1970-01-01T00:00:00.001Z' },
  ]);
  const [minute] = exported.minuteMetrics;
  assert.equal(minute!['deviceId'], 'dev-1');
  assert.equal(minute!['stepsDelta'], 10);
  assert.equal(minute!['heartRateBpm'], null);
  const [night] = exported.sleepSessions;
  assert.equal(night!['sleepScore'], 81);
  assert.equal(night!['avgSpo2Percent'], null);
  assert.equal((night!['segments'] as unknown[]).length, 1);
  assert.deepEqual(exported.workouts, []);
});

test('a reading without the firmware keeps the known one', async () => {
  const db = await freshDb();
  const id = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
  await upsertDevice(db, { id, address: 'AA', firmware: '5.0.0.167', capabilities: { services: 26 } }, 2);
  await upsertDevice(db, { id, address: 'AA' }, 3);
  const [row] = await db.all<{ firmware: string; capabilities_json: string; last_seen_at: number }>(
    'SELECT firmware, capabilities_json, last_seen_at FROM local_devices WHERE id = ?',
    [id],
  );
  assert.deepEqual({ ...row }, { firmware: '5.0.0.167', capabilities_json: '{"services":26}', last_seen_at: 3 });
});
