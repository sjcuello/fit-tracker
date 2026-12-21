// Contract of GET /v1/workouts.

import { z } from 'zod';

import { isBoundedRange, RANGE_ISSUE } from './metrics.ts';
import { instant, sourceSchema, workoutSchema } from './sync-batch.ts';

/** A workout belongs to the instant it starts at. */
export const workoutQuerySchema = z
  .strictObject({
    deviceId: z.guid(),
    /** Explicit, so simulated and measured workouts never mix. */
    source: sourceSchema,
    /** Inclusive, against the start of the workout. */
    from: instant,
    /** Exclusive. */
    to: instant,
  })
  .refine(isBoundedRange, RANGE_ISSUE);

/** As it was ingested, last revision only: an absent value was not measured, it is not a 0. */
export const workoutItemSchema = z
  .strictObject(workoutSchema.shape)
  .omit({ type: true, source: true, receivedAt: true })
  .extend({ id: z.guid() });

/** Ordered by start. */
export const workoutsSchema = z.strictObject({
  deviceId: z.guid(),
  source: sourceSchema,
  workouts: z.array(workoutItemSchema),
});

/** GET /v1/workouts/:id: the same workout as in the list, with what the list query gave. */
export const workoutDetailSchema = workoutItemSchema.extend({
  deviceId: z.guid(),
  source: sourceSchema,
});

export type WorkoutQuery = z.infer<typeof workoutQuerySchema>;
export type WorkoutItem = z.infer<typeof workoutItemSchema>;
export type Workouts = z.infer<typeof workoutsSchema>;
export type WorkoutDetail = z.infer<typeof workoutDetailSchema>;
