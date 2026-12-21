// Contract of GET /v1/metrics/daily: one entry per local day, and the whole range.

import { z } from 'zod';

import { isBoundedRange, RANGE_ISSUE } from './metrics.ts';
import { sourceSchema } from './sync-batch.ts';

const localDate = z.iso.date();
const count = z.int().nonnegative();
const bpm = z.int().min(1).max(254);
/** Days of the range with at least one value. */
const days = z.int().positive();

/** A finished day with heart rate in fewer hours than this was not worn long enough to stand for it: it is incomplete. */
export const INCOMPLETE_DAY_HOURS = 12;

/** Days are cut in the time zone of the user, never in the one of the client or the server. */
export const dailyQuerySchema = z
  .strictObject({
    deviceId: z.guid(),
    /** Explicit, so simulated and measured data never mix. */
    source: sourceSchema,
    /** Inclusive, a local date. */
    from: localDate,
    /** Exclusive, a local date. */
    to: localDate,
  })
  .refine(isBoundedRange, RANGE_ISSUE);

/** Deltas of the measured minutes, added up. */
const stepsSchema = z.strictObject({ total: count, minutes: count });
/** Small calories, as the band sends them (`kcal()` converts), and the minutes that have them. */
const caloriesSchema = z.strictObject({ cal: count, minutes: count });
/** Weighted by minute: the average of every measured minute, not of daily averages. */
const heartRateSchema = z.strictObject({
  averageBpm: z.number().positive(),
  minBpm: bpm,
  maxBpm: bpm,
  minutes: count,
  /** Local hours with at least one measured minute: the band does not measure every minute. */
  hours: count,
});
const scoreSchema = z.number().nonnegative();

/** An absent field was not measured that day: it is not a 0. */
export const daySummarySchema = z.strictObject({
  date: localDate,
  steps: stepsSchema.optional(),
  calories: caloriesSchema.optional(),
  heartRate: heartRateSchema.optional(),
  /** The sessions that end this day; the longest one stands for it, never their sum. */
  sleep: z
    .strictObject({
      sessions: z.int().positive(),
      longestMinutes: z.number().nonnegative(),
      /** Of the longest session. */
      sleepScore: scoreSchema.optional(),
    })
    .optional(),
});

export const dailySummarySchema = z.strictObject({
  deviceId: z.guid(),
  source: sourceSchema,
  /** The zone the days were cut in. */
  timezone: z.string(),
  /** Every day of the range, in order, with data or not. */
  days: z.array(daySummarySchema),
  /** The whole range, from the minutes and sessions themselves. Each one says how many days it covers. */
  total: z.strictObject({
    steps: stepsSchema.extend({ days }).optional(),
    calories: caloriesSchema.extend({ days }).optional(),
    heartRate: heartRateSchema.extend({ days }).optional(),
    sleep: z
      .strictObject({
        days,
        averageLongestMinutes: z.number().nonnegative(),
        sleepScore: z.strictObject({ average: scoreSchema, days }).optional(),
      })
      .optional(),
  }),
});

export type DailyQuery = z.infer<typeof dailyQuerySchema>;
export type DaySummary = z.infer<typeof daySummarySchema>;
export type DailySummary = z.infer<typeof dailySummarySchema>;
