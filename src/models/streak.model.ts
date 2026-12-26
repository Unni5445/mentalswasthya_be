import mongoose, { Document, Schema } from 'mongoose';
import { toDay, Vacation } from '../utils/vacation';
import { checkMissedDays, daysBetween, keepActiveFreezes } from '../utils/streakDays';

export interface IStreak extends Document {
  user: mongoose.Types.ObjectId;
  currentStreak: number;
  longestStreak: number;
  totalSessionsCompleted: number;
  lastSessionDate: Date | null;
  freezesUsed: string[];
  milestones: Array<{
    streak: number;
    achievedAt: Date;
  }>;
  recordSession(sessionDate: Date, weeklyOff?: string[], vacations?: Vacation[]): void;
}

const streakSchema = new Schema<IStreak>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },

    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    totalSessionsCompleted: { type: Number, default: 0 },

    lastSessionDate: { type: Date, default: null },

    // Missed days ("YYYY-MM-DD") a streak freeze was used for in the last couple of weeks
    freezesUsed: { type: [String], default: [] },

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

  if (!this.lastSessionDate) {
    this.currentStreak = 1; // first session
  } else {
    const diffDays = daysBetween(toDay(this.lastSessionDate), today);

    // Same day: the streak doesn't change
    if (diffDays > 0) {
      const { broken, freezesUsed } = checkMissedDays(this.lastSessionDate, today, weeklyOff, vacations, this.freezesUsed);
      this.currentStreak = broken ? 1 : this.currentStreak + 1;
      this.freezesUsed = keepActiveFreezes(freezesUsed, today);
    }
  }

  if (this.currentStreak > this.longestStreak) {
    this.longestStreak = this.currentStreak;
  }

  this.totalSessionsCompleted += 1;
  this.lastSessionDate = sessionDate;
};

const Streak = mongoose.model<IStreak>('Streak', streakSchema);
export default Streak;
