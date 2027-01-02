import { Streak, User, BreathingSession, Notification } from '../models';
import sendEmail from '../utils/sendEmail';
import { getToday, isVacationDay, shiftDay, Vacation } from '../utils/vacation';
import { checkMissedDays, daysToNextFreeze, heldFreezes } from '../utils/streakDays';
import { SESSION_MILESTONES, STREAK_FREEZES, STREAK_MILESTONES } from '../config/streak';
import {
  buildProgressEmail, freezeEarnedNote, freezeUsedNote, ProgressNote, sessionMilestoneNote, streakMilestoneNote,
} from '../utils/progressEmails';

// The streak as it stands today, with the freezes that missed days since the last session have used up.
// Nothing is saved here: the next session does that.
export const getStreakToday = (streak: any, weeklyOff: string[] = ['SUN'], vacations: Vacation[] = []) => {
  const held = heldFreezes(streak, weeklyOff);
  if (!streak?.lastSessionDate || streak.currentStreak <= 0) return { currentStreak: 0, freezes: held, frozen: [] as string[] };

  const { broken, frozen } = checkMissedDays(streak.lastSessionDate, getToday(), weeklyOff, vacations, held);
  return { currentStreak: broken ? 0 : streak.currentStreak, freezes: held - frozen.length, frozen };
};

// Shows the news in the app's bell and emails it. People who turned streak reminders off only get the bell.
const notifyProgress = async (user: any, notes: ProgressNote[], button: { label: string; path: string }) => {
  if (!user || !notes.length) return;
  try {
    const wantsEmail = !!user.email && user.isActive !== false && user.streakReminderEnabled !== false;
    const email = buildProgressEmail(user.name, notes, button);
    const sent = wantsEmail ? await sendEmail(user.email, email.subject, email.html) : null;
    await Notification.insertMany(
      notes.map((n) => ({
        user: user._id,
        ...n,
        channel: wantsEmail ? 'both' : 'in_app',
        emailStatus: !wantsEmail ? 'skipped' : sent ? 'sent' : 'failed',
        emailSentAt: sent ? new Date() : null,
      }))
    );
  } catch (err) {
    console.error('[Progress Email Error]', err); // never worth failing the session for
  }
};

// newSession: false when the same session is reported a second time, so its milestone isn't celebrated twice
export const recordSession = async (userId: any, sessionDate?: Date | null, newSession = true) => {
  const date = sessionDate || new Date();
  let streak = await Streak.findOne({ user: userId });

  if (!streak) {
    streak = new Streak({ user: userId });
  }

  const user = await User.findById(userId).select('name email isActive streakReminderEnabled weeklyOff vacations');
  const weeklyOff = user?.weeklyOff?.length ? user.weeklyOff : ['SUN'];
  const notes: ProgressNote[] = [];

  // Use the method defined in the model with user's rest day and vacation settings
  const { freezeEarned } = streak.recordSession(date, weeklyOff, user?.vacations);

  if (STREAK_MILESTONES.includes(streak.currentStreak)) {
    const alreadyAchieved = streak.milestones.some(m => m.streak === streak!.currentStreak);
    if (!alreadyAchieved) {
      streak.milestones.push({
        streak: streak.currentStreak,
        achievedAt: date
      });
      notes.push(streakMilestoneNote(streak.currentStreak));
    }
  }

  await streak.save();

  if (newSession) {
    const sessions = await BreathingSession.countDocuments({ user: userId, isCompleted: true });
    if (SESSION_MILESTONES[sessions]) notes.push(sessionMilestoneNote(sessions, SESSION_MILESTONES[sessions]));
  }
  if (freezeEarned) notes.push(freezeEarnedNote(streak.currentStreak, streak.freezes || 0));
  notifyProgress(user, notes, { label: 'See your achievements', path: '/app/achievements' }); // in the background: email can be slow
  return streak;
};

