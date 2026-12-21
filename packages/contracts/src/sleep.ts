// Contract of GET /v1/sleep/sessions.

import { z } from 'zod';

import { isBoundedRange, RANGE_ISSUE } from './metrics.ts';
import { instant, sleepSessionSchema, sourceSchema } from './sync-batch.ts';

/** A month of nights. */
export const MAX_SLEEP_SESSIONS = 31;

/** A night belongs to the instant it ends at, so a day finds the nights the person woke up from. */
export const sleepQuerySchema = z
  .strictObject({
    deviceId: z.guid(),
    /** Explicit, so simulated and measured nights never mix. */
    source: sourceSchema,
    /** Inclusive, against the end of the night. */
    from: instant,
    /** Exclusive. */
    to: instant,
    /** The `nextCursor` of the page before. */
    cursor: z.guid().optional(),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_SLEEP_SESSIONS)
      .default(MAX_SLEEP_SESSIONS),
  })
  .refine(isBoundedRange, RANGE_ISSUE);

/** As it was ingested, last revision only: an absent value was not measured, it is not a 0. */
export const sleepNightSchema = z
  .strictObject(sleepSessionSchema.shape)
  .omit({ type: true, source: true, receivedAt: true })
  .extend({ id: z.guid() });

/** Ordered by the end of the night. Empty segments: the stages were not measured. */
export const sleepNightsSchema = z.strictObject({
  deviceId: z.guid(),
  source: sourceSchema,
  sessions: z.array(sleepNightSchema),
  /** Present when there is more. */
  nextCursor: z.guid().optional(),
});

/** GET /v1/sleep/sessions/:id: the same night as in the list, with what the list query gave. */
export const sleepNightDetailSchema = sleepNightSchema.extend({
  deviceId: z.guid(),
  source: sourceSchema,
});

export type SleepQuery = z.infer<typeof sleepQuerySchema>;
export type SleepNight = z.infer<typeof sleepNightSchema>;
export type SleepNights = z.infer<typeof sleepNightsSchema>;
export type SleepNightDetail = z.infer<typeof sleepNightDetailSchema>;
