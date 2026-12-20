// Pure calculations of one night. Instants are epoch milliseconds.

import type { SleepNight } from '@fit-tracker/contracts';

import { MINUTE } from './day.ts';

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
