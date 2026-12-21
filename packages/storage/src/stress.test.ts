import assert from 'node:assert/strict';
import { test } from 'node:test';

import { syncRecordSchema } from '@fit-tracker/contracts';

import { migrate } from './database.ts';
import { openNodeDatabase } from './node-sqlite.ts';
import { minuteRecord, type MinuteRow } from './outbox.ts';
import { getCursor, saveStepSamples, saveStressEntries, upsertDevice } from './repositories.ts';

const DEVICE = '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a';
const END = 1_766_000_040; // a whole minute
const entry = (score: number, endTime = END + 25) => ({ startTime: endTime - 60, endTime, algorithm: 8021, score, level: 2 });

async function setup() {
  const db = openNodeDatabase();
  await migrate(db);
  await upsertDevice(db, { id: DEVICE, address: 'AA' }, 1);
  const rows = () => db.all<MinuteRow>('SELECT * FROM minute_metrics ORDER BY bucket_start');
  return { db, rows };
}

test('a stress score lands in the minute it ended, once, without touching that minute steps', async () => {
  const { db, rows } = await setup();
  await saveStepSamples(db, DEVICE, [{ timestamp: END, steps: 12, unknown: [] }], END);
  assert.equal(await saveStressEntries(db, DEVICE, [entry(34)], END + 60), 1);
  assert.equal(await saveStressEntries(db, DEVICE, [entry(34)], END + 60), 0, 'the same score is not a new revision');

  const [row] = await rows();
  assert.deepEqual({ bucket: row!.bucket_start, steps: row!.steps, stress: row!.stress, revision: row!.revision }, {
    bucket: END * 1000,
    steps: 12,
    stress: 34,
    revision: 2,
  });
  assert.equal(await getCursor(db, DEVICE, 'stress'), (END + 60) * 1000);

  // A later step reading of that minute keeps the stress.
  await saveStepSamples(db, DEVICE, [{ timestamp: END, steps: 15, unknown: [] }], END + 120);
  assert.equal((await rows())[0]!.stress, 34);
});

test('a score outside 1–100 is not stored, and what goes up carries stressScore', async () => {
  const { db, rows } = await setup();
  await saveStressEntries(db, DEVICE, [entry(0, END - 600), entry(101, END - 300), entry(57)], END + 60);
  const stored = await rows();
  assert.equal(stored.length, 1);
  const record = syncRecordSchema.parse(minuteRecord(stored[0]!));
  assert.equal(record.type === 'minute_metrics' && record.stressScore, 57);
  assert.equal(record.type === 'minute_metrics' && record.stepsDelta, undefined, 'absent, never 0');
});
