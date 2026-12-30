// Local days and weeks, in the phone's zone. Built from the date's parts, so a daylight saving change never moves a
// midnight the way adding 24 h would.

/** Local midnight `n` days from the day of `t` (n may be negative or 0). */
export const addDays = (t: number, n: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
};
/** Local midnight of the day of `t`. */
export const dayStart = (t: number) => addDays(t, 0);
/** Local midnight of the Monday of the week of `t`. */
export const weekStart = (t: number) => addDays(t, -((new Date(t).getDay() + 6) % 7));

const pad = (n: number) => String(n).padStart(2, '0');
/** "2026-12-30", in the phone's zone. */
export const localDate = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
