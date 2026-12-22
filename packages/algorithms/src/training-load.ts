// Training load of a week (openspec/changes/workout-training-load): Edwards' TRIMP (1993), minutes in each heart
// rate zone times the zone number, and the week against the mean of the 4 before. Descriptive only: the link of
// this ratio with injuries is disputed (Impellizzeri et al. 2020), so nothing here speaks of risk.

import type { ZoneMinutes } from './heart-zones.ts';

export const TRAINING_LOAD_VERSION = 'training-load@1';
/** Ratio of the week to the mean of the 4 before, below which it is lower and above which higher than usual. */
export const LOWER_THAN_USUAL = 0.8;
export const HIGHER_THAN_USUAL = 1.3;
export const TREND_WEEKS = 4;

/** Edwards' TRIMP: minutes below zone 1 and without a reading add nothing. */
export function edwardsTrimp(zones: ZoneMinutes): number {
  return zones.zones.reduce((sum, minutes, i) => sum + minutes * (i + 1), 0);
}

export interface LoadTrend {
  /** Mean load of the 4 weeks before. */
  usual: number;
  ratio: number;
  trend: 'lower' | 'similar' | 'higher';
}

/** The week against the mean of `previous` (the 4 weeks before; a week without workouts is 0, not missing). */
export function loadTrend(week: number, previous: readonly number[]): LoadTrend | undefined {
  if (previous.length < TREND_WEEKS) return undefined;
  const usual = previous.slice(-TREND_WEEKS).reduce((a, b) => a + b, 0) / TREND_WEEKS;
  if (usual === 0) return undefined;
  const ratio = week / usual;
  return { usual, ratio, trend: ratio < LOWER_THAN_USUAL ? 'lower' : ratio > HIGHER_THAN_USUAL ? 'higher' : 'similar' };
}