export const getStreak = async (userId: any) => {
  let streak = await Streak.findOne({ user: userId });
  if (!streak) {
    streak = await Streak.create({ user: userId });
  }

  const user = await User.findById(userId).select('weeklyOff vacations createdAt');
  const weeklyOff = user?.weeklyOff?.length ? user.weeklyOff : ['SUN'];

  const { currentStreak: effectiveStreak, freezes } = getStreakToday(streak, weeklyOff, user?.vacations);

  return {
    ...streak.toObject(),
    currentStreak: effectiveStreak,
    freezesAvailable: freezes,
    freezeLimit: STREAK_FREEZES,
    daysToNextFreeze: daysToNextFreeze(streak, effectiveStreak, freezes, getToday(), weeklyOff),
    // For the dashboard's usage chart: past and planned vacations, and the day before which nothing was "missed"
    vacations: (user?.vacations || []).map(({ from, to }) => ({ from, to })),
    memberSince: (user as any)?.createdAt || null,
  };
};

// Tells people a freeze was used for a day they missed. Each streak is looked at once a day, from 9 in the morning,
// so nobody is woken by it and it still goes out if the server was asleep earlier.
export const sendFreezeUsedEmails = async () => {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: process.env.CRON_TIMEZONE || 'Asia/Kolkata', hour: '2-digit', hour12: false }).format(new Date())
  );
  if (hour < 9 || hour >= 21) return { count: 0 };

  const today = getToday();
  const yesterday = shiftDay(today, -1);
  let count = 0;
  for (const { _id } of await Streak.find({ currentStreak: { $gt: 0 }, freezeCheckedOn: { $ne: today } }).select('_id')) {
    try {
      // Claimed first, and the old value read back, so two runs at once can't both send
      const streak = await Streak.findOneAndUpdate({ _id, freezeCheckedOn: { $ne: today } }, { freezeCheckedOn: today }, { new: false });
      if (!streak) continue;
      const user = await User.findOne({ _id: streak.user, isActive: true, isEmailVerified: true }).select(
        'name email isActive streakReminderEnabled weeklyOff vacations'
      );
      if (!user) continue;

      const weeklyOff = user.weeklyOff?.length ? user.weeklyOff : ['SUN'];
      const { currentStreak, freezes, frozen } = getStreakToday(streak, weeklyOff, user.vacations);
      // Days since the last look; the first time only yesterday, so nothing old is announced
      const since = streak.freezeCheckedOn || yesterday;
      const news = [...streak.freezesUsed, ...frozen].filter((d) => d >= since && d <= yesterday);
      if (!currentStreak || !news.length) continue;
      await notifyProgress(user, [freezeUsedNote(news, currentStreak, freezes)], { label: 'Continue your streak', path: '/app/meditation' });
      count++;
    } catch (err) {
      console.error(`[Streak Freeze Email Error] Streak: ${_id}:`, err);
    }
  }
  return { count };
};

const REMINDER_GRACE_MINUTES = 10;
// If the server was asleep or restarting at the chosen time, the reminder still goes out up to this much later
const REMINDER_CATCH_UP_MINUTES = 180;

// Reminder text for the time of day it is sent (hour in the configured timezone)
const getReminderWording = (hour: number) => {
  if (hour >= 4 && hour < 12) {
    return {
      part: 'morning',
      benefit: 'help you start the day calm, clear and focused',
      pause: 'Take a slow, deep breath before the rush of the day begins.',
      invite: "Whenever you're ready this morning",
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      part: 'afternoon',
      benefit: 'help you return to your day calm and refreshed',
      pause: 'Take a slow, deep breath and step away from the rush of the day.',
      invite: "Whenever you're ready this afternoon",
    };
  }
  return {
    part: 'evening',
    benefit: 'prepare you for deep, restorative sleep',
    pause: 'Take a slow, deep breath and step away from the rush of the day.',
    invite: "Whenever you're ready tonight",
  };
};

