import { STREAK_FREEZES, STREAK_FREEZE_WINDOW_DAYS } from '../config/streak';
import { countDays, isExcusedDay, shiftDay, toDay, Vacation } from './vacation';

export const daysBetween = (from: string, to: string) => countDays(from, to) - 1;

// Days in a row that earn a freeze: a full week without the rest days
export const daysToEarnFreeze = (weeklyOff: string[]) => Math.min(6, Math.max(5, 7 - new Set(weeklyOff).size));

// The ones from the last couple of weeks, which are all that is worth keeping
export const recentDays = (days: string[] = [], today: string) =>
  days.filter((d) => d <= today && d > shiftDay(today, -STREAK_FREEZE_WINDOW_DAYS));

// Freezes the user holds. Streaks from before freezes existed get what their current streak would have earned.
export const heldFreezes = (streak: any, weeklyOff: string[]): number =>
  streak?.freezes ?? Math.min(STREAK_FREEZES, Math.floor((streak?.currentStreak || 0) / daysToEarnFreeze(weeklyOff)));

export const earnsFreeze = (currentStreak: number, held: number, earned: string[], day: string, weeklyOff: string[]) =>
  currentStreak > 0 &&
  currentStreak % daysToEarnFreeze(weeklyOff) === 0 &&
  held < STREAK_FREEZES &&
  recentDays(earned, day).length < STREAK_FREEZES;

// Goes through the days between the last session and `day` (neither included). Rest days and vacation are excused,
// any other missed day needs a freeze. Freezes are only spent when they save the streak.
export const checkMissedDays = (
  lastSession: Date,
  day: string,
  weeklyOff: string[],
  vacations: Vacation[] = [],
  held = 0
): { broken: boolean; frozen: string[] } => {
  const frozen: string[] = [];
  for (let d = shiftDay(toDay(lastSession), 1); d < day; d = shiftDay(d, 1)) {
    if (isExcusedDay(d, weeklyOff, vacations)) continue;
    if (frozen.length >= held) return { broken: true, frozen: [] };
    frozen.push(d);
  }
  return { broken: false, frozen };
};

// How many more days of practice bring the next freeze, or null while the user already holds the most
export const daysToNextFreeze = (streak: any, currentStreak: number, held: number, today: string, weeklyOff: string[]) => {
  if (held >= STREAK_FREEZES) return null;
  const practisedToday = !!streak?.lastSessionDate && toDay(streak.lastSessionDate) === today;
  for (let n = 1; n <= 30; n++) {
    if (earnsFreeze(currentStreak + n, held, streak?.freezesEarned, shiftDay(today, practisedToday ? n : n - 1), weeklyOff)) return n;
  }
  return null;
};
