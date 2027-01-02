import { Subscription, User } from '../models';
import { PRICES } from '../config/pricing';

// One free month, once, when this many friends have joined with the user's invite link
export const REFERRAL_FRIENDS_NEEDED = 3;
const REFERRAL_REWARD_MONTHS = 1;

// Friends who signed up with this user's link and verified their email
const countReferrals = (userId: any) => User.countDocuments({ referredBy: userId, isEmailVerified: true });

// Names of the first friends who joined: only the ones that count towards the reward, and nothing but the name
const getReferredFriends = async (userId: any): Promise<string[]> => {
  const friends = await User.find({ referredBy: userId, isEmailVerified: true })
    .sort({ createdAt: 1 })
    .limit(REFERRAL_FRIENDS_NEEDED)
    .select('name');
  return friends.map((f) => f.name || 'Friend');
};

// Same day of a later month, or that month's last day when it is shorter (31 Jan + 1 month = 28 Feb)
const addMonths = (date: Date, months: number) => {
  const result = new Date(date);
  const day = result.getDate();
  result.setMonth(result.getMonth() + months);
  if (result.getDate() !== day) result.setDate(0);
  return result;
};

// Adds the free month earned by referrals if the plan doesn't have it yet. Months given under the earlier rule
// (one per friend) are kept.
// On the free plan they are kept for later: they are added once the user moves to a paid plan.
const applyReferralMonths = async (sub: any, joined: number) => {
  const applied = sub.referralMonths || 0;
  const earned = joined >= REFERRAL_FRIENDS_NEEDED ? REFERRAL_REWARD_MONTHS : 0;
  if (earned <= applied || sub.tier === 'free') return sub;

  const now = new Date();
  const isRunning = sub.currentPeriodEnd > now;
  const start = isRunning ? sub.currentPeriodEnd : now; // an expired plan gets its free months from today
  const updated = await Subscription.findOneAndUpdate(
    // Only if nothing changed since it was read, so two requests at once can't add the months twice
    {
      _id: sub._id,
      referralMonths: applied === 0 ? { $in: [0, null] } : applied,
      currentPeriodEnd: sub.currentPeriodEnd,
    },
    {
      $set: {
        referralMonths: earned,
        currentPeriodEnd: addMonths(start, earned - applied),
        paidUntil: (isRunning && sub.paidUntil) || start,
      },
    },
    { new: true }
  );
  return updated || (await Subscription.findById(sub._id)) || sub;
};

export const formatSubscriptionWithAlerts = (sub: any) => {
  if (!sub) return null;
  const subObj = typeof sub.toObject === 'function' ? sub.toObject() : { ...sub };

  const now = new Date();
  const currentPeriodEnd = new Date(subObj.currentPeriodEnd);
  const diffMs = currentPeriodEnd.getTime() - now.getTime();
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  const GRACE_PERIOD_DAYS = 14;
  const gracePeriodEnd = new Date(currentPeriodEnd.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000);
  const graceDiffMs = gracePeriodEnd.getTime() - now.getTime();
  const graceDaysLeft = Math.max(0, Math.ceil(graceDiffMs / (1000 * 60 * 60 * 24)));

  const isExpired = daysLeft <= 0;
  const isGracePeriod = (isExpired && now <= gracePeriodEnd) || subObj.status === 'past_due' || (subObj.status === 'canceled' && isExpired);
  const isExpiringSoon = daysLeft > 0 && daysLeft <= 14 && subObj.status === 'active';

  let alertType: 'expiring_soon' | 'grace_period' | null = null;
  let alertMessage: string | null = null;

  if (isExpiringSoon) {
    alertType = 'expiring_soon';
    alertMessage = `Your current plan will expire in ${daysLeft} days, please buy subscription for continued service`;
  } else if (isGracePeriod || isExpired) {
    alertType = 'grace_period';
    alertMessage = `Currently you do not have any active plans, you are running on grace period. Please buy subscription to get uninterrupted usage`;
  }

  return {
    ...subObj,
    daysLeft,
    graceDaysLeft,
    isExpiringSoon,
    isGracePeriod,
    alertType,
    alertMessage,
  };
};

export const getSubscriptionWithReferral = async (userId: any) => {
  let sub: any = await Subscription.findOne({ user: userId });

  if (!sub) {
    const currentPeriodStart = new Date();
    const currentPeriodEnd = new Date();
    currentPeriodEnd.setFullYear(currentPeriodEnd.getFullYear() + 1); // 1 year default for pro

    sub = await Subscription.create({
      user: userId,
      tier: 'pro',
      planName: 'Wellness Pro',
      billingCycle: 'annual',
      price: PRICES.USD.plan.yearly,
      status: 'active',
      autoDebit: true,
      currentPeriodStart,
      currentPeriodEnd,
    });
  }

  const joined = await countReferrals(userId);
  sub = await applyReferralMonths(sub, joined);

  return {
    subscription: formatSubscriptionWithAlerts(sub),
    referral: {
      joined,
      friendsNeeded: REFERRAL_FRIENDS_NEEDED,
      friends: joined > 0 ? await getReferredFriends(userId) : [],
      monthsAdded: sub.referralMonths || 0,
    },
  };
};