// matchTime: only users whose chosen reminder time has just arrived (used by the cron).
// Without it (manual trigger) every enabled user is considered.
export const sendStreakReminders = async (opts: { matchTime?: boolean } = {}) => {
  const tz = process.env.CRON_TIMEZONE || 'Asia/Kolkata';
  const nowInTz = new Date(new Date().toLocaleString('en-US', { timeZone: tz }));
  const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const todayDayCode = DAY_CODES[nowInTz.getDay()];

  // Current time of day in the configured timezone; start of "today" derived from it (not a fixed +05:30)
  const nowHM = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const [nowH, nowM] = nowHM.split(':').map(Number);
  const nowMin = (nowH % 24) * 60 + nowM;
  const startOfDay = new Date(new Date().setSeconds(0, 0) - nowMin * 60 * 1000);

  // Always read the user's current on/off + time from the database, so the latest change in their profile applies
  const users = await User.find({ isActive: true, isEmailVerified: true, streakReminderEnabled: { $ne: false } }).select('name email weeklyOff vacations streakReminderTime streakReminderUpdatedAt');
  const wording = getReminderWording(nowH % 24);
  const partTitle = wording.part.charAt(0).toUpperCase() + wording.part.slice(1);
  let sentCount = 0;
  let skippedOffCount = 0;
  let failedCount = 0;
  const today = getToday();

  for (const user of users) {
    try {
      if (opts.matchTime) {
        const [h, m] = (user.streakReminderTime || '21:00').split(':').map(Number);
        const userMin = h * 60 + m;
        // Due from the chosen minute, with time to catch up (the per-day check below stops repeats). A time picked
        // after it had already passed today only gets the short grace period, so saving "07:00" at 09:00 sends nothing.
        const dueAt = new Date(startOfDay.getTime() + userMin * 60 * 1000);
        const setAfterDue = !!user.streakReminderUpdatedAt && user.streakReminderUpdatedAt > dueAt;
        const windowMinutes = setAfterDue ? REMINDER_GRACE_MINUTES : REMINDER_CATCH_UP_MINUTES;
        if (nowMin < userMin || nowMin >= userMin + windowMinutes) continue;
      }

      const weeklyOff = user.weeklyOff?.length ? user.weeklyOff : ['SUN'];

      // Skip sending streak reminder if today is user's weekly off day
      if (weeklyOff.includes(todayDayCode)) {
        skippedOffCount++;
        continue;
      }

      // Vacation mode pauses reminders
      if (isVacationDay(today, user.vacations)) continue;

      // Check if user completed any breathing session today
      const sessionToday = await BreathingSession.findOne({
        user: user._id,
        isCompleted: true,
        completedAt: { $gte: startOfDay },
      });

      if (sessionToday) continue; // Already completed today!

      // Avoid duplicate reminder on the same day
      const alreadyNotified = await Notification.findOne({
        user: user._id,
        type: 'streak_reminder',
        // A change to the reminder settings made after an earlier send today allows a fresh reminder at the new time
        createdAt: {
          $gte: user.streakReminderUpdatedAt && user.streakReminderUpdatedAt > startOfDay ? user.streakReminderUpdatedAt : startOfDay,
        },
      });

      if (alreadyNotified) continue;

      const streak = await Streak.findOne({ user: user._id });
      const { currentStreak, freezes } = getStreakToday(streak, weeklyOff, user.vacations);
      const streakBox = currentStreak
        ? { over: 'Keep your', big: `${currentStreak}-Day`, under: 'streak alive! 🔥' }
        : { over: 'Start your', big: 'Day 1', under: 'of a new streak today! 🔥' };
      const freezeLine = !currentStreak
        ? ''
        : freezes
          ? `You have ${freezes} streak freeze${freezes === 1 ? '' : 's'}. If you miss a day, one is used automatically and your streak continues.`
          : 'You have no streak freezes right now, so a session today keeps your streak going.';

      const frontendUrl = process.env.FRONTEND_URL || 'https://mentalswasthya.com';
      const appUrl = `${frontendUrl}/app/meditation`;

      const subject = `Time for your ${wording.part} breathing session 🌿 • ${currentStreak ? `Keep your ${currentStreak}-day streak alive!` : 'Start a new streak today!'}`;

      const html = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px; background: #ffffff; border-radius: 16px; border: 1px solid #e5e7eb;">
          <div style="text-align: center; margin-bottom: 24px;">
            <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.16em; color: #7d9667; font-weight: 800; display: block; margin-bottom: 6px;">Mental Swasthya</span>
            <h2 style="color: #0a331c; font-size: 24px; margin: 0;">Your ${partTitle} Breathing Pause 🌿</h2>
          </div>

          <p style="color: #374151; font-size: 15px; line-height: 1.6;">Hi ${user.name || 'there'},</p>
          <p style="color: #374151; font-size: 15px; line-height: 1.6;">${wording.pause}</p>
          <p style="color: #374151; font-size: 15px; line-height: 1.6;">Even 2 to 3 minutes of paced breathing can reset your nervous system, release built-up tension, and ${wording.benefit}.</p>
          <p style="color: #374151; font-size: 15px; line-height: 1.6;">${wording.invite}, take a gentle pause to center yourself and keep your mindfulness practice going.</p>

          <div style="margin: 28px 0; padding: 22px; background: #f5faf2; border-radius: 16px; text-align: center; border: 1px solid #dbe6d6;">
            <div style="font-size: 13px; color: #526649; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; line-height: 1.4;">${streakBox.over}</div>
            <div style="font-size: 36px; font-weight: 900; color: #0a331c; margin: 4px 0; letter-spacing: -0.5px; line-height: 1.2;">${streakBox.big}</div>
            <div style="font-size: 16px; color: #2e4a28; font-weight: 700; text-transform: lowercase; letter-spacing: 0.04em; line-height: 1.4;">breathing & mindfulness</div>
            <div style="font-size: 14px; color: #526649; font-weight: 700; margin-top: 2px; line-height: 1.4;">${streakBox.under}</div>
          </div>

          ${freezeLine ? `<p style="color: #526649; font-size: 14px; line-height: 1.6; text-align: center; margin: 0;">❄️ ${freezeLine}</p>` : ''}

          <div style="margin: 32px 0 16px 0; text-align: center;">
            <a href="${appUrl}" style="background-color: #0a331c; color: #ffffff; padding: 15px 36px; text-decoration: none; border-radius: 14px; font-weight: 700; font-size: 15px; display: inline-block; box-shadow: 0 4px 14px rgba(10,51,28,0.22); letter-spacing: 0.01em;">
              Begin Breathing Session 🌿
            </a>
          </div>

          <p style="text-align: center; margin: 0 0 24px 0; font-size: 13px; color: #6b7280;">
            Or open directly in browser: <a href="${appUrl}" style="color: #0a331c; font-weight: 600; text-decoration: underline; word-break: break-all;">${appUrl}</a>
          </p>

          <p style="color: #374151; font-size: 15px; line-height: 1.6; margin-bottom: 4px;">Take care,</p>
          <p style="color: #0a331c; font-size: 15px; font-weight: 700; margin-top: 0;">The Mental Swasthya Team</p>

          <hr style="border: none; border-top: 1px solid #f3f4f6; margin: 24px 0;" />
          <div style="text-align: center; line-height: 1.6;">
            <p style="margin: 0; color: #8a9985; font-size: 12px; font-weight: 500;">Sent with care by</p>
            <p style="margin: 2px 0 0 0; color: #0a331c; font-size: 14px; font-weight: 800; letter-spacing: 0.02em;">Mental Swasthya</p>
          </div>
        </div>
      `;

      const sent = await sendEmail(user.email, subject, html); // null when the email could not be sent

      await Notification.create({
        user: user._id,
        type: 'streak_reminder',
        channel: 'email',
        title: subject,
        body: `${partTitle} breathing session reminder sent: ${currentStreak ? `${currentStreak}-day streak alive` : 'no streak at the moment'}.`,
        isRead: false,
        emailStatus: sent ? 'sent' : 'failed',
        emailSentAt: sent ? new Date() : null,
      });

      if (sent) sentCount++;
      else failedCount++;
    } catch (err) {
      console.error(`[Streak Reminder Error] User: ${user.email}:`, err);
    }
  }

  console.log(`[Streak Reminders] Dispatched ${sentCount} reminders (skipped ${skippedOffCount} on weekly off, ${failedCount} failed to send).`);
  return { count: sentCount, skippedOffCount, failedCount, message: `Dispatched ${sentCount} streak reminder emails (${skippedOffCount} skipped on weekly off).` };
};

