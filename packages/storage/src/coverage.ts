// How much of a day the band covered, counted in hours with heart rate. Pure, so it runs under node --test.
// The band does not measure heart rate every minute, so minutes say little; an hour with none is a gap.

import type { HourSummary } from './repositories.ts';

const HOUR = 3_600_000;
/** A finished day with fewer hours with heart rate than this is marked incomplete. */
export const INCOMPLETE_BELOW = 12;

export interface HeartRateCoverage {
  /** Hours of [from, until) with at least one heart rate minute. */
  withHeartRate: number;
  /** Hours of [from, until), the current one included. */
  elapsed: number;
  /** Only for a finished day that has some heart rate: no heart rate at all is absent, not incomplete. */
  incomplete: boolean;
}

/** `until` is the end of the day or now; `ended` says whether the day is over. Epoch milliseconds. */
export function heartRateCoverage(
  hours: readonly HourSummary[],
  from: number,
  until: number,
  ended = false,
): HeartRateCoverage {
  const withHeartRate = hours.filter(h => h.start >= from && h.start < until && h.heartRateMinutes > 0).length;
  return {
    withHeartRate,
    elapsed: Math.max(0, Math.ceil((until - from) / HOUR)),
    incomplete: ended && withHeartRate > 0 && withHeartRate < INCOMPLETE_BELOW,
  };
}
