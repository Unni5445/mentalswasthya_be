import ErrorResponse from './errorResponse';
import { VACATION_DAYS_PER_YEAR, MAX_VACATION_SPAN_DAYS } from '../config/vacation';

// Dates are plain calendar days ("YYYY-MM-DD"), both ends included, so they compare and sort as text.
export type Vacation = { from: string; to: string };

const DAY_MS = 86400000;
const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const shiftDay = (day: string, by: number) => new Date(toMs(day) + by * DAY_MS).toISOString().slice(0, 10);
export const countDays = (from: string, to: string) => (to < from ? 0 : Math.round((toMs(to) - toMs(from)) / DAY_MS) + 1);

const isRealDay = (day: unknown): day is string =>
  typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(toMs(day)) && shiftDay(day, 0) === day;

// Calendar day in the app's timezone, the same one the reminders use, whatever timezone the server runs in
export const toDay = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.CRON_TIMEZONE || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(date));
export const getToday = () => toDay(new Date());

export const isVacationDay = (day: string, vacations: Vacation[] = []) =>
  vacations.some((v) => day >= v.from && day <= v.to);

// Is this day excused, so that missing it does not break a streak?
const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
export const isExcusedDay = (day: string, weeklyOff: string[], vacations: Vacation[] = []) =>
  weeklyOff.includes(DAY_CODES[new Date(toMs(day)).getUTCDay()]) || isVacationDay(day, vacations);

const daysInYear = (v: Vacation, year: number) =>
  countDays(v.from > `${year}-01-01` ? v.from : `${year}-01-01`, v.to < `${year}-12-31` ? v.to : `${year}-12-31`);

const split = (vacations: Vacation[] = [], today: string) => {
  const plain = vacations.map(({ from, to }) => ({ from, to }));
  return {
    past: plain.filter((v) => v.to < today), // finished: kept, because it still protects the streak and counts as used
    current: plain.find((v) => v.to >= today) || null, // running now or planned; there is at most one
  };
};

// What the profile page needs to show the card
export const getVacationInfo = (vacations: Vacation[] = []) => {
  const today = getToday();
  const { past, current } = split(vacations, today);
  const year = Number(today.slice(0, 4));
  return {
    enabled: !!current,
    from: current?.from || null,
    to: current?.to || null,
    started: !!current && current.from <= today,
    today,
    daysPerYear: VACATION_DAYS_PER_YEAR,
    // Days already taken in finished vacations, by year; the page adds the dates being chosen
    usedDays: Object.fromEntries([year, year + 1].map((y) => [y, past.reduce((n, v) => n + daysInYear(v, y), 0)])),
    // Finished vacations, latest first
    history: [...past]
      .sort((a, b) => (a.from < b.from ? 1 : -1))
      .map((v) => ({ ...v, days: countDays(v.from, v.to) })),
  };
};

// Works out the new list from what the user chose, or throws a message they can act on.
export const applyVacationChange = (vacations: Vacation[] = [], input: any): Vacation[] => {
  const today = getToday();
  const { past, current } = split(vacations, today);

  if (!input?.enabled) {
    // Turned off early: the days already taken stay protected, today and later no longer are
    return current && current.from < today ? [...past, { from: current.from, to: shiftDay(today, -1) }] : past;
  }

  const { from, to } = input;
  if (!isRealDay(from) || !isRealDay(to)) throw new ErrorResponse('Choose valid vacation dates', 400);
  if (current && current.from === from && current.to === to) return [...past, current]; // nothing changed

  if (to < from) throw new ErrorResponse('The vacation end date must be on or after the start date', 400);
  if (current && current.from < today) {
    if (from !== current.from) throw new ErrorResponse('Your vacation has already started, so only its end date can change', 400);
    if (to < today) throw new ErrorResponse('The vacation end date cannot be in the past', 400);
  } else if (from < today) {
    // Otherwise a missed day could be marked as vacation afterwards to bring back a broken streak
    throw new ErrorResponse('A vacation can start today or later', 400);
  }
  if (from > shiftDay(today, MAX_VACATION_SPAN_DAYS) || countDays(from, to) > MAX_VACATION_SPAN_DAYS) {
    throw new ErrorResponse('Choose vacation dates within the next year', 400);
  }

  const next = [...past, { from, to }];
  if (VACATION_DAYS_PER_YEAR !== null) {
    for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
      if (next.reduce((n, v) => n + daysInYear(v, y), 0) > VACATION_DAYS_PER_YEAR) {
        const left = Math.max(0, VACATION_DAYS_PER_YEAR - past.reduce((n, v) => n + daysInYear(v, y), 0));
        throw new ErrorResponse(`You have ${left} of ${VACATION_DAYS_PER_YEAR} vacation days available in ${y}. Choose fewer days.`, 400);
      }
    }
  }
  return next;
};
