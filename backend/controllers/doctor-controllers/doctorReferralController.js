const asyncHandler = require('../../middleware/asyncHandler');
const Referral = require('../../models/Referral');
const { REFERRAL_STATUS, REFERRAL_TRANSITIONS } = Referral;
const { createNotification } = require('../../services/notificationService');

const REFERRER_SELECT = 'registeringAs firstName lastName phone degree profession';
const fullName = (u) => [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim();

const STATUS_COPY = {
  [REFERRAL_STATUS.PENDING]: 'marked the consultation as pending',
  [REFERRAL_STATUS.ACCEPTED]: 'accepted your referral',
  [REFERRAL_STATUS.VISITED]: 'marked the patient as visited',
  [REFERRAL_STATUS.COMPLETED]: 'marked the referral as completed',
  [REFERRAL_STATUS.CANCELLED]: 'cancelled the referral',
};

// GET /api/doctors/referrals?status=&tab=&page=&limit=   (incoming referrals)
exports.getReferrals = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const filter = { providerId: req.user._id };
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  if (req.query.tab) {
    switch (req.query.tab) {
      case 'new_reference':
        filter.status = { $in: [REFERRAL_STATUS.PENDING, REFERRAL_STATUS.ACCEPTED] };
        filter.createdAt = { $gte: last24h };
        break;
      case 'consultation_pending':
        filter.status = { $in: [REFERRAL_STATUS.PENDING, REFERRAL_STATUS.ACCEPTED] };
        break;
      case 'visited':
        filter.status = { $in: [REFERRAL_STATUS.VISITED, REFERRAL_STATUS.COMPLETED] };
        break;
      case 'cancelled':
        filter.status = REFERRAL_STATUS.CANCELLED;
        break;
      default:
        break;
    }
  } else if (req.query.status && Object.values(REFERRAL_STATUS).includes(req.query.status)) {
    filter.status = req.query.status;
  }

  if (req.query.fromDate || req.query.toDate) {
    const dateFilter = {};
    if (req.query.fromDate) {
      const start = new Date(req.query.fromDate);
      if (!Number.isNaN(start.getTime())) {
        start.setHours(0, 0, 0, 0);
        dateFilter.$gte = start;
      }
    }
    if (req.query.toDate) {
      const end = new Date(req.query.toDate);
      if (!Number.isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }
    }
    if (Object.keys(dateFilter).length > 0) {
      filter.createdAt = filter.createdAt ? { ...filter.createdAt, ...dateFilter } : dateFilter;
    }
  }

  const [items, total, counts, newReferenceCount] = await Promise.all([
    Referral.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Referral.countDocuments(filter),
    Referral.aggregate([{ $match: { providerId: req.user._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Referral.countDocuments({
      providerId: req.user._id,
      status: { $in: [REFERRAL_STATUS.PENDING, REFERRAL_STATUS.ACCEPTED] },
      createdAt: { $gte: last24h },
    }),
  ]);

  const countsMap = counts.reduce((acc, c) => ({ ...acc, [c._id]: c.n }), {});
  const totalAll = Object.values(countsMap).reduce((sum, n) => sum + n, 0);
  const tabCounts = {
    all: totalAll,
    new_reference: newReferenceCount,
    consultation_pending: (countsMap.pending || 0) + (countsMap.accepted || 0),
    visited: (countsMap.visited || 0) + (countsMap.completed || 0),
    cancelled: countsMap.cancelled || 0,
  };

  // Attach referrer (GP) details
  const Patient = require('../../models/GeneralPractitioner');
  const referrerIds = [...new Set(items.map((r) => String(r.referrerId)))];
  const referrers = await Patient.find({ _id: { $in: referrerIds } }).select(REFERRER_SELECT).lean();
  const byId = Object.fromEntries(referrers.map((p) => [String(p._id), p]));
  const withReferrer = items.map((r) => ({
    ...r,
    referrer: byId[String(r.referrerId)] || null,
  }));

  return res.status(200).json({
    success: true,
    data: {
      items: withReferrer,
      counts: countsMap,
      tabCounts,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    },
  });
});

// GET /api/doctors/referrals/:id
exports.getReferralById = asyncHandler(async (req, res) => {
  const referral = await Referral.findOne({ _id: req.params.id, providerId: req.user._id }).lean();
  if (!referral) return res.status(404).json({ success: false, message: 'Referral not found.' });
  const Patient = require('../../models/GeneralPractitioner');
  const referrer = await Patient.findById(referral.referrerId).select(REFERRER_SELECT).lean();
  return res.status(200).json({ success: true, data: { referral: { ...referral, referrer } } });
});

// PATCH /api/doctors/referrals/:id/status   { status, note }
exports.updateReferralStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  if (!Object.values(REFERRAL_STATUS).includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status.' });
  }

  const referral = await Referral.findOne({ _id: req.params.id, providerId: req.user._id });
  if (!referral) return res.status(404).json({ success: false, message: 'Referral not found.' });

  if (!REFERRAL_TRANSITIONS[referral.status].includes(status)) {
    return res.status(400).json({
      success: false,
      message: `Cannot change status from ${referral.status} to ${status}.`,
    });
  }

  referral.status = status;
  referral.statusHistory.push({ status, by: 'doctor', note: note ? String(note).trim() : undefined });
  await referral.save();

  // Tell the referring GP
  createNotification({
    userId: referral.referrerId,
    userType: referral.referrerRole === 'doctor' ? 'doctor' : 'patient',
    type: 'referral',
    title: `Referral ${status}`,
    message: `${fullName(req.user)} ${STATUS_COPY[status] || `updated the referral to ${status}`} for ${referral.patient.name}.`,
    data: { referralId: referral._id.toString(), status },
    priority: 'high',
    actionUrl: referral.referrerRole === 'doctor' ? '/doctor/referrals' : '/patient/referrals',
    sendEmail: false,
  }).catch((e) => console.error('Referral notification error:', e.message));

  return res.status(200).json({ success: true, message: 'Status updated.', data: { referral } });
});