export const getMySubscription = async (userId: any) => (await getSubscriptionWithReferral(userId)).subscription;

export const updateSubscription = async (
  userId: any,
  { tier = 'pro', billingCycle = 'annual' }: { tier?: string; billingCycle?: string }
) => {
  let sub = await Subscription.findOne({ user: userId });

  const now = new Date();
  const currentPeriodEnd = new Date(now);
  if (billingCycle === 'annual') {
    currentPeriodEnd.setFullYear(currentPeriodEnd.getFullYear() + 1);
  } else {
    currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + 1);
  }

  let planName = 'Wellness Pro';
  let price = billingCycle === 'annual' ? PRICES.USD.plan.yearly : PRICES.USD.plan.monthly;

  if (tier === 'free') {
    planName = 'Standard Calm';
    price = 0;
  } else if (tier === 'executive') {
    planName = 'Mindfulness Executive';
    price = billingCycle === 'annual' ? 14.99 : 19.99;
  }

  if (!sub) {
    sub = await Subscription.create({
      user: userId,
      tier: tier as any,
      planName,
      billingCycle: billingCycle as any,
      price,
      status: 'active',
      autoDebit: tier !== 'free',
      currentPeriodStart: now,
      currentPeriodEnd,
    });
  } else {
    // Free months not used yet move to the end of the new period instead of being lost
    const unusedFreeMs = sub.paidUntil
      ? Math.max(0, sub.currentPeriodEnd.getTime() - Math.max(now.getTime(), sub.paidUntil.getTime()))
      : 0;

    sub.tier = tier as any;
    sub.planName = planName;
    sub.billingCycle = billingCycle as any;
    sub.price = price;
    sub.status = 'active';
    sub.canceledAt = null;
    sub.autoDebit = tier !== 'free';
    sub.autoDebitStoppedAt = null;
    sub.currentPeriodStart = now;
    sub.currentPeriodEnd = new Date(currentPeriodEnd.getTime() + unusedFreeMs);
    sub.paidUntil = unusedFreeMs > 0 ? currentPeriodEnd : null;
    await sub.save();
  }

  sub = await applyReferralMonths(sub, await countReferrals(userId));

  return formatSubscriptionWithAlerts(sub);
};

export const stopAutoDebit = async (userId: any) => {
  let sub = await Subscription.findOne({ user: userId });
  if (!sub) {
    await getMySubscription(userId);
    sub = await Subscription.findOne({ user: userId });
  }

  if (sub) {
    sub.autoDebit = false;
    sub.autoDebitStoppedAt = new Date();
    await sub.save();
  }

  return {
    subscription: formatSubscriptionWithAlerts(sub),
    message: 'Auto-debit stopped successfully. Your plan will not renew automatically.',
  };
};

export const resumeAutoDebit = async (userId: any) => {
  let sub = await Subscription.findOne({ user: userId });
  if (!sub) {
    await getMySubscription(userId);
    sub = await Subscription.findOne({ user: userId });
  }

  if (sub) {
    sub.autoDebit = true;
    sub.autoDebitStoppedAt = null;
    await sub.save();
  }

  return {
    subscription: formatSubscriptionWithAlerts(sub),
    message: 'Auto-debit resumed successfully. Automatic payments enabled.',
  };
};

export const cancelSubscription = async (userId: any) => {
  let sub = await Subscription.findOne({ user: userId });
  if (!sub) {
    await getMySubscription(userId);
    sub = await Subscription.findOne({ user: userId });
  }

  if (sub) {
    sub.status = 'canceled';
    sub.canceledAt = new Date();
    sub.autoDebit = false;
    sub.autoDebitStoppedAt = new Date();
    await sub.save();
  }

  return {
    subscription: formatSubscriptionWithAlerts(sub),
    message: 'Subscription cancelled successfully. You retain access until the end of your billing cycle.',
  };
};

export const reactivateSubscription = async (userId: any) => {
  let sub = await Subscription.findOne({ user: userId });
  if (!sub) {
    await getMySubscription(userId);
    sub = await Subscription.findOne({ user: userId });
  }

  if (sub) {
    sub.status = 'active';
    sub.canceledAt = null;
    sub.autoDebit = true;
    sub.autoDebitStoppedAt = null;
    await sub.save();
  }

  return {
    subscription: formatSubscriptionWithAlerts(sub),
    message: 'Subscription reactivated successfully!',
  };
};
