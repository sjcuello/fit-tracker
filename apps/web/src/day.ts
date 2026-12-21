// Pure calculations of the day view. Instants are epoch milliseconds; a date is 'YYYY-MM-DD' in
// the time zone of the user, which may not be the one of the browser.

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
/** Longest silence drawn as a continuous line. */
export const MAX_SILENCE = 5 * MINUTE;

export interface Point {
  at: number;
  value: number;
}

export const localDate = (at: number, timeZone: string): string =>
  new Date(at).toLocaleDateString('sv-SE', { timeZone });

export const localTime = (at: number, timeZone: string): string =>
  new Date(at).toLocaleTimeString('es-AR', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

/** Day and time in the zone, as 30/11/2026 23:30. */
export const localDateTime = (at: number, timeZone: string): string =>
  `${new Date(at).toLocaleDateString('es-AR', { timeZone })} ${localTime(at, timeZone)}`;

export const addDays = (date: string, days: number): string =>
  new Date(Date.parse(date) + days * 24 * HOUR).toISOString().slice(0, 10);

/** First minute of a date. A search, because midnight may not exist on a daylight saving change. */
function startOfDay(date: string, timeZone: string): number {
  const utc = Date.parse(date);
  let before = utc - 16 * HOUR;
  let after = utc + 16 * HOUR;
  while (after - before > MINUTE) {
    const middle = before + Math.floor((after - before) / 2 / MINUTE) * MINUTE;
    if (localDate(middle, timeZone) < date) before = middle;
    else after = middle;
  }
  return after;
}

/** [from, to): 23 or 25 hours long when the clocks change. */
export const dayRange = (date: string, timeZone: string) => ({
  from: startOfDay(date, timeZone),
  to: startOfDay(addDays(date, 1), timeZone),
});

/** Runs of points without a silence longer than MAX_SILENCE. Points come in order. */
export function runs(points: readonly Point[]): Point[][] {
  const result: Point[][] = [];
  for (const point of points) {
    const last = result.at(-1)?.at(-1);
    if (last && point.at - last.at <= MAX_SILENCE) result.at(-1)!.push(point);
    else result.push([point]);
  }
  return result;
}

/** Stretches without data in [from, to), the edges included. */
export function gaps(
  points: readonly Point[],
  from: number,
  to: number,
): { from: number; to: number }[] {
  const result = [];
  let end = from;
  for (const run of runs(points)) {
    if (run[0]!.at - end >= MAX_SILENCE)
      result.push({ from: end, to: run[0]!.at });
    end = run.at(-1)!.at + MINUTE;
  }
  if (to - end >= MAX_SILENCE) result.push({ from: end, to });
  return result;
}

export interface Summary {
  /** Measured minutes. */
  minutes: number;
  sum: number;
  min: number;
  max: number;
  average: number;
}

/** Undefined without points: no data is not a 0. */
export function summarize(points: readonly Point[]): Summary | undefined {
  if (points.length === 0) return undefined;
  const values = points.map(p => p.value);
  const sum = values.reduce((a, b) => a + b, 0);
  return {
    minutes: values.length,
    sum,
    min: Math.min(...values),
    max: Math.max(...values),
    average: sum / values.length,
  };
}

export interface Hour {
  start: number;
  summary?: Summary;
}

/** One entry per hour of the day, measured or not. */
export function hourly(
  points: readonly Point[],
  from: number,
  to: number,
): Hour[] {
  const hours: Point[][] = Array.from(
    { length: Math.ceil((to - from) / HOUR) },
    () => [],
  );
  for (const p of points) hours[Math.floor((p.at - from) / HOUR)]?.push(p);
  return hours.map((own, i) => ({
    start: from + i * HOUR,
    summary: summarize(own),
  }));
}

/**
 * Hours of [from, to) begun before `until` with at least one point, and how many have begun. The
 * band does not measure heart rate every minute: an hour with one value was worn, one without is a gap.
 */
export function coverage(
  points: readonly Point[],
  from: number,
  to: number,
  until: number,
): { hours: number; of: number } {
  const begun = hourly(points, from, to).filter(h => h.start < until);
  return { hours: begun.filter(h => h.summary).length, of: begun.length };
}

/** Round axis values that cover [min, max], about four steps. */
export function ticks(min: number, max: number): number[] {
  const rough = Math.max(max - min, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    [1, 2, 5, 10].find(m => m * power >= rough)! * power,
  );
  const first = Math.floor(min / step);
  const last = Math.max(first + 1, Math.ceil(max / step));
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}
