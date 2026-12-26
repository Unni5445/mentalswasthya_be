import mongoose, { Document, Schema } from 'mongoose';
import { toDay, Vacation } from '../utils/vacation';
import { checkMissedDays, daysBetween, earnsFreeze, heldFreezes, recentDays } from '../utils/streakDays';

export interface IStreak extends Document {
  user: mongoose.Types.ObjectId;
  currentStreak: number;
  longestStreak: number;
  totalSessionsCompleted: number;
  lastSessionDate: Date | null;
  freezes?: number;
  freezesUsed: string[];
  freezesEarned: string[];
  freezeCheckedOn?: string;
  milestones: Array<{
    streak: number;
    achievedAt: Date;
  }>;
  recordSession(sessionDate: Date, weeklyOff?: string[], vacations?: Vacation[]): { freezeEarned: boolean };
}

const streakSchema = new Schema<IStreak>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },

    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    totalSessionsCompleted: { type: Number, default: 0 },

    lastSessionDate: { type: Date, default: null },

    freezes: { type: Number }, // held now; no default, so streaks from before freezes existed can be told apart
    // Days ("YYYY-MM-DD") of the last couple of weeks: missed days a freeze was used for, and days one was earned
    freezesUsed: { type: [String], default: [] },
    freezesEarned: { type: [String], default: [] },
    freezeCheckedOn: { type: String }, // last day the "a freeze was used" email was looked at

    milestones: [
      {
        streak: { type: Number },
        achievedAt: { type: Date },
      },
    ],
  },
  { timestamps: true }
);

// Call after every completed BreathingSession
streakSchema.methods.recordSession = function (sessionDate: Date, weeklyOff: string[] = ['SUN'], vacations: Vacation[] = []) {
  const today = toDay(sessionDate);
  const held = heldFreezes(this, weeklyOff);
  let freezeEarned = false;

  if (!this.lastSessionDate) {
    this.currentStreak = 1; // first session
    this.freezes = held;
  } else {
    const diffDays = daysBetween(toDay(this.lastSessionDate), today);

    // Same day: the streak doesn't change
    if (diffDays > 0) {
      const { broken, frozen } = checkMissedDays(this.lastSessionDate, today, weeklyOff, vacations, held);
      this.currentStreak = broken ? 1 : this.currentStreak + 1;
      this.freezes = held - frozen.length;
      this.freezesUsed = recentDays([...this.freezesUsed, ...frozen], today);
      freezeEarned = earnsFreeze(this.currentStreak, this.freezes, this.freezesEarned, today, weeklyOff);
      if (freezeEarned) {
        this.freezes += 1;
        this.freezesEarned = [...recentDays(this.freezesEarned, today), today];
      }
    }
  }

  if (this.currentStreak > this.longestStreak) {
    this.longestStreak = this.currentStreak;
  }

  this.totalSessionsCompleted += 1;
  this.lastSessionDate = sessionDate;
  return { freezeEarned };
};

const Streak = mongoose.model<IStreak>('Streak', streakSchema);
export default Streak;
