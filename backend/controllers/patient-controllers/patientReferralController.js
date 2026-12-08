const asyncHandler = require('../../middleware/asyncHandler');
const Referral = require('../../models/Referral');
const { REFERRAL_STATUS } = Referral;
const Doctor = require('../../models/Doctor');
const { getReferralBlockReason } = require('../../utils/referralAccess');
const { createNotification, notifyAllAdmins } = require('../../services/notificationService');

const GENDERS = ['male', 'female', 'other'];
const PROVIDER_SELECT = 'firstName lastName specialization providerType profileImage clinicDetails.name clinicDetails.address.city';

const fullName = (u) => [u?.firstName, u?.lastName].filter(Boolean).join(' ').trim();

const referrerName = (u) => `${(u.registeringAs || 'doctor') === 'doctor' ? 'Dr. ' : ''}${fullName(u)}`;

// Our own uploads may be served over http (local setup); anything else must be https
const isVoiceNoteUrl = (url) => typeof url === 'string' && (/^https:\/\//.test(url) || /^http:\/\/[^/]+\/uploads\//.test(url));

// "Myself" uses the GP's own details; otherwise patient details are required
const readPatient = (gp, forSelf, patient = {}) => {
  const name = forSelf ? fullName(gp) : String(patient.name || '').trim();
  const mobile = forSelf ? String(gp.phone || '').trim() : String(patient.mobile || '').trim();
  const age = patient.age === '' || patient.age == null ? undefined : Number(patient.age);
  const gender = patient.gender ? String(patient.gender).toLowerCase() : undefined;
  const badAge = age !== undefined && (Number.isNaN(age) || age < 0 || age > 120);

  if (!name) return { error: 'Patient full name is required.' };
  if (!/^\d{10}$/.test(mobile)) return { error: 'Enter a valid 10-digit mobile number.' };
  if (!forSelf && (age === undefined || badAge)) return { error: 'Enter a valid patient age (0-120).' };
  if (!forSelf && !GENDERS.includes(gender)) return { error: 'Please select the patient gender.' };
  if (badAge) return { error: 'Enter a valid age (0-120).' };

  return { details: { name, age, gender: GENDERS.includes(gender) ? gender : undefined, mobile } };
};

// POST /api/patients/referrals  (General Practitioner refers a patient)
exports.createReferral = asyncHandler(async (req, res) => {
  const { providerId, forSelf = false, patient = {}, clinicalNote = '', voiceNoteUrl } = req.body;
  const gp = req.user;

  if (!providerId) {
    return res.status(400).json({ success: false, message: 'Please choose who to refer to.' });
  }

  const provider = await Doctor.findById(providerId).lean();
  const blockReason = getReferralBlockReason(provider);
  if (blockReason) {
    return res.status(400).json({ success: false, message: blockReason });
  }

  const { error, details } = readPatient(gp, forSelf, patient);
  if (error) return res.status(400).json({ success: false, message: error });

  const referral = await Referral.create({
    referrerId: gp._id,
    referrerRole: 'patient',
    providerId: provider._id,
    providerType: provider.providerType || 'consultant_doctor',
    forSelf: Boolean(forSelf),
    patient: details,
    clinicalNote: String(clinicalNote || '').trim(),
    voiceNoteUrl: isVoiceNoteUrl(voiceNoteUrl) ? voiceNoteUrl : undefined,
    status: REFERRAL_STATUS.ACCEPTED,
    statusHistory: [{ status: REFERRAL_STATUS.ACCEPTED, by: 'patient' }],
  });

  createNotification({
    userId: provider._id,
    userType: 'doctor',
    type: 'referral',
    title: 'New referral received',
    message: `${referrerName(gp)} referred ${details.name}${referral.patient.age != null ? `, ${referral.patient.age}y` : ''} to you.`,
    data: { referralId: referral._id.toString() },
    priority: 'high',
    actionUrl: '/doctor/referrals',
    sendEmail: false,
  }).catch((e) => console.error('Referral notification error:', e.message));

  const providerLabel = [provider.firstName, provider.lastName].filter(Boolean).join(' ').trim();
  const providerDisplay = (provider.providerType || 'consultant_doctor') === 'consultant_doctor' ? `Dr. ${providerLabel}` : providerLabel;
  notifyAllAdmins({
    type: 'referral',
    title: 'New Referral Sent',
    message: `${referrerName(gp)} referred ${details.name} to ${providerDisplay}.`,
    data: { referralId: referral._id.toString(), providerId: provider._id.toString() },
    priority: 'medium',
    actionUrl: '/admin/referrals',
    icon: 'referral',
  }).catch((e) => console.error('Admin referral notification error:', e.message));

  return res.status(201).json({ success: true, message: 'Referral sent successfully.', data: { referral } });
});

// GET /api/patients/referrals?status=&tab=&page=&limit=
exports.getReferrals = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const filter = { referrerId: req.user._id };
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
    Referral.find(filter)
      .populate('providerId', PROVIDER_SELECT)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Referral.countDocuments(filter),
    Referral.aggregate([{ $match: { referrerId: req.user._id } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Referral.countDocuments({
      referrerId: req.user._id,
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

  return res.status(200).json({
    success: true,
    data: {
      items,
      counts: countsMap,
      tabCounts,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    },
  });
});

// GET /api/patients/referrals/:id
exports.getReferralById = asyncHandler(async (req, res) => {
  const referral = await Referral.findOne({ _id: req.params.id, referrerId: req.user._id })
    .populate('providerId', PROVIDER_SELECT)
    .lean();
  if (!referral) return res.status(404).json({ success: false, message: 'Referral not found.' });
  return res.status(200).json({ success: true, data: { referral } });
});

// PATCH /api/patients/referrals/:id/cancel  (only while still pending)
exports.cancelReferral = asyncHandler(async (req, res) => {
  const referral = await Referral.findOne({ _id: req.params.id, referrerId: req.user._id });
  if (!referral) return res.status(404).json({ success: false, message: 'Referral not found.' });
  if (![REFERRAL_STATUS.PENDING, REFERRAL_STATUS.ACCEPTED].includes(referral.status)) {
    return res.status(400).json({ success: false, message: 'Only pending or accepted referrals can be cancelled.' });
  }
  referral.status = REFERRAL_STATUS.CANCELLED;
  referral.statusHistory.push({ status: REFERRAL_STATUS.CANCELLED, by: 'patient', note: req.body?.reason });
  await referral.save();

  createNotification({
    userId: referral.providerId,
    userType: 'doctor',
    type: 'referral',
    title: 'Referral cancelled',
    message: `The referral for ${referral.patient.name} was cancelled by the referring doctor.`,
    data: { referralId: referral._id.toString() },
    actionUrl: '/doctor/referrals',
    sendEmail: false,
  }).catch((e) => console.error('Referral notification error:', e.message));

  return res.status(200).json({ success: true, message: 'Referral cancelled.', data: { referral } });
});

// PATCH /api/patients/referrals/:id  (only while still pending; the provider cannot be changed)
exports.updateReferral = asyncHandler(async (req, res) => {
  const referral = await Referral.findOne({ _id: req.params.id, referrerId: req.user._id });
  if (!referral) return res.status(404).json({ success: false, message: 'Referral not found.' });
  if (![REFERRAL_STATUS.PENDING, REFERRAL_STATUS.ACCEPTED].includes(referral.status)) {
    return res.status(400).json({ success: false, message: 'Only pending or accepted referrals can be modified.' });
  }

  const { forSelf = false, patient = {}, clinicalNote = '', voiceNoteUrl } = req.body;
  const { error, details } = readPatient(req.user, forSelf, patient);
  if (error) return res.status(400).json({ success: false, message: error });

  referral.forSelf = Boolean(forSelf);
  referral.patient = details;
  referral.clinicalNote = String(clinicalNote || '').trim();
  // undefined keeps the current voice note, an empty string removes it
  if (voiceNoteUrl === '') referral.voiceNoteUrl = undefined;
  else if (isVoiceNoteUrl(voiceNoteUrl)) referral.voiceNoteUrl = voiceNoteUrl;
  await referral.save();

  createNotification({
    userId: referral.providerId,
    userType: 'doctor',
    type: 'referral',
    title: 'Referral updated',
    message: `${referrerName(req.user)} updated the referral for ${details.name}.`,
    data: { referralId: referral._id.toString() },
    actionUrl: '/doctor/referrals',
    sendEmail: false,
  }).catch((e) => console.error('Referral notification error:', e.message));

  return res.status(200).json({ success: true, message: 'Referral updated.', data: { referral } });
});
