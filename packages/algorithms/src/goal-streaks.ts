// Goal streaks in Historial (openspec/changes/history-goal-streaks): a day without data pauses a streak (absent is not
// 0), today never breaks it, and days before the first known goal do not count.

export type GoalDay = 'met' | 'missed' | 'absent' | 'pending' | 'unknown';

export interface GoalChange {
  value: number;
  /** Unix milliseconds. */
  at: number;
}

/** The goal in force at `end` (the end of a local day): the last one set before it. */
export function goalAt(history: readonly GoalChange[], end: number): number | undefined {
  let last: GoalChange | undefined;
  for (const g of history) if (g.at < end && (!last || g.at >= last.at)) last = g;
  return last?.value;
}

/** Days oldest first; the last one may be today, which counts when met and is otherwise still pending. */
export function goalStreaks(days: readonly { value?: number; goal?: number; today?: boolean }[]): {
  days: GoalDay[];
  current: number;
  best: number;
} {
  let current = 0;
  let best = 0;
  const statuses = days.map(({ value, goal, today }): GoalDay => {
    if (goal === undefined) return 'unknown';
    if (value !== undefined && value >= goal) {
      best = Math.max(best, ++current);
      return 'met';
    }
    if (today) return 'pending';
    if (value === undefined) return 'absent';
    current = 0;
    return 'missed';
  });
  return { days: statuses, current, best };
}
