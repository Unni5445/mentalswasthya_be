// Streak freezes: a missed day uses one automatically, so the streak survives.
// A full week of practice earns one: 6 days in a row with one rest day a week, 5 with two.
// At most this many can be held at once, and at most this many are given in any window of this many days.
export const STREAK_FREEZES = 2;
export const STREAK_FREEZE_WINDOW_DAYS = 15;

export const STREAK_MILESTONES = [7, 30, 90, 365]; // days in a row
// Completed sessions, the same steps and names as the app's Achievements page
export const SESSION_MILESTONES: Record<number, string> = { 1: 'Bronze', 5: 'Silver', 10: 'Gold', 20: 'Platinum', 50: 'Diamond' };
