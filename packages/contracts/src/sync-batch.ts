// Contract of POST /v1/sync/batches (ADR 0006), shared by the app and the API.
// An absent field means "not measured"; it is never sent as 0 or null. Objects are strict: a field
// the server does not know is an error, not data silently dropped.

import { z } from 'zod';

export const SYNC_SCHEMA_VERSION = 1;
export const MAX_BATCH_RECORDS = 500;
/** UTF-8 bytes of the uncompressed JSON. */
export const MAX_BATCH_BYTES = 512 * 1024;

const instant = z.iso.datetime({ offset: true });
const revision = z.int().positive();
const source = z.enum(['huawei_history', 'simulator']);
const count = z.int().nonnegative();
const bpm = z.int().min(1).max(254);

/**
 * One minute starting at `startAt`. Identity: device + type + source + startAt.
 * The *Raw fields are in band units, not confirmed yet.
 */
export const minuteMetricsSchema = z.strictObject({
  type: z.literal('minute_metrics'),
  source,
  startAt: instant,
  revision,
  /** When the phone received it. */
  receivedAt: instant,
  stepsDelta: count.optional(),
  caloriesRaw: count.optional(),
  distanceRaw: count.optional(),
  heartRateBpm: bpm.optional(),
  restingHeartRateBpm: bpm.optional(),
  spo2Percent: z.int().min(1).max(100).optional(),
});

const metric = z.number().nonnegative().optional();

/** One night. Identity: device + type + source + startAt, stable even if the band corrects the end. */
export const sleepSessionSchema = z
  .strictObject({
    type: z.literal('sleep_session'),
    source,
    startAt: instant,
    endAt: instant,
    /** IANA zone of the phone when the night was read. */
    timezone: z.string().min(1).max(64),
    revision,
    receivedAt: instant,
    sleepScore: metric,
    avgHrvMs: metric,
    minHrvBaselineMs: metric,
    maxHrvBaselineMs: metric,
    avgHeartRateBpm: metric,
    avgSpo2Percent: metric,
    avgBreathsPerMinute: metric,
    segments: z
      .array(
        z
          .strictObject({
            startAt: instant,
            endAt: instant,
            stage: z.enum(['light', 'rem', 'deep', 'awake', 'nap', 'unknown']),
            /** Original band code. */
            code: z.int(),
          })
          .refine(s => Date.parse(s.endAt) > Date.parse(s.startAt), {
            message: 'endAt must be after startAt',
          }),
      )
      .max(2000),
  })
  .refine(s => Date.parse(s.endAt) >= Date.parse(s.startAt), {
    message: 'endAt must not be before startAt',
  });

export const syncRecordSchema = z.discriminatedUnion('type', [
  minuteMetricsSchema,
  sleepSessionSchema,
]);

/** The owner comes from the verified token, never from the payload. */
export const syncBatchSchema = z.strictObject({
  schemaVersion: z.literal(SYNC_SCHEMA_VERSION),
  batchId: z.guid(),
  deviceId: z.guid(),
  generatedAt: instant,
  records: z.array(syncRecordSchema).min(1).max(MAX_BATCH_RECORDS),
});

/** Sent only after the server commits the whole batch; a replay returns the original one. */
export const syncBatchAckSchema = z.object({
  batchId: z.guid(),
  status: z.literal('committed'),
  inserted: count,
  updated: count,
  duplicateOrOlder: count,
  committedAt: instant,
});

export type MinuteMetricsRecord = z.infer<typeof minuteMetricsSchema>;
export type SleepSessionRecord = z.infer<typeof sleepSessionSchema>;
export type SyncRecord = z.infer<typeof syncRecordSchema>;
export type SyncBatch = z.infer<typeof syncBatchSchema>;
export type SyncBatchAck = z.infer<typeof syncBatchAckSchema>;
