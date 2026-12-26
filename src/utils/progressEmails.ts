// Emails about a user's own progress: welcome, streak freezes and milestones. Plain, short, one button.

const esc = (v: string) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
const freezes = (n: number) => `${n} streak freeze${n === 1 ? '' : 's'}`;

export type ProgressNote = { type: 'streak_milestone' | 'streak_freeze'; title: string; body: string };

const layout = (name: string, heading: string, paragraphs: string[], button: { label: string; path: string }) => {
  const url = `${process.env.FRONTEND_URL || 'https://mentalswasthya.com'}${button.path}`;
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 32px; background: #ffffff; border-radius: 16px; border: 1px solid #e5e7eb;">
      <div style="text-align: center; margin-bottom: 24px;">
        <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.16em; color: #5f7a4a; font-weight: 800; display: block; margin-bottom: 6px;">Mental Swasthya</span>
        <h2 style="color: #0a331c; font-size: 24px; margin: 0;">${esc(heading)}</h2>
      </div>
      <p style="color: #374151; font-size: 15px; line-height: 1.6;">Hi ${esc(name || 'there')},</p>
      ${paragraphs.map((p) => `<p style="color: #374151; font-size: 15px; line-height: 1.6;">${esc(p)}</p>`).join('\n      ')}
      <div style="margin: 28px 0; text-align: center;">
        <a href="${url}" style="background-color: #0a331c; color: #ffffff; padding: 15px 32px; text-decoration: none; border-radius: 14px; font-weight: 700; font-size: 15px; display: inline-block;">${esc(button.label)}</a>
      </div>
      <p style="color: #374151; font-size: 15px; line-height: 1.6; margin-bottom: 4px;">Take care,</p>
      <p style="color: #0a331c; font-size: 15px; font-weight: 700; margin-top: 0;">The Mental Swasthya Team</p>
    </div>`;
};

export const buildWelcomeEmail = (name: string) => ({
  subject: 'Welcome to Mental Swasthya 🌿',
  html: layout(
    name,
    'Your account is ready 🌿',
    [
      'Thank you for registering with Mental Swasthya. Your email is verified and your account is ready to use.',
      'Begin with a daily intention, then try guided breathing, meditation and affirmations. A few minutes a day is enough.',
      'Breathe or meditate in silence each day to build a streak. A full week earns a streak freeze, which protects your streak if you miss a day.',
    ],
    { label: 'Open Mental Swasthya', path: '/app' }
  ),
});

export const freezeEarnedNote = (streak: number, held: number): ProgressNote => ({
  type: 'streak_freeze',
  title: 'You earned a streak freeze ❄️',
  body: `You practised for ${days(streak)} in a row and earned a streak freeze. You now have ${freezes(held)}. If you miss a day, one is used automatically and your streak continues.`,
});

export const streakMilestoneNote = (streak: number): ProgressNote => ({
  type: 'streak_milestone',
  title: `${streak}-day streak reached 🔥`,
  body: `You have practised for ${days(streak)} in a row. Well done for showing up for your mind.`,
});

export const sessionMilestoneNote = (sessions: number, level: string): ProgressNote => ({
  type: 'streak_milestone',
  title: `${level} milestone achieved 🏅`,
  body: `You have completed ${sessions} session${sessions === 1 ? '' : 's'} and reached the ${level} milestone. See it on your Achievements page.`,
});

const dayName = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

export const freezeUsedNote = (frozen: string[], streak: number, held: number): ProgressNote => ({
  type: 'streak_freeze',
  title: `A streak freeze saved your ${streak}-day streak ❄️`,
  body: `You missed ${frozen.map(dayName).join(' and ')}, so we used ${freezes(frozen.length)} for you and your ${streak}-day streak is safe. ${
    held ? `You have ${freezes(held)} left.` : 'You have no streak freezes left, so practise today to keep your streak going.'
  }`,
});

// Several things reached in one session go out as one email
export const buildProgressEmail = (name: string, notes: ProgressNote[], button: { label: string; path: string }) => ({
  subject: notes[0].title,
  html: layout(name, notes.length > 1 ? 'Great progress today 🌿' : notes[0].title, notes.map((n) => n.body), button),
});
