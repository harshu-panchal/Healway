const Subscription = require('../models/Subscription');
const Doctor = require('../models/Doctor');
const { addMonths } = require('../utils/subscriptionPricing');
const { createNotification, notifyAllAdmins } = require('./notificationService');

const providerName = (doctor) => {
  const full = [doctor?.firstName, doctor?.lastName].filter(Boolean).join(' ').trim();
  return doctor?.providerType === 'consultant_doctor' ? `Dr. ${full}` : full || 'Provider';
};

/**
 * Activate a subscription. Renewals stack: if the provider still has an active
 * plan, the new period starts when the current one ends.
 */
const activateSubscription = async (subscription, { method, paymentId, note, activatedBy } = {}) => {
  const doctor = await Doctor.findById(subscription.doctorId);
  if (!doctor) throw new Error('Provider not found');

  const now = new Date();
  const currentEnd = doctor.subscription?.expiresAt ? new Date(doctor.subscription.expiresAt) : null;
  const startsAt = currentEnd && currentEnd > now ? currentEnd : now;
  const expiresAt = addMonths(startsAt, subscription.months);

  subscription.status = 'active';
  subscription.startsAt = startsAt;
  subscription.expiresAt = expiresAt;
  subscription.payment = {
    ...(subscription.payment?.toObject ? subscription.payment.toObject() : subscription.payment),
    method: method || subscription.payment?.method,
    paymentId: paymentId || subscription.payment?.paymentId,
    note,
    activatedBy,
  };
  await subscription.save();

  doctor.subscription = {
    planCode: subscription.planCode,
    startedAt: doctor.subscription?.startedAt && currentEnd && currentEnd > now ? doctor.subscription.startedAt : startsAt,
    expiresAt,
  };
  await doctor.save();

  createNotification({
    userId: doctor._id,
    userType: 'doctor',
    type: 'system',
    title: 'Plan activated',
    message: `Your ${subscription.planCode} (${subscription.durationLabel}) plan is active until ${expiresAt.toLocaleDateString('en-IN')}. You can now receive referrals.`,
    actionUrl: '/doctor/subscription',
    sendEmail: false,
  }).catch((e) => console.error('Subscription notification error:', e.message));

  notifyAllAdmins({
    type: 'payment',
    title: 'Subscription Completed',
    message: `${providerName(doctor)} activated ${subscription.planCode} (${subscription.durationLabel}) plan (₹${subscription.totalAmount || 0}).`,
    data: { subscriptionId: subscription._id.toString(), doctorId: doctor._id.toString(), planCode: subscription.planCode },
    priority: 'medium',
    actionUrl: '/admin/subscriptions',
    icon: 'payment',
  }).catch((e) => console.error('Admin subscription notification error:', e.message));

  return subscription;
};

/**
 * Mark expired active subscriptions and notify admins when a subscription ends.
 */
const checkExpiredSubscriptions = async () => {
  try {
    const now = new Date();
    const expired = await Subscription.find({ status: 'active', expiresAt: { $lte: now } })
      .populate('doctorId', 'firstName lastName providerType')
      .lean();

    if (!expired.length) return 0;

    await Subscription.updateMany(
      { _id: { $in: expired.map((s) => s._id) } },
      { $set: { status: 'expired' } }
    );

    await Promise.allSettled(
      expired.map((sub) =>
        notifyAllAdmins({
          type: 'system',
          title: 'Subscription Ended',
          message: `${providerName(sub.doctorId)}'s ${sub.planCode} (${sub.durationLabel}) subscription has ended.`,
          data: { subscriptionId: sub._id.toString(), doctorId: sub.doctorId?._id?.toString() || '', planCode: sub.planCode },
          priority: 'medium',
          actionUrl: '/admin/subscriptions',
          icon: 'system',
        })
      )
    );

    return expired.length;
  } catch (error) {
    console.error('Error checking expired subscriptions:', error.message);
    return 0;
  }
};

module.exports = { activateSubscription, checkExpiredSubscriptions };
