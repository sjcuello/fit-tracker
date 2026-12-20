// Weeks and months of local dates ('YYYY-MM-DD'). A week is ISO: Monday to Sunday.

import { addDays } from './day.ts';

export type Period = 'week' | 'month';

const utc = (date: string) => new Date(Date.parse(date));
const iso = (at: Date) => at.toISOString().slice(0, 10);

/** [from, to) of the week or month that holds the date. */
export function periodRange(
  period: Period,
  date: string,
): { from: string; to: string } {
  if (period === 'week') {
    const from = addDays(date, -((utc(date).getUTCDay() + 6) % 7));
    return { from, to: addDays(from, 7) };
  }
  const from = `${date.slice(0, 7)}-01`;
  return { from, to: shiftPeriod('month', from, 1) };
}

/** The same place `steps` weeks or months away; a 31st becomes the last day of a shorter month. */
export function shiftPeriod(
  period: Period,
  date: string,
  steps: number,
): string {
  if (period === 'week') return addDays(date, 7 * steps);
  const d = utc(date);
  const last = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + steps + 1, 0),
  );
  return iso(
    new Date(
      Date.UTC(
        last.getUTCFullYear(),
        last.getUTCMonth(),
        Math.min(d.getUTCDate(), last.getUTCDate()),
      ),
    ),
  );
}

const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  utc(date).toLocaleDateString('es-AR', { timeZone: 'UTC', ...options });

export function periodTitle(period: Period, date: string): string {
  const { from, to } = periodRange(period, date);
  if (period === 'month') {
    const month = format(from, { month: 'long', year: 'numeric' });
    return month[0]!.toUpperCase() + month.slice(1);
  }
  const last = addDays(to, -1);
  const start = format(from, { day: 'numeric', month: 'long' });
  const end = format(last, { day: 'numeric', month: 'long', year: 'numeric' });
  return `Semana del ${start} al ${end}`;
}

/** "lun 15" in a table or an axis. */
export const shortDay = (date: string): string =>
  format(date, { weekday: 'short', day: 'numeric' });

/** "lunes 15 de diciembre" in a reading or a label. */
export const longDay = (date: string): string =>
  format(date, { weekday: 'long', day: 'numeric', month: 'long' });
