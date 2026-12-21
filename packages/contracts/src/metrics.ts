// Contract of GET /v1/metrics/timeseries.

import { z } from 'zod';

import { instant, sourceSchema } from './sync-batch.ts';

export const MAX_RANGE_DAYS = 31;
/** One day of minutes. */
export const MAX_TIMESERIES_POINTS = 1440;

/** Distance is left out: its minutes add up to 3 % more than the band shows (DEVICE_CAPABILITIES.md). */
export const metricSchema = z.enum([
  'steps',
  'heartRate',
  'restingHeartRate',
  'spo2',
  'calories',
  'stress',
]);

/** The band sends small calories per minute; it shows kilocalories (checked against its screen, 2026-12-20). */
export const kcal = (cal: number) => Math.round(cal / 1000);

/** No query returns a lifetime of data. */
export const isBoundedRange = (q: { from: string; to: string }): boolean => {
  const range = Date.parse(q.to) - Date.parse(q.from);
  return range > 0 && range <= MAX_RANGE_DAYS * 86_400_000;
};
export const RANGE_ISSUE = {
  path: ['to'],
  message: `must be after "from", at most ${MAX_RANGE_DAYS} days`,
};

export const timeseriesQuerySchema = z
  .strictObject({
    deviceId: z.guid(),
    metric: metricSchema,
    /** Explicit, so simulated and measured data never end up in one series. */
    source: sourceSchema,
    /** Inclusive. */
    from: instant,
    /** Exclusive. */
    to: instant,
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_TIMESERIES_POINTS)
      .default(MAX_TIMESERIES_POINTS),
  })
  .refine(isBoundedRange, RANGE_ISSUE);

/** One point per measured minute: a minute without a point was not measured, it is not a 0. */
export const timeseriesSchema = z.strictObject({
  deviceId: z.guid(),
  metric: metricSchema,
  source: sourceSchema,
  unit: z.enum(['count', 'bpm', 'percent', 'cal', 'score']),
  points: z.array(
    z.strictObject({
      startAt: z.iso.datetime({ offset: true }),
      value: z.number(),
    }),
  ),
  /** Present when there is more: the `from` of the next page. */
  nextFrom: z.iso.datetime({ offset: true }).optional(),
});

export type Metric = z.infer<typeof metricSchema>;
export type TimeseriesQuery = z.infer<typeof timeseriesQuerySchema>;
export type Timeseries = z.infer<typeof timeseriesSchema>;
