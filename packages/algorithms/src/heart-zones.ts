// Heart rate zones of a workout (openspec/changes/workout-zones-weeks). Wellness estimates, not medical: the
// age formula is off by ~10 bpm for one person, so a higher maximum the person really reached wins.

export const HEART_ZONES_VERSION = 'heart-zones@1';

/** Lower bound of zones 1 to 5, as tenths of the maximum (50, 60, 70, 80 and 90 %). */
export const ZONE_FLOORS = [5, 6, 7, 8, 9] as const;

/** One minute of heart rate, as stored: lowest and highest reading of that minute. */
export interface MinuteHeartRate {
  /** Epoch milliseconds UTC. */
  start: number;
  min: number;
  max: number;
}

/** Tanaka, Monahan & Seals 2001 (208 − 0.7 × age), rounded; same error as 220 − age but without its age bias. */
export function tanakaMaxHeartRate(age: number): number {
  return Math.round(208 - 0.7 * age);
}

const MINUTE = 60_000;

/**
 * The highest heart rate held for 2 minutes in a row (the lower of the two minutes' highs), so one optical spike
 * does not move every zone. `minutes` sorted by start; `at` is when the first of the two minutes started.
 */
export function observedMaxHeartRate(minutes: readonly MinuteHeartRate[]): { bpm: number; at: number } | undefined {
  let best: { bpm: number; at: number } | undefined;
  for (let i = 1; i < minutes.length; i++) {
    const [a, b] = [minutes[i - 1]!, minutes[i]!];
    if (b.start - a.start !== MINUTE) continue;
    const bpm = Math.min(a.max, b.max);
    if (!best || bpm > best.bpm) best = { bpm, at: a.start };
  }
  return best;
}

export interface MaxHeartRate {
  bpm: number;
  source: 'estimated' | 'observed';
  /** When the observed maximum was reached. */
  at?: number;
  version: typeof HEART_ZONES_VERSION;
}

/** The estimate for the age, or the observed maximum when it is higher. */
export function maxHeartRate(age: number, observed?: { bpm: number; at: number }): MaxHeartRate {
  const estimated = tanakaMaxHeartRate(age);
  return observed && observed.bpm > estimated
    ? { bpm: observed.bpm, source: 'observed', at: observed.at, version: HEART_ZONES_VERSION }
    : { bpm: estimated, source: 'estimated', version: HEART_ZONES_VERSION };
}

/** Zone 1 to 5 of a heart rate, or 0 below zone 1 (under 50 % of the maximum). */
export function zoneOf(bpm: number, max: number): number {
  // Integer tenths avoid 0.6 × 10 = 5.999… at the edges.
  const tenths = Math.floor((bpm * 10) / max);
  return tenths < ZONE_FLOORS[0] ? 0 : Math.min(5, tenths - 4);
}

/** The middle of a minute's readings: what the line draws and the zones count. */
export const minuteHeartRate = (m: MinuteHeartRate) => (m.min + m.max) / 2;

export interface ZoneMinutes {
  /** Minutes in zones 1 to 5. */
  zones: [number, number, number, number, number];
  below: number;
  /** Minutes of the workout without a reading: never in a zone, never 0 bpm. */
  missing: number;
}

/** Minutes of a workout of `count` whole minutes in each zone; `minutes` are the ones with a reading. */
export function zoneMinutes(minutes: readonly MinuteHeartRate[], max: number, count: number): ZoneMinutes {
  const result: ZoneMinutes = { zones: [0, 0, 0, 0, 0], below: 0, missing: Math.max(0, count - minutes.length) };
  for (const m of minutes) {
    const zone = zoneOf(minuteHeartRate(m), max);
    if (zone === 0) result.below++;
    else result.zones[zone - 1]!++;
  }
  return result;
}
