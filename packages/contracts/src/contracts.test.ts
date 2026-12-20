import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canonicalJson, syncBatchSchema, type SyncBatch } from './index.ts';

// Synthetic values.
const minute = {
  type: 'minute_metrics',
  source: 'simulator',
  startAt: '2026-01-01T10:00:00Z',
  revision: 1,
  receivedAt: '2026-01-01T10:05:00Z',
  stepsDelta: 0,
  heartRateBpm: 72,
} as const;
const night = {
  type: 'sleep_session',
  source: 'simulator',
  startAt: '2026-01-01T02:00:00Z',
  endAt: '2026-01-01T09:00:00Z',
  timezone: 'America/Argentina/Cordoba',
  revision: 1,
  receivedAt: '2026-01-01T10:05:00Z',
  segments: [
    {
      startAt: '2026-01-01T02:00:00Z',
      endAt: '2026-01-01T09:00:00Z',
      stage: 'light',
      code: 1,
    },
  ],
} as const;
const batch = (...records: unknown[]) => ({
  schemaVersion: 1,
  batchId: '4b6abf75-84be-46d3-ac33-62be0f44d99a',
  deviceId: '3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a',
  generatedAt: '2026-01-01T10:06:00Z',
  records,
});
const valid = (value: unknown) => syncBatchSchema.safeParse(value).success;

test('accepts a valid batch and keeps 0 distinct from absent', () => {
  const parsed: SyncBatch = syncBatchSchema.parse(batch(minute, night));
  const [first] = parsed.records;
  assert.ok(first?.type === 'minute_metrics');
  assert.equal(first.stepsDelta, 0);
  assert.ok(!('spo2Percent' in first));
});

test('rejects what must never be stored', () => {
  assert.ok(!valid(batch()));
  assert.ok(!valid(batch(...Array(501).fill(minute))));
  assert.ok(!valid({ ...batch(minute), userId: 'someone' }));
  assert.ok(!valid({ ...batch(minute), schemaVersion: 2 }));
  assert.ok(!valid(batch({ ...minute, heartRateBpm: 0 })));
  assert.ok(!valid(batch({ ...minute, spo2Percent: null })));
  assert.ok(!valid(batch({ ...minute, startAt: '2026-01-01T10:00:00' })));
  assert.ok(!valid(batch({ ...minute, revision: 0 })));
  assert.ok(!valid(batch({ ...night, endAt: '2026-01-01T01:00:00Z' })));
});

test('canonicalJson ignores key order and undefined, and rejects NaN', () => {
  assert.equal(
    canonicalJson({ b: [1, { d: 'ñ', c: null }], a: undefined, B: 1.5 }),
    '{"B":1.5,"b":[1,{"c":null,"d":"ñ"}]}',
  );
  assert.equal(
    canonicalJson(batch(minute)),
    canonicalJson(Object.fromEntries(Object.entries(batch(minute)).reverse())),
  );
  assert.throws(() => canonicalJson({ a: NaN }), TypeError);
  assert.throws(() => canonicalJson([undefined]), TypeError);
});
