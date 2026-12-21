// Invented days of a band, for development and tests without hardware. The values are only
// plausible: they say nothing about what the Band 10 measures, or how often.
//
// Every day depends only on the seed and its date, never on the window asked for. Asking again
// later returns the same minutes plus the new ones, so a repeated upload adds no duplicates.

import type {
  SleepStage,
  StepSample,
  WorkoutTotals,
} from '@fit-tracker/protocols/huawei';
import {
  saveSleepSession,
  saveStepSamples,
  saveWorkouts,
  SIMULATOR_SOURCE,
  type SleepSessionInput,
  type SqlDatabase,
} from '@fit-tracker/storage';

const MINUTE = 60;
const DAY = 86_400;
/** Local time of the synthetic users: fixed UTC-3, no daylight saving. */
const TIMEZONE = 'America/Argentina/Cordoba';
const UTC_OFFSET = -3 * 3600;

const CODES = { light: 1, rem: 2, deep: 3, awake: 4 } as const;

export interface SimulatorOptions {
  seed: number;
  /** Virtual clock, Unix seconds: nothing is generated after it. */
  until: number;
  /** Local days, today included. */
  days: number;
  /** false: firmware that reports no HRV. */
  hrv?: boolean;
}

export interface Simulation {
  samples: StepSample[];
  nights: SleepSessionInput[];
  /** The runs, as the band reports a workout: without calories or distance, to show them absent. */
  workouts: WorkoutTotals[];
}

type Random = () => number;

/** mulberry32: small, seedable and the same on every platform. Not for secrets. */
function random(seed: number): Random {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r: Random, min: number, max: number) =>
  min + Math.floor(r() * (max - min + 1));

/** Independent streams per day, so the length of one night does not shift the day after. */
const stream = (seed: number, day: number, kind: number) =>
  random(
    Math.imul(seed, 0x9e3779b1) ^ Math.imul(day, 0x85ebca6b) ^ (kind << 24),
  );

const localMidnight = (day: number) => day * DAY - UTC_OFFSET;

/** The night that ends on `day`. Undefined when the band was not worn: one night of every six. */
function night(
  seed: number,
  day: number,
  hrv: boolean,
): SleepSessionInput | undefined {
  if ((((day + seed) % 6) + 6) % 6 === 0) return undefined;
  const r = stream(seed, day, 1);
  const recordStart = localMidnight(day) + int(r, -75, 45) * MINUTE;
  const end = recordStart + int(r, 390, 490) * MINUTE;
  const segments: SleepSessionInput['segments'][number][] = [];
  let start = recordStart;
  const add = (stage: keyof typeof CODES, minutes: number) => {
    const until = Math.min(end, start + minutes * MINUTE);
    if (until > start)
      segments.push({
        start,
        end: until,
        stage: stage satisfies SleepStage,
        code: CODES[stage],
      });
    start = until;
  };
  // Cycles of about 90 minutes: less deep sleep and more REM towards the morning.
  for (let cycle = 0; start < end; cycle++) {
    add('light', int(r, 20, 35));
    add('deep', Math.max(5, int(r, 30, 45) - cycle * 10));
    add('light', int(r, 10, 20));
    add('rem', int(r, 8, 15) + cycle * 5);
    if (r() < 0.5) add('awake', int(r, 1, 6));
  }
  const avgHrv = int(r, 38, 62);
  return {
    recordStart,
    recordEnd: end,
    timezone: TIMEZONE,
    summary: {
      sleepScore: int(r, 65, 92),
      avgHeartRate: int(r, 50, 58),
      avgOxygenSaturation: int(r, 94, 98),
      avgBreathRate: int(r, 130, 165) / 10,
      ...(hrv ? { avgHrv, minHrvBaseline: 40, maxHrvBaseline: 60 } : {}),
    },
    segments,
  };
}

interface Activity {
  from: number;
  to: number;
  steps: number;
  heartRate: number;
}

