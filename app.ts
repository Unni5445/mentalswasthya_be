import express from "express";
import cors from "cors";
import path from "path";
import dotenv from "dotenv";
import helmet from "helmet";
import mongoose from "mongoose";
import cron from "node-cron";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import swaggerUi from 'swagger-ui-express';
import specs from './src/config/swagger';

import { pageNotFound } from "./src/middlewares/pageNotFound";
import errorHandler from "./src/middlewares/errorHandler";
import { apiKeyMiddleware } from "./src/middlewares/apiKey";

import authRoutes from "./src/routes/auth.routes";
import orgRoutes from "./src/routes/org.routes";
import breathingRoutes from "./src/routes/breathing.routes";
import notificationRoutes from "./src/routes/notification.routes";
import adminRoutes from "./src/routes/admin.routes";
import musicRoutes from "./src/routes/music.routes";
import affirmationRoutes from "./src/routes/affirmation.routes";
import meditationRoutes from "./src/routes/meditation.routes";
import supportRoutes from "./src/routes/support.routes";
import pricingRoutes from "./src/routes/pricing.routes";
import reviewRoutes from "./src/routes/review.routes";
import articleRoutes from "./src/routes/article.routes";
import userRoutes from "./src/routes/user.routes";
import subscriptionRoutes from "./src/routes/subscription.routes";
import { sendFreezeUsedEmails, sendStreakReminders } from "./src/services/streak.service";

dotenv.config();
const app = express();

// Security
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cookieParser());

const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",").map(o => o.trim()) || [];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow all in development
      if (process.env.NODE_ENV === 'development') {
        return callback(null, true);
      }
      
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

// Rate limiting
// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000,
//   max: 100,
//   standardHeaders: true,
//   legacyHeaders: false,
// });

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many auth attempts, try again later' },
});

// app.use(limiter);
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Public Routes
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// API Key check
app.use('/', apiKeyMiddleware);

// Routes
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/corporate", orgRoutes);
app.use("/api/breathing", breathingRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/saas", adminRoutes);
app.use("/api/music", musicRoutes);
app.use("/api/affirmation", affirmationRoutes);
app.use("/api/meditation", meditationRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/pricing", pricingRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/articles", articleRoutes);
app.use("/api/user", userRoutes);
app.use("/api/subscription", subscriptionRoutes);

// Streak reminders are per-user (profile -> Streak reminder), so by default check every minute and send to
// users whose chosen time has arrived. Setting STREAK_REMINDER_CRON keeps the old single run for everyone.
const customCron = !!process.env.STREAK_REMINDER_CRON;
let remindersRunning = false;
const runStreakReminders = async () => {
  if (remindersRunning) return; // a slow run must not overlap the next tick and send twice
  remindersRunning = true;
  try {
    const res = await sendStreakReminders({ matchTime: !customCron });
    if (customCron || res.count || res.failedCount) console.log("[Cron] Daily streak reminders finished:", res);
  } catch (err) {
    console.error("[Cron Error] Streak reminders job failed:", err);
  } finally {
    remindersRunning = false;
  }
};

// "A streak freeze was used" emails: looks at each streak once a day, so running often only helps after sleep
const runFreezeEmails = () =>
  sendFreezeUsedEmails().catch((err) => console.error("[Cron Error] Streak freeze emails job failed:", err));

// DB Connection
mongoose
  .connect(process.env.MONGO_URI!)
  .then(() => {
    console.log("MongoDB connected successfully");
    // The host stops the server when it is idle: on waking, send what was missed straight away
    if (!customCron) runStreakReminders();
    runFreezeEmails();
  })
  .catch((err) => console.log("MongoDB connection failed:", err.message));

// Error Handling
app.use(pageNotFound);
app.use(errorHandler);

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`server run successfully http://localhost:${PORT}`);

  const streakCron = process.env.STREAK_REMINDER_CRON || "* * * * *";
  const cronTimezone = process.env.CRON_TIMEZONE || "Asia/Kolkata";
  cron.schedule(streakCron, runStreakReminders, { timezone: cronTimezone });
  cron.schedule("*/5 * * * *", runFreezeEmails, { timezone: cronTimezone });
  console.log(`[Cron] Streak reminders scheduled at: ${streakCron} (${cronTimezone})`);
});


