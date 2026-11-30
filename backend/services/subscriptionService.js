const Subscription = require('../models/Subscription');
const Doctor = require('../models/Doctor');
const { addMonths } = require('../utils/subscriptionPricing');
const { createNotification } = require('./notificationService');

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

  return subscription;
};

module.exports = { activateSubscription };
