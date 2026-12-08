const asyncHandler = require('../../middleware/asyncHandler');
const SubscriptionPlan = require('../../models/SubscriptionPlan');
const Subscription = require('../../models/Subscription');
const { ensureDefaults, computePrice } = require('../../utils/subscriptionPricing');
const { REFERRABLE_PROVIDER_TYPES } = require('../../utils/constants');
const { activateSubscription } = require('../../services/subscriptionService');
const payment = require('../../services/paymentService');

const needsPlan = (doctor) => REFERRABLE_PROVIDER_TYPES.includes(doctor.providerType || 'consultant_doctor');

const currentInfo = (doctor) => {
  const expiresAt = doctor.subscription?.expiresAt;
  const active = Boolean(expiresAt && new Date(expiresAt) > new Date());
  return {
    active,
    planCode: doctor.subscription?.planCode || null,
    startedAt: doctor.subscription?.startedAt || null,
    expiresAt: expiresAt || null,
    daysLeft: active ? Math.max(Math.ceil((new Date(expiresAt) - new Date()) / 86400000), 0) : 0,
  };
};

// GET /api/doctors/subscription  -> plans, durations, current status, history
exports.getOverview = asyncHandler(async (req, res) => {
  const config = await ensureDefaults();
  const [plans, history] = await Promise.all([
    SubscriptionPlan.find({ isActive: true }).sort({ sortOrder: 1, monthlyPrice: 1 }).lean(),
    Subscription.find({ doctorId: req.user._id, status: { $in: ['active', 'expired'] } }).sort({ createdAt: -1 }).limit(20).lean(),
  ]);
  return res.status(200).json({
    success: true,
    data: {
      required: needsPlan(req.user),
      current: currentInfo(req.user),
      plans,
      durations: config.durations,
      gstPercent: config.gstPercent,
      onlinePaymentAvailable: payment.isRazorpayAvailable(),
      history,
    },
  });
});

// POST /api/doctors/subscription/checkout   { planId, durationKey }
exports.createCheckout = asyncHandler(async (req, res) => {
  if (!needsPlan(req.user)) {
    return res.status(403).json({ success: false, message: 'This account type does not need a plan.' });
  }
  const { planId, durationKey } = req.body;
  const config = await ensureDefaults();
  const plan = await SubscriptionPlan.findOne({ _id: planId, isActive: true });
  const duration = config.durations.find((d) => d.key === durationKey);
  if (!plan || !duration) {
    return res.status(400).json({ success: false, message: 'Please choose a valid plan and duration.' });
  }
  if (!payment.isRazorpayAvailable()) {
    return res.status(503).json({ success: false, message: 'Online payment is not available right now. Please contact support to activate your plan.' });
  }

  const price = computePrice(plan, duration, config.gstPercent);
  const subscription = await Subscription.create({
    doctorId: req.user._id,
    planId: plan._id,
    planCode: plan.code,
    planName: plan.name,
    durationKey: duration.key,
    durationLabel: duration.label,
    months: duration.months,
    monthlyPrice: plan.monthlyPrice,
    discountPercent: duration.discountPercent,
    amount: price.amount,
    gstAmount: price.gstAmount,
    totalAmount: price.totalAmount,
    payment: { method: 'razorpay' },
  });

  const order = await payment.createOrder(price.totalAmount, 'INR', {
    subscriptionId: subscription._id.toString(),
    doctorId: req.user._id.toString(),
  });
  subscription.payment.orderId = order.orderId;
  await subscription.save();

  return res.status(201).json({
    success: true,
    data: {
      subscriptionId: subscription._id,
      orderId: order.orderId,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      price,
    },
  });
});

// POST /api/doctors/subscription/verify   { subscriptionId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
exports.verifyCheckout = asyncHandler(async (req, res) => {
  const { subscriptionId, razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
  const subscription = await Subscription.findOne({ _id: subscriptionId, doctorId: req.user._id });
  if (!subscription) return res.status(404).json({ success: false, message: 'Subscription not found.' });
  if (subscription.status === 'active') {
    return res.status(200).json({ success: true, message: 'Plan already active.', data: { subscription } });
  }
  if (subscription.status !== 'pending' || subscription.payment?.orderId !== orderId) {
    return res.status(400).json({ success: false, message: 'Invalid payment request.' });
  }
  if (!payment.verifyPayment(orderId, paymentId, signature)) {
    return res.status(400).json({ success: false, message: 'Payment verification failed.' });
  }
  await activateSubscription(subscription, { method: 'razorpay', paymentId });
  return res.status(200).json({ success: true, message: 'Plan activated.', data: { subscription } });
});
