const asyncHandler = require('../../middleware/asyncHandler');
const SubscriptionPlan = require('../../models/SubscriptionPlan');
const SubscriptionConfig = require('../../models/SubscriptionConfig');
const Subscription = require('../../models/Subscription');
const Doctor = require('../../models/Doctor');
const { ensureDefaults, computePrice } = require('../../utils/subscriptionPricing');
const { activateSubscription } = require('../../services/subscriptionService');
const { notifyAllAdmins } = require('../../services/notificationService');

const planFields = (b) => ({
  code: b.code,
  name: b.name,
  minBranches: Number(b.minBranches),
  maxBranches: Number(b.maxBranches),
  monthlyPrice: Number(b.monthlyPrice),
  isActive: b.isActive !== false,
  sortOrder: Number(b.sortOrder) || 0,
});

// GET /api/admin/subscriptions/plans  (+ config)
exports.getPlans = asyncHandler(async (req, res) => {
  const config = await ensureDefaults();
  const plans = await SubscriptionPlan.find().sort({ sortOrder: 1, monthlyPrice: 1 }).lean();
  res.status(200).json({ success: true, data: { plans, durations: config.durations, gstPercent: config.gstPercent } });
});

exports.createPlan = asyncHandler(async (req, res) => {
  const f = planFields(req.body);
  if (!f.code || !f.name || !(f.monthlyPrice >= 0) || !(f.minBranches >= 1) || f.maxBranches < f.minBranches) {
    return res.status(400).json({ success: false, message: 'Provide code, name, branch range and monthly price.' });
  }
  if (await SubscriptionPlan.exists({ code: f.code.toUpperCase() })) {
    return res.status(400).json({ success: false, message: 'A plan with this code already exists.' });
  }
  const plan = await SubscriptionPlan.create(f);
  res.status(201).json({ success: true, data: { plan } });
});

exports.updatePlan = asyncHandler(async (req, res) => {
  const f = planFields({ ...req.body });
  const plan = await SubscriptionPlan.findById(req.params.id);
  if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });
  Object.assign(plan, f);
  await plan.save();
  res.status(200).json({ success: true, data: { plan } });
});

// Plans are deactivated, not deleted, so past subscriptions keep their reference
exports.deletePlan = asyncHandler(async (req, res) => {
  const plan = await SubscriptionPlan.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });
  res.status(200).json({ success: true, message: 'Plan deactivated.', data: { plan } });
});

// PUT /api/admin/subscriptions/config   { durations, gstPercent }
exports.updateConfig = asyncHandler(async (req, res) => {
  const config = await SubscriptionConfig.getConfig();
  if (Array.isArray(req.body.durations)) {
    const durations = req.body.durations.map((d) => ({
      key: String(d.key), label: String(d.label), months: Number(d.months), discountPercent: Number(d.discountPercent) || 0,
    }));
    if (!durations.length || durations.some((d) => !d.key || !d.label || !(d.months >= 1) || d.discountPercent < 0 || d.discountPercent > 100)) {
      return res.status(400).json({ success: false, message: 'Invalid durations.' });
    }
    config.durations = durations;
  }
  if (req.body.gstPercent !== undefined) config.gstPercent = Math.min(Math.max(Number(req.body.gstPercent) || 0, 0), 100);
  await config.save();
  res.status(200).json({ success: true, data: { durations: config.durations, gstPercent: config.gstPercent } });
});

// GET /api/admin/subscriptions?status=&page=&limit=
exports.getSubscriptions = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const filter = {};
  if (['pending', 'active', 'expired', 'cancelled'].includes(req.query.status)) filter.status = req.query.status;
  else filter.status = { $ne: 'pending' };
  const [items, total] = await Promise.all([
    Subscription.find(filter)
      .populate('doctorId', 'firstName lastName phone providerType specialization')
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Subscription.countDocuments(filter),
  ]);
  const now = new Date();
  const withState = items.map((s) => ({ ...s, status: s.status === 'active' && s.expiresAt < now ? 'expired' : s.status }));
  res.status(200).json({ success: true, data: { items: withState, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 } } });
});

// POST /api/admin/subscriptions/activate   { doctorId, planId, durationKey, note }
exports.activateManually = asyncHandler(async (req, res) => {
  const { doctorId, planId, durationKey, note } = req.body;
  const config = await ensureDefaults();
  const [doctor, plan] = await Promise.all([Doctor.findById(doctorId), SubscriptionPlan.findById(planId)]);
  const duration = config.durations.find((d) => d.key === durationKey);
  if (!doctor || !plan || !duration) {
    return res.status(400).json({ success: false, message: 'Choose a provider, plan and duration.' });
  }
  const price = computePrice(plan, duration, config.gstPercent);
  const subscription = await Subscription.create({
    doctorId: doctor._id, planId: plan._id, planCode: plan.code, planName: plan.name,
    durationKey: duration.key, durationLabel: duration.label, months: duration.months,
    monthlyPrice: plan.monthlyPrice, discountPercent: duration.discountPercent,
    amount: price.amount, gstAmount: price.gstAmount, totalAmount: price.totalAmount,
    payment: { method: 'manual' },
  });
  await activateSubscription(subscription, { method: 'manual', note, activatedBy: req.user._id });
  res.status(201).json({ success: true, message: 'Plan activated.', data: { subscription } });
});

// PATCH /api/admin/subscriptions/:id/cancel  -> ends access immediately
exports.cancelSubscription = asyncHandler(async (req, res) => {
  const subscription = await Subscription.findById(req.params.id);
  if (!subscription) return res.status(404).json({ success: false, message: 'Subscription not found.' });
  subscription.status = 'cancelled';
  subscription.expiresAt = new Date();
  await subscription.save();

  // Fall back to the latest still-valid subscription, if any
  const latest = await Subscription.findOne({ doctorId: subscription.doctorId, status: 'active', expiresAt: { $gt: new Date() } }).sort({ expiresAt: -1 });
  const doctor = await Doctor.findByIdAndUpdate(
    subscription.doctorId,
    { subscription: latest ? { planCode: latest.planCode, startedAt: latest.startsAt, expiresAt: latest.expiresAt } : {} },
    { new: false }
  ).select('firstName lastName providerType').lean();

  const full = [doctor?.firstName, doctor?.lastName].filter(Boolean).join(' ').trim();
  const docDisplay = doctor?.providerType === 'consultant_doctor' ? `Dr. ${full}` : full || 'Provider';
  notifyAllAdmins({
    type: 'system',
    title: 'Subscription Ended',
    message: `${docDisplay}'s ${subscription.planCode} subscription was cancelled.`,
    data: { subscriptionId: subscription._id.toString(), doctorId: subscription.doctorId.toString(), planCode: subscription.planCode },
    priority: 'medium',
    actionUrl: '/admin/subscriptions',
    icon: 'system',
  }).catch((e) => console.error('Admin subscription cancel notification error:', e.message));

  res.status(200).json({ success: true, message: 'Subscription cancelled.' });
});
