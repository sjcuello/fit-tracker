// Pure calculations of one night. Instants are epoch milliseconds.

import type { SleepNight } from '@fit-tracker/contracts';

import { addDays, localDate, MINUTE } from './day.ts';

export type Stage = SleepNight['segments'][number]['stage'];

/** Top to bottom in the chart. The last two are shown only when the night has them. */
export const STAGES: { stage: Stage; label: string; optional?: true }[] = [
  { stage: 'awake', label: 'Despierto' },
  { stage: 'rem', label: 'REM' },
  { stage: 'light', label: 'Ligero' },
  { stage: 'deep', label: 'Profundo' },
  { stage: 'nap', label: 'Siesta', optional: true },
  { stage: 'unknown', label: 'Etapa desconocida', optional: true },
];

/** A stretch of the night; without a stage, nothing was measured in it. */
export interface Piece {
  from: number;
  to: number;
  stage?: Stage;
}

/** The whole night in order, the stretches without a stage included. Empty without stages. */
export function pieces(night: SleepNight): Piece[] {
  if (night.segments.length === 0) return [];
  const result: Piece[] = [];
  let end = Date.parse(night.startAt);
  const gapUntil = (at: number) => {
    if (at > end) result.push({ from: end, to: at });
  };
  for (const segment of night.segments) {
    const from = Date.parse(segment.startAt);
    const to = Date.parse(segment.endAt);
    gapUntil(from);
    result.push({ from, to, stage: segment.stage });
    end = Math.max(end, to);
  }
  gapUntil(Date.parse(night.endAt));
  return result;
}

/** The parts of stages the band sent before the session began or after it ended: the session keeps its own times. */
export function outsideSession(all: readonly Piece[], night: SleepNight): Piece[] {
  const start = Date.parse(night.startAt);
  const end = Date.parse(night.endAt);
  return all.flatMap(p => [
    ...(p.from < start ? [{ ...p, to: Math.min(p.to, start) }] : []),
    ...(p.to > end ? [{ ...p, from: Math.max(p.from, end) }] : []),
  ]);
}

/** Milliseconds in a stage, or without one. Undefined when there is none. */
export function total(
  all: readonly Piece[],
  stage: Stage | undefined,
): number | undefined {
  const own = all.filter(p => p.stage === stage);
  if (own.length === 0) return undefined;
  return own.reduce((sum, p) => sum + p.to - p.from, 0);
}

export function duration(ms: number): string {
  const minutes = Math.round(ms / MINUTE);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

/** The night of the day summary: the longest session that ended that day, so a nap does not hide it. */
export function mainNight(
  nights: readonly SleepNight[],
): SleepNight | undefined {
  const length = (n: SleepNight) =>
    Date.parse(n.endAt) - Date.parse(n.startAt);
  return nights.toSorted((a, b) => length(b) - length(a))[0];
}

/** Days of the baseline, the chosen one included, and the nights it needs before it means anything. */
export const BASELINE_DAYS = 28;
export const BASELINE_MIN_NIGHTS = 7;

export interface Baseline {
  /** Nights of the window that have the value; a night without it is skipped, never a 0. */
  count: number;
  /** Undefined below BASELINE_MIN_NIGHTS. */
  median?: number;
  /** The most recent night of the window, with its value when it has one. */
  last?: { date: string; value?: number };
}

/**
 * Median of one value of the nights that end in the BASELINE_DAYS up to `date`. One night per
 * day, the main one, so a nap does not count as another night.
 */
export function baseline(
  nights: readonly SleepNight[],
  date: string,
  timeZone: string,
  value: (night: SleepNight) => number | undefined,
): Baseline {
  const first = addDays(date, 1 - BASELINE_DAYS);
  const byDay = new Map<string, SleepNight[]>();
  for (const night of nights) {
    const day = localDate(Date.parse(night.endAt), timeZone);
    if (day >= first && day <= date)
      byDay.set(day, [...(byDay.get(day) ?? []), night]);
  }
  const days = [...byDay.keys()].toSorted();
  const main = days.map(day => mainNight(byDay.get(day)!)!);
  const values = main
    .map(value)
    .filter(v => v !== undefined)
    .toSorted((a, b) => a - b);
  const lastDay = days.at(-1);
  const lastNight = main.at(-1);
  const half = Math.floor(values.length / 2);
  return {
    count: values.length,
    median:
      values.length < BASELINE_MIN_NIGHTS
        ? undefined
        : values.length % 2
          ? values[half]
          : (values[half - 1]! + values[half]!) / 2,
    last:
      lastDay === undefined || !lastNight
        ? undefined
        : { date: lastDay, value: value(lastNight) },
  };
}
