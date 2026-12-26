import { STREAK_FREEZES, STREAK_FREEZE_WINDOW_DAYS } from '../config/streak';
import { countDays, isExcusedDay, shiftDay, toDay, Vacation } from './vacation';

// Freezes that still count against the allowance on this day
const activeFreezes = (used: string[], day: string) =>
  used.filter((d) => d <= day && d > shiftDay(day, -STREAK_FREEZE_WINDOW_DAYS));

// Goes through the days between the last session and `day` (neither included). Rest days and vacation are excused,
// any other missed day needs a freeze. Freezes are only spent when they save the streak.
export const checkMissedDays = (
  lastSession: Date,
  day: string,
  weeklyOff: string[],
  vacations: Vacation[] = [],
  freezesUsed: string[] = []
): { broken: boolean; freezesUsed: string[] } => {
  const used = [...freezesUsed];
  for (let d = shiftDay(toDay(lastSession), 1); d < day; d = shiftDay(d, 1)) {
    if (isExcusedDay(d, weeklyOff, vacations)) continue;
    if (activeFreezes(used, d).length >= STREAK_FREEZES) return { broken: true, freezesUsed: [...freezesUsed] };
    used.push(d);
  }
  return { broken: false, freezesUsed: used };
};

// Drops the ones that have come back, so the saved list stays short
export const keepActiveFreezes = activeFreezes;

// What the dashboard shows
export const getFreezeInfo = (freezesUsed: string[], day: string) => {
  const active = activeFreezes(freezesUsed, day).sort();
  return {
    freezesAvailable: Math.max(0, STREAK_FREEZES - active.length),
    freezeLimit: STREAK_FREEZES,
    nextFreezeOn: active.length ? shiftDay(active[0], STREAK_FREEZE_WINDOW_DAYS) : null,
  };
};

export const daysBetween = (from: string, to: string) => countDays(from, to) - 1;
