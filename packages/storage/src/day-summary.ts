// One day of this phone's data, as Historial and the export show it (openspec/changes/app-export-ranges): absent stays
// absent, never 0, and averages are a sum over a count of readings, never a mean of means.

import { heartRateCoverage } from './coverage.ts';
import type { HourSummary } from './repositories.ts';
import type { StoredWorkout } from './workouts.ts';

/** The band's readings of a span. */
export interface Readings {
  sum: number;
  count: number;
  min: number;
  max: number;
}

/** The readings of some hours or days together, or undefined when none has any. */
export function readings(parts: readonly ({ sum?: number; count: number; min?: number; max?: number } | undefined)[]): Readings | undefined {
  const known = parts.flatMap(p => (p && p.count > 0 ? [p] : []));
  if (!known.length) return undefined;
  return {
    sum: known.reduce((n, p) => n + p.sum!, 0),
    count: known.reduce((n, p) => n + p.count, 0),
    min: Math.min(...known.map(p => p.min!)),
    max: Math.max(...known.map(p => p.max!)),
  };
}

/** The rounded average, or undefined without readings. */
export const mean = (r?: Readings) => (r ? Math.round(r.sum / r.count) : undefined);

export interface DaySummary {
  from: number;
  to: number;
  steps?: number;
  /** Small calories, as the band sends them. */
  calories?: number;
  heartMin?: number;
  heartMax?: number;
  /** Finished day with heart rate in fewer than 12 of its hours. */
  incomplete: boolean;
  /** Longest night that ended that day, in milliseconds. */
  sleep?: number;
  /** Minutes of the workouts that started that day; unknown when one of them has no duration. */
  exercise?: number;
  stress?: Readings;
  spo2?: Readings;
}

/** The day [from, to) out of hours, nights and workouts that may cover more days; `now` cuts the day in progress. */
export function summarizeDay(
  hours: readonly HourSummary[],
  nights: readonly { start_at: number; end_at: number }[],
  workouts: readonly StoredWorkout[],
  from: number,
  to: number,
  now: number,
): DaySummary {
  const inDay = hours.filter(h => h.start >= from && h.start < to);
  const steps = inDay.filter(h => h.stepMinutes > 0);
  const heart = inDay.filter(h => h.heartRateMinutes > 0);
  const calories = inDay.filter(h => h.calories !== undefined);
  const stress = readings(inDay.map(h => ({ sum: h.stressSum, count: h.stressCount, min: h.stressMin, max: h.stressMax })));
  const spo2 = readings(inDay.map(h => ({ sum: h.spo2Sum, count: h.spo2Count, min: h.spo2Min, max: h.spo2Max })));
  const sleep = Math.max(0, ...nights.filter(n => n.end_at >= from && n.end_at < to).map(n => n.end_at - n.start_at));
  const trained = workouts.filter(w => w.start_at >= from && w.start_at < to);
  const exercise =
    trained.some(w => w.duration_seconds === null) || (!trained.length && !inDay.length)
      ? undefined
      : Math.round(trained.reduce((n, w) => n + w.duration_seconds!, 0) / 60);
  return {
    from,
    to,
    incomplete: heartRateCoverage(inDay, from, Math.min(to, now), now >= to).incomplete,
    ...(steps.length ? { steps: steps.reduce((n, h) => n + (h.steps ?? 0), 0) } : {}),
    ...(calories.length ? { calories: calories.reduce((n, h) => n + h.calories!, 0) } : {}),
    ...(heart.length ? { heartMin: Math.min(...heart.map(h => h.heartRateMin!)), heartMax: Math.max(...heart.map(h => h.heartRateMax!)) } : {}),
    ...(sleep ? { sleep } : {}),
    ...(exercise === undefined ? {} : { exercise }),
    ...(stress ? { stress } : {}),
    ...(spo2 ? { spo2 } : {}),
  };
}
