const asyncHandler = require('../../middleware/asyncHandler');
const Referral = require('../../models/Referral');
const Doctor = require('../../models/Doctor');
const GeneralPractitioner = require('../../models/GeneralPractitioner');
const DeletedAccount = require('../../models/DeletedAccount');

const buildPagination = (req) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fullName = (u) => [u?.firstName, u?.lastName].filter(Boolean).join(' ');

// GET /api/admin/referrals?status=&tab=&search=&page=&limit=
exports.getReferrals = asyncHandler(async (req, res) => {
  const { status, tab, search } = req.query;
  const { page, limit, skip } = buildPagination(req);

  const filter = {};
  if (tab === 'new_consultation') {
    filter.status = { $in: [Referral.REFERRAL_STATUS.PENDING, Referral.REFERRAL_STATUS.ACCEPTED] };
  } else if (tab === 'pending_consultation') {
    filter.status = Referral.REFERRAL_STATUS.CONSULTATION_PENDING;
  } else if (tab === 'patient_visited') {
    filter.status = { $in: [Referral.REFERRAL_STATUS.VISITED, Referral.REFERRAL_STATUS.COMPLETED] };
  } else if (tab === 'cancelled') {
    filter.status = Referral.REFERRAL_STATUS.CANCELLED;
  } else if (Object.values(Referral.REFERRAL_STATUS).includes(status)) {
    filter.status = status;
  }

  const term = String(search || '').trim();
  if (term) {
    const regex = new RegExp(escapeRegex(term), 'i');
    const byName = { $or: [{ firstName: regex }, { lastName: regex }, { phone: regex }] };
    const [providers, referrers] = await Promise.all([
      Doctor.find(byName).distinct('_id'),
      GeneralPractitioner.find(byName).distinct('_id'),
    ]);
    filter.$or = [
      { 'patient.name': regex },
      { 'patient.mobile': regex },
      { providerId: { $in: providers } },
      { referrerId: { $in: referrers } },
    ];
  }

  const [referrals, total, statusCounts] = await Promise.all([
    Referral.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Referral.countDocuments(filter),
    Referral.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  const countsMap = statusCounts.reduce((acc, c) => ({ ...acc, [c._id]: c.n }), {});
  const overview = {
    total: Object.values(countsMap).reduce((sum, n) => sum + n, 0),
    newConsultation: (countsMap.pending || 0) + (countsMap.accepted || 0),
    pendingConsultation: countsMap.consultation_pending || 0,
    patientVisited: (countsMap.visited || 0) + (countsMap.completed || 0),
    cancelled: countsMap.cancelled || 0,
  };

  // A referrer is normally a Referring Doctor, but the schema also allows a consultant account
  const referrerIds = referrals.map((r) => r.referrerId);
  const [gps, doctors] = await Promise.all([
    GeneralPractitioner.find({ _id: { $in: referrerIds } }).select('firstName lastName phone email registeringAs degree profession').lean(),
    Doctor.find({ _id: { $in: [...referrerIds, ...referrals.map((r) => r.providerId)] } })
      .select('firstName lastName phone email specialization providerType qualification experienceYears consultationFee fees.inPerson.final clinicDetails.name clinicDetails.address')
      .lean(),
  ]);
  const byId = new Map([...doctors, ...gps].map((u) => [String(u._id), u]));
  const person = (id) => {
    const u = byId.get(String(id));
    return u ? { ...u, name: fullName(u) } : null;
  };

  return res.status(200).json({
    success: true,
    data: {
      items: referrals.map((r) => ({ ...r, referrer: person(r.referrerId), provider: person(r.providerId) })),
      overview,
      counts: countsMap,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    },
  });
});

// GET /api/admin/deleted-accounts?page=&limit=
exports.getDeletedAccounts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = buildPagination(req);
  const [items, total] = await Promise.all([
    DeletedAccount.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    DeletedAccount.countDocuments(),
  ]);
  return res.status(200).json({
    success: true,
    data: { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 } },
  });
});