/** Walks on every day and a run every third one. Minutes of the local day. */
function activities(seed: number, day: number): Activity[] {
  const r = stream(seed, day, 2);
  const walks = [8 * 60 + 30, 13 * 60, 16 * 60].map(base => {
    const from = base + int(r, 0, 60);
    return {
      from,
      to: from + int(r, 10, 35),
      steps: int(r, 85, 110),
      heartRate: int(r, 92, 108),
    };
  });
  if ((((day + seed) % 3) + 3) % 3 !== 1) return walks;
  const from = 18 * 60 + int(r, 0, 30);
  return [
    ...walks,
    {
      from,
      to: from + int(r, 30, 50),
      steps: int(r, 150, 168),
      heartRate: int(r, 138, 156),
    },
  ];
}

export function simulate({
  seed,
  until,
  days,
  hrv = true,
}: SimulatorOptions): Simulation {
  const today = Math.floor((until + UTC_OFFSET) / DAY);
  const samples: StepSample[] = [];
  const nights: SleepSessionInput[] = [];
  const workouts: WorkoutTotals[] = [];
  for (let day = today - days + 1; day <= today; day++) {
    const last = night(seed, day, hrv);
    const next = night(seed, day + 1, hrv);
    if (last && last.recordEnd <= until) nights.push(last);

    const r = stream(seed, day, 3);
    const active = activities(seed, day);
    const midnight = localMidnight(day);
    const charging = int(r, 20 * 60, 21 * 60);
    const charged = charging + int(r, 40, 70);
    const restingHeartRate = int(r, 54, 60);
    for (let minute = 0; minute < DAY / MINUTE; minute++) {
      // Always the same number of draws per minute: one change does not shift the rest of the day.
      const [a, b, c] = [r(), r(), r()];
      const timestamp = midnight + minute * MINUTE;
      if (timestamp + MINUTE > until) break; // the minute has not finished

      // Off the wrist: no sample at all, which is not the same as zeros.
      if (minute >= charging && minute < charged) continue;
      if (!last && minute < 7 * 60) continue;
      if (!next && minute >= 23 * 60) continue;

      const asleep = [last, next].some(
        n => n && timestamp >= n.recordStart && timestamp < n.recordEnd,
      );
      const activity = active.find(x => minute >= x.from && minute < x.to);
      let steps = 0;
      let heartRate = restingHeartRate + 14 + Math.round(a * 10);
      if (asleep) heartRate = restingHeartRate - 4 + Math.round(a * 6);
      else if (activity) {
        steps = activity.steps + Math.round((b - 0.5) * 12);
        heartRate = activity.heartRate + Math.round((a - 0.5) * 12);
      } else if (minute >= 7 * 60 && b < 0.12) steps = Math.ceil(c * 40);

      samples.push({
        timestamp,
        steps,
        heartRate,
        ...(asleep && minute % 30 === 0
          ? { spo2: 94 + Math.round(c * 4) }
          : {}),
        ...(minute === 12 * 60 ? { restingHeartRate } : {}),
        unknown: [],
      });
    }

    const run = active[3];
    if (run && midnight + run.to * MINUTE <= until) {
      const [startTime, endTime] = [run.from, run.to].map(m => midnight + m * MINUTE) as [number, number];
      const minutes = samples.filter(s => s.timestamp >= startTime && s.timestamp < endTime);
      const heart = minutes.map(s => s.heartRate!);
      workouts.push({
        number: day, // stable whatever the window
        startTime,
        endTime,
        duration: endTime - startTime,
        steps: minutes.reduce((sum, s) => sum + s.steps!, 0),
        minHeartRate: Math.min(...heart),
        maxHeartRate: Math.max(...heart),
      });
    }
  }
  return { samples, nights, workouts };
}

/** Stores it as the app stores a band reading, but always under the `simulator` source. */
export async function saveSimulation(
  db: SqlDatabase,
  deviceId: string,
  { samples, nights, workouts }: Simulation,
  until: number,
  now = until * 1000,
): Promise<void> {
  await saveStepSamples(db, deviceId, samples, until, now, SIMULATOR_SOURCE);
  for (const n of nights)
    await saveSleepSession(db, deviceId, n, now, SIMULATOR_SOURCE);
  await saveWorkouts(db, deviceId, workouts, until, now, SIMULATOR_SOURCE);
}
