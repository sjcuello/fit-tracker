// Synthetic data only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, beforeEach, test } from 'node:test';

import {
  apiErrorSchema,
  syncBatchAckSchema,
  workoutDetailSchema,
  workoutsSchema,
  type WorkoutRecord,
} from '@fit-tracker/contracts';

import { startApi } from './support.ts';

const { app, call, alice, bob } = await startApi('workouts');
after(() => app.close());

const START = Date.parse('2026-01-01T18:00:00Z');
const at = (minute: number) => new Date(START + minute * 60_000).toISOString();
const workout = (fields: Partial<WorkoutRecord> = {}): WorkoutRecord => ({
  type: 'workout',
  source: 'simulator',
  startAt: at(0),
  endAt: at(14),
  revision: 1,
  receivedAt: at(60),
  durationSeconds: 797,
  steps: 441,
  minHeartRateBpm: 76,
  maxHeartRateBpm: 108,
  ...fields,
});

let deviceId: string;
beforeEach(async () => {
  deviceId = randomUUID();
  await call('/v1/devices', alice, { id: deviceId, manufacturer: 'Synthetic', model: 'Band' });
});
const post = (records: WorkoutRecord[], token = alice) =>
  call('/v1/sync/batches', token, {
    schemaVersion: 1,
    batchId: randomUUID(),
    deviceId,
    generatedAt: at(61),
    records,
  });
const counts = ({ json }: { json: unknown }) => {
  const ack = syncBatchAckSchema.parse(json);
  return [ack.inserted, ack.updated, ack.duplicateOrOlder];
};
const list = async (token = alice, from = at(-60), to = at(60)) => {
  const response = await call(
    `/v1/workouts?deviceId=${deviceId}&source=simulator&from=${from}&to=${to}`,
    token,
  );
  return { ...response, body: response.status === 200 ? workoutsSchema.parse(response.json) : undefined };
};

test('a workout arrives with what was measured, and leaves out what was not', async () => {
  assert.deepEqual(counts(await post([workout({ caloriesRaw: 0 })])), [1, 0, 0]);
  const { id, ...content } = (await list()).body!.workouts[0]!;
  assert.deepEqual(content, {
    startAt: at(0),
    endAt: at(14),
    revision: 1,
    durationSeconds: 797,
    steps: 441,
    caloriesRaw: 0, // measured 0 stays 0
    minHeartRateBpm: 76,
    maxHeartRateBpm: 108,
  });
  const detail = workoutDetailSchema.parse((await call(`/v1/workouts/${id}`, alice)).json);
  assert.deepEqual(detail, { id, ...content, deviceId, source: 'simulator' });
  // The range is against the start.
  assert.deepEqual((await list(alice, at(1), at(60))).body!.workouts, []);
});

test('a newer revision replaces, a replay or an older one does not, a conflicting one is refused', async () => {
  await post([workout()]);
  const corrected = workout({ revision: 2, endAt: at(15), steps: undefined });
  assert.deepEqual(counts(await post([corrected])), [0, 1, 0]);
  assert.deepEqual(counts(await post([corrected])), [0, 0, 1]);
  assert.deepEqual(counts(await post([workout()])), [0, 0, 1]);
  const conflict = await post([workout({ revision: 2, steps: 5 })]);
  assert.deepEqual(
    [conflict.status, apiErrorSchema.parse(conflict.json).code],
    [409, 'REVISION_CONFLICT'],
  );
  const [stored] = (await list()).body!.workouts;
  assert.deepEqual([stored!.revision, stored!.endAt, stored!.steps], [2, at(15), undefined]);
});

test('another user gets the same 404 for a workout of Alice as for one that does not exist', async () => {
  await post([workout()]);
  const { id } = (await list()).body!.workouts[0]!;
  const notFound = async (path: string, token: string) => {
    const { status, json } = await call(path, token);
    return [status, apiErrorSchema.parse(json).code];
  };
  assert.deepEqual(await notFound(`/v1/workouts/${id}`, bob), [404, 'WORKOUT_NOT_FOUND']);
  assert.deepEqual(await notFound(`/v1/workouts/${randomUUID()}`, alice), [404, 'WORKOUT_NOT_FOUND']);
  assert.deepEqual((await list(bob)).status, 404);
  assert.deepEqual(
    (await call(`/v1/workouts?deviceId=${deviceId}&source=simulator&from=${at(0)}&to=${at(-1)}`, alice)).status,
    400,
  );
});
