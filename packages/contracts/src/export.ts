// Contract of GET /v1/export: every record of the user, as stored. A file read outside the app,
// so an absent value is an explicit null (not measured, never 0) and every key is always there.

import { z } from 'zod';

import { meSchema } from './devices.ts';
import {
  instant,
  minuteMetricsSchema,
  sleepSessionSchema,
  sourceSchema,
  workoutSchema,
} from './sync-batch.ts';

export const EXPORT_SCHEMA_VERSION = 1;

const measured = <T extends z.ZodType>(field: z.ZodOptional<T>) =>
  field.unwrap().nullable();

const minute = minuteMetricsSchema.shape;
const night = sleepSessionSchema.shape;
const workout = workoutSchema.shape;

export const dataExportSchema = z.strictObject({
  schemaVersion: z.literal(EXPORT_SCHEMA_VERSION),
  exportedAt: instant,
  user: meSchema,
  devices: z.array(
    z.strictObject({
      id: z.guid(),
      manufacturer: z.string(),
      model: z.string(),
      firmware: z.string().nullable(),
      createdAt: instant,
      updatedAt: instant,
    }),
  ),
  /** By device, then minute. */
  minuteMetrics: z.array(
    z.strictObject({
      deviceId: z.guid(),
      source: sourceSchema,
      startAt: instant,
      revision: minute.revision,
      stepsDelta: measured(minute.stepsDelta),
      caloriesRaw: measured(minute.caloriesRaw),
      distanceRaw: measured(minute.distanceRaw),
      heartRateBpm: measured(minute.heartRateBpm),
      restingHeartRateBpm: measured(minute.restingHeartRateBpm),
      spo2Percent: measured(minute.spo2Percent),
      stressScore: measured(minute.stressScore),
      /** When the phone received it. */
      receivedAt: instant,
      /** When the server stored this revision. */
      ingestedAt: instant,
    }),
  ),
  /** Last revision of each night, by device, then start. */
  sleepSessions: z.array(
    z.strictObject({
      id: z.guid(),
      deviceId: z.guid(),
      source: sourceSchema,
      startAt: instant,
      endAt: instant,
      timezone: night.timezone,
      revision: night.revision,
      sleepScore: measured(night.sleepScore),
      avgHrvMs: measured(night.avgHrvMs),
      minHrvBaselineMs: measured(night.minHrvBaselineMs),
      maxHrvBaselineMs: measured(night.maxHrvBaselineMs),
      avgHeartRateBpm: measured(night.avgHeartRateBpm),
      avgSpo2Percent: measured(night.avgSpo2Percent),
      avgBreathsPerMinute: measured(night.avgBreathsPerMinute),
      receivedAt: instant,
      ingestedAt: instant,
      segments: night.segments,
    }),
  ),
  /** Last revision of each workout, by device, then start. */
  workouts: z.array(
    z.strictObject({
      id: z.guid(),
      deviceId: z.guid(),
      source: sourceSchema,
      startAt: instant,
      endAt: instant,
      revision: workout.revision,
      activityCode: measured(workout.activityCode),
      durationSeconds: measured(workout.durationSeconds),
      steps: measured(workout.steps),
      caloriesRaw: measured(workout.caloriesRaw),
      distanceRaw: measured(workout.distanceRaw),
      minHeartRateBpm: measured(workout.minHeartRateBpm),
      maxHeartRateBpm: measured(workout.maxHeartRateBpm),
      receivedAt: instant,
      ingestedAt: instant,
    }),
  ),
});

export type DataExport = z.infer<typeof dataExportSchema>;
