const asyncHandler = require('../../middleware/asyncHandler');
const Patient = require('../../models/Patient');
const Doctor = require('../../models/Doctor');
const Referral = require('../../models/Referral');
const SupportTicket = require('../../models/SupportTicket');
const { APPROVAL_STATUS, PROVIDER_TYPES } = require('../../utils/constants');

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

const fullName = (u) => [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim();

// GET /api/admin/dashboard/stats
exports.getDashboardStats = asyncHandler(async (req, res) => {
  const now = new Date();

  const [totalGPs, providerGroups, pendingVerifications, referralGroups, referralsToday, activeSubscriptions, openTickets] =
    await Promise.all([
      Patient.countDocuments({ isActive: { $ne: false } }),
      Doctor.aggregate([
        { $match: { status: APPROVAL_STATUS.APPROVED } },
        { $group: { _id: { $ifNull: ['$providerType', PROVIDER_TYPES.CONSULTANT_DOCTOR] }, count: { $sum: 1 } } },
      ]),
      Doctor.countDocuments({ status: APPROVAL_STATUS.PENDING }),
      Referral.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Referral.countDocuments({ createdAt: { $gte: startOfToday() } }),
      Doctor.countDocuments({ 'subscription.expiresAt': { $gt: now } }),
      SupportTicket.countDocuments({ status: { $in: ['open', 'in_progress'] } }).catch(() => 0),
    ]);

  const providersByType = providerGroups.reduce((acc, g) => ({ ...acc, [g._id]: g.count }), {});
  const referralsByStatus = referralGroups.reduce((acc, g) => ({ ...acc, [g._id]: g.count }), {});

  return res.status(200).json({
    success: true,
    data: {
      totalGPs,
      totalProviders: Object.values(providersByType).reduce((a, b) => a + b, 0),
      providersByType,
      pendingVerifications,
      activeSubscriptions,
      openTickets,
      totalReferrals: Object.values(referralsByStatus).reduce((a, b) => a + b, 0),
      referralsToday,
      referralsByStatus,
    },
  });
});

// GET /api/admin/dashboard/activities?limit=
exports.getRecentActivities = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

  const [referrals, newProviders, newGPs] = await Promise.all([
    Referral.find().sort({ createdAt: -1 }).limit(limit).populate('providerId', 'firstName lastName providerType').lean(),
    Doctor.find().sort({ createdAt: -1 }).limit(limit).select('firstName lastName providerType status createdAt').lean(),
    Patient.find().sort({ createdAt: -1 }).limit(limit).select('firstName lastName profession createdAt').lean(),
  ]);

  const activities = [
    ...referrals.map((r) => ({
      type: 'referral',
      title: `Referral for ${r.patient?.name}`,
      description: `To ${fullName(r.providerId) || 'provider'} · ${r.status}`,
      status: r.status,
      createdAt: r.createdAt,
    })),
    ...newProviders.map((d) => ({
      type: 'provider',
      title: `${fullName(d)} registered`,
      description: `${(d.providerType || PROVIDER_TYPES.CONSULTANT_DOCTOR).replace(/_/g, ' ')} · ${d.status}`,
      status: d.status,
      createdAt: d.createdAt,
    })),
    ...newGPs.map((p) => ({
      type: 'gp',
      title: `Dr. ${fullName(p)} joined`,
      description: p.profession || 'General Practitioner',
      createdAt: p.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);

  return res.status(200).json({ success: true, data: { activities } });
});

// GET /api/admin/dashboard/charts  -> referrals and sign-ups for the last 14 days
exports.getChartData = asyncHandler(async (req, res) => {
  const days = 14;
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const bucket = (Model) =>
    Model.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]);

  const [referrals, providers, gps] = await Promise.all([bucket(Referral), bucket(Doctor), bucket(Patient)]);
  const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const r = toMap(referrals);
  const p = toMap(providers);
  const g = toMap(gps);

  const series = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    series.push({ date: key, referrals: r[key] || 0, providers: p[key] || 0, gps: g[key] || 0 });
  }

  return res.status(200).json({ success: true, data: { series } });
});
