import crypto from 'crypto';
import { Request, Response } from 'express';
import asyncHandler from '../utils/asyncHandler';
import ApiResponse from '../utils/ApiResponse';
import { User, AuditLog } from '../models';
import * as streakService from '../services/streak.service';
import { PRICES } from '../config/pricing';
import { applyVacationChange, getVacationInfo } from '../utils/vacation';

const sanitizeUser = (user: any) => ({
  _id: user._id,
  referralId: user.referralId || null,
  name: user.name,
  email: user.email,
  role: user.role,
  org: user.org,
  mobile: user.mobile || null,
  designation: user.designation || null,
  photoUrl: user.photoUrl || user.avatar || null,
  avatar: user.photoUrl || user.avatar || null,
  appStartOption: user.appStartOption,
  currency: user.currency || null,
  weeklyOff: user.weeklyOff && user.weeklyOff.length ? user.weeklyOff : ['SUN'],
  vacation: getVacationInfo(user.vacations),
  streakReminderEnabled: user.streakReminderEnabled !== false,
  streakReminderTime: user.streakReminderTime || '21:00',
  isActive: user.isActive,
  isEmailVerified: user.isEmailVerified,
  hasCompletedTour: user.hasCompletedTour ?? false,
  lastLoginAt: user.lastLoginAt,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

class UserController {
  static getProfile = asyncHandler(async (req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store'); // never serve a stale copy of the user's settings
    const userId = req.user._id;
    const user = await User.findById(userId).populate('org');

    if (!user) {
      res.status(404).json(new ApiResponse(404, null, 'User not found'));
      return;
    }

    if (!user.referralId) {
      // Give every user a unique, hard-to-guess share code the first time they open their profile
      for (let attempt = 0; attempt < 5 && !user.referralId; attempt++) {
        try {
          user.referralId = crypto.randomBytes(5).toString('hex').toUpperCase();
          await user.save();
        } catch (err: any) {
          user.referralId = undefined;
          if (err?.code !== 11000) throw err; // only retry on a duplicate code
        }
      }
    }

    const streak = await streakService.getStreak(userId);

    res.status(200).json(
      new ApiResponse(
        200,
        {
          user: sanitizeUser(user),
          streak,
        },
        'Profile retrieved successfully'
      )
    );
  });

  static updateProfile = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user._id;
    const {
      name,
      mobile,
      designation,
      photoUrl,
      avatar,
      weeklyOff,
      vacation,
      streakReminderEnabled,
      streakReminderTime,
      appStartOption,
      currency,
      currentPassword,
      newPassword,
      hasCompletedTour,
    } = req.body;

    const user = await User.findById(userId).select('+password').populate('org');
    if (!user) {
      res.status(404).json(new ApiResponse(404, null, 'User not found'));
      return;
    }

    if (name && typeof name === 'string' && name.trim()) {
      user.name = name.trim();
    }

    if (mobile !== undefined) {
      user.mobile = typeof mobile === 'string' ? mobile.trim() : null;
    }

    if (designation !== undefined) {
      user.designation = typeof designation === 'string' ? designation.trim() : null;
    }

    if (photoUrl !== undefined || avatar !== undefined) {
      const img = (photoUrl !== undefined ? photoUrl : avatar) || null;
      user.photoUrl = img;
      user.avatar = img;
    }

    if (Array.isArray(weeklyOff)) {
      const validDays = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
      const filtered = weeklyOff.map((d: any) => String(d).toUpperCase().trim()).filter((d) => validDays.includes(d));
      const unique = Array.from(new Set(filtered));
      if (unique.length > 2) {
        res.status(400).json(new ApiResponse(400, null, 'You can choose at most 2 rest days'));
        return;
      }
      user.weeklyOff = unique.length > 0 ? unique : ['SUN'];
    } else if (typeof weeklyOff === 'string' && weeklyOff.trim()) {
      const validDays = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
      const upper = weeklyOff.toUpperCase().trim();
      if (validDays.includes(upper)) {
        user.weeklyOff = [upper];
      }
    }

    if (vacation && typeof vacation === 'object') {
      user.vacations = applyVacationChange(user.vacations, vacation);
    }

    if (typeof streakReminderEnabled === 'boolean') {
      if (streakReminderEnabled !== user.streakReminderEnabled) user.streakReminderUpdatedAt = new Date();
      user.streakReminderEnabled = streakReminderEnabled;
    }

    if (streakReminderTime !== undefined) {
      if (typeof streakReminderTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(streakReminderTime)) {
        res.status(400).json(new ApiResponse(400, null, 'Reminder time must be in HH:mm (24-hour) format'));
        return;
      }
      if (streakReminderTime !== user.streakReminderTime) user.streakReminderUpdatedAt = new Date();
      user.streakReminderTime = streakReminderTime;
    }

    if (appStartOption && ['first_login_of_day', 'every_login', 'manual'].includes(appStartOption)) {
      user.appStartOption = appStartOption;
    }

    if (currency !== undefined) {
      if (typeof currency !== 'string' || !Object.keys(PRICES).includes(currency)) {
        res.status(400).json(new ApiResponse(400, null, 'This currency is not available'));
        return;
      }
      user.currency = currency;
    }

    if (typeof hasCompletedTour === 'boolean') {
      user.hasCompletedTour = hasCompletedTour;
    }

    // Optional change password
    if (newPassword) {
      if (!currentPassword) {
        res.status(400).json(new ApiResponse(400, null, 'Current password is required to set a new password'));
        return;
      }

      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        res.status(400).json(new ApiResponse(400, null, 'Current password does not match'));
        return;
      }

      if (newPassword.length < 8) {
        res.status(400).json(new ApiResponse(400, null, 'New password must be at least 8 characters long'));
        return;
      }

      user.password = newPassword;
      user.refreshToken = null;

      await AuditLog.create({
        actor: user._id,
        org: user.org?._id || null,
        action: 'password_change',
        targetModel: 'User',
        targetId: user._id,
      });
    }

    await user.save();

    await AuditLog.create({
      actor: user._id,
      org: user.org?._id || null,
      action: 'user_updated',
      targetModel: 'User',
      targetId: user._id,
      meta: {
        updatedFields: Object.keys(req.body).filter((k) => k !== 'currentPassword' && k !== 'newPassword'),
      },
    });

    const streak = await streakService.getStreak(userId);

    res.status(200).json(
      new ApiResponse(
        200,
        {
          user: sanitizeUser(user),
          streak,
        },
        'Profile updated successfully'
      )
    );
  });

  static uploadPhoto = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user._id;
    const user = await User.findById(userId);

    if (!user) {
      res.status(404).json(new ApiResponse(404, null, 'User not found'));
      return;
    }

    if (!req.file) {
      res.status(400).json(new ApiResponse(400, null, 'No photo file provided'));
      return;
    }

    const photoUrl = `/uploads/profiles/${req.file.filename}`;
    user.photoUrl = photoUrl;
    user.avatar = photoUrl;
    await user.save({ validateBeforeSave: false });

    await AuditLog.create({
      actor: user._id,
      org: user.org?._id || null,
      action: 'user_updated',
      targetModel: 'User',
      targetId: user._id,
      meta: { field: 'photoUrl', value: photoUrl },
    });

    res.status(200).json(
      new ApiResponse(
        200,
        {
          photoUrl,
          avatar: photoUrl,
          user: sanitizeUser(user),
        },
        'Profile photo uploaded successfully'
      )
    );
  });

  static deleteAccount = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user._id;
    const { password } = req.body;

    if (!password) {
      res.status(400).json(new ApiResponse(400, null, 'Password is required to delete your account'));
      return;
    }

    const user = await User.findById(userId).select('+password');
    if (!user) {
      res.status(404).json(new ApiResponse(404, null, 'User not found'));
      return;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      res.status(400).json(new ApiResponse(400, null, 'Incorrect password. Account deletion aborted.'));
      return;
    }

    user.isActive = false;
    user.refreshToken = null;
    await user.softDelete();

    await AuditLog.create({
      actor: userId,
      org: user.org || null,
      action: 'user_deleted',
      targetModel: 'User',
      targetId: userId,
    });

    res.status(200).json(new ApiResponse(200, null, 'Account deleted successfully'));
  });

  static getStreak = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user._id;
    const streak = await streakService.getStreak(userId);
    res.status(200).json(new ApiResponse(200, streak, 'Streak retrieved successfully'));
  });
}

export default UserController;
