// Contract of POST /v1/sync/batches (ADR 0006), shared by the app and the API.
// An absent field means "not measured"; it is never sent as 0 or null. Objects are strict: a field
// the server does not know is an error, not data silently dropped.

import { z } from 'zod';

export const SYNC_SCHEMA_VERSION = 1;
export const MAX_BATCH_RECORDS = 500;
/** UTF-8 bytes of the uncompressed JSON. */
export const MAX_BATCH_BYTES = 512 * 1024;

// Everything valid here fits in the database: a value it rejected would be a 500, retried forever.
export const instant = z.iso
  .datetime({ offset: true })
  .refine(s => Date.parse(s) >= 0, { message: 'must be a date since 1970' });
const revision = z.int32().positive();
export const sourceSchema = z.enum(['huawei_history', 'simulator']);
const count = z.int32().nonnegative();
const bpm = z.int().min(1).max(254);

/**
 * One minute starting at `startAt`. Identity: device + type + source + startAt.
 * The *Raw fields are in band units, not confirmed yet.
 */
export const minuteMetricsSchema = z.strictObject({
  type: z.literal('minute_metrics'),
  source: sourceSchema,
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
  /** The band's stress score, in the minute its ~30-minute measurement ended. */
  stressScore: z.int().min(1).max(100).optional(),
});

const metric = z.number().nonnegative().optional();

/** One night. Identity: device + type + source + startAt, stable even if the band corrects the end. */
export const sleepSessionSchema = z
  .strictObject({
    type: z.literal('sleep_session'),
    source: sourceSchema,
    startAt: instant,
    endAt: instant,
    /** IANA zone of the phone when the night was read. */
    timezone: z
      .string()
      .max(64)
      .regex(/^[A-Za-z0-9_+/-]+$/),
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
            code: z.int32(),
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

/**
 * One workout recorded on the band. Identity: device + type + source + startAt.
 * The *Raw fields are in band units, not confirmed against its summary screen yet.
 */
export const workoutSchema = z
  .strictObject({
    type: z.literal('workout'),
    source: sourceSchema,
    startAt: instant,
    endAt: instant,
    revision,
    receivedAt: instant,
    /** The band's activity type, as it sends it: not mapped to a name yet. */
    activityCode: z.int32().nonnegative().optional(),
    durationSeconds: count.optional(),
    steps: count.optional(),
    caloriesRaw: count.optional(),
    distanceRaw: count.optional(),
    minHeartRateBpm: bpm.optional(),
    maxHeartRateBpm: bpm.optional(),
  })
  .refine(w => Date.parse(w.endAt) >= Date.parse(w.startAt), {
    message: 'endAt must not be before startAt',
  });

export const syncRecordSchema = z.discriminatedUnion('type', [
  minuteMetricsSchema,
  sleepSessionSchema,
  workoutSchema,
]);

/** The owner comes from the verified token, never from the payload. */
export const syncBatchSchema = z.strictObject({
  schemaVersion: z.literal(SYNC_SCHEMA_VERSION),
  batchId: z.guid(),
  deviceId: z.guid(),
  generatedAt: instant,
  records: z
    .array(syncRecordSchema)
    .min(1)
    .max(MAX_BATCH_RECORDS)
    .refine(
      records =>
        new Set(
          records.map(r => `${r.type} ${r.source} ${Date.parse(r.startAt)}`),
        ).size === records.length,
      { message: 'the same record appears twice' },
    ),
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

/**
 * GET /v1/sync/status: what the server received per own device, never the state of the band link.
 * An absent time means nothing arrived; it is never replaced by a date or a 0.
 */
export const syncStatusSchema = z.strictObject({
  devices: z.array(
    z.strictObject({
      deviceId: z.guid(),
      /** Committed batches of this device, replays not counted twice. */
      batches: count,
      /** The ACK of the newest committed batch. */
      lastBatch: syncBatchAckSchema.optional(),
      /** Only the sources that have data. */
      sources: z.array(
        z.strictObject({
          source: sourceSchema,
          /** Start of the newest stored minute. */
          lastMinuteAt: instant.optional(),
          /** End of the newest stored night. */
          lastNightEndAt: instant.optional(),
        }),
      ),
    }),
  ),
});

export type MinuteMetricsRecord = z.infer<typeof minuteMetricsSchema>;
export type SleepSessionRecord = z.infer<typeof sleepSessionSchema>;
export type WorkoutRecord = z.infer<typeof workoutSchema>;
export type SyncRecord = z.infer<typeof syncRecordSchema>;
export type SyncBatch = z.infer<typeof syncBatchSchema>;
export type SyncBatchAck = z.infer<typeof syncBatchAckSchema>;
export type SyncStatus = z.infer<typeof syncStatusSchema>;
