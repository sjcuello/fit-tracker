// Intensity minutes of a week (openspec/changes/workout-intensity-minutes): ACSM thresholds (Garber et al. 2011,
// moderate 64–76 % and vigorous 77 % or more of the maximum heart rate); vigorous count double, as WHO 2020 does.

import { minuteHeartRate, type MinuteHeartRate } from './heart-zones.ts';

export const INTENSITY_VERSION = 'intensity@1';
/** Percent of the maximum where moderate and vigorous start. */
export const MODERATE_PERCENT = 64;
export const VIGOROUS_PERCENT = 77;
/** WHO 2020: at least 150 moderate (or 75 vigorous) minutes a week. A reference, not a goal. */
export const WHO_WEEKLY_MODERATE = 150;

export interface IntensityMinutes {
  moderate: number;
  vigorous: number;
  /** moderate + 2 × vigorous. */
  equivalent: number;
}

/** Moderate and vigorous minutes among `minutes` (the ones with a reading; the rest add nothing). */
export function intensityMinutes(minutes: readonly MinuteHeartRate[], max: number): IntensityMinutes {
  let moderate = 0;
  let vigorous = 0;
  for (const m of minutes) {
    // Integer percents avoid rounding at the edges.
    const percent = (minuteHeartRate(m) * 100) / max;
    if (percent >= VIGOROUS_PERCENT) vigorous++;
    else if (percent >= MODERATE_PERCENT) moderate++;
  }
  return { moderate, vigorous, equivalent: moderate + 2 * vigorous };
}
