const crypto = require('crypto');
const GeneralPractitioner = require('../models/GeneralPractitioner');
const Doctor = require('../models/Doctor');
const { ROLES } = require('./constants');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomSuffix = (length = 5) => {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
};

const formatDisplayName = (user, role) => {
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  if (!full) return 'RefNex Member';
  if (role === ROLES.PATIENT) {
    return (user.registeringAs || 'doctor') === 'doctor' ? `Dr. ${full}` : full;
  }
  return !user.providerType || user.providerType === 'consultant_doctor' ? `Dr. ${full}` : full;
};

const isCodeTaken = async (code) => {
  const [gp, doc] = await Promise.all([
    GeneralPractitioner.exists({ referralCode: code }),
    Doctor.exists({ referralCode: code }),
  ]);
  return Boolean(gp || doc);
};

/**
 * Generate a unique referral code (e.g., RFX7K9M2).
 */
const generateUniqueReferralCode = async () => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = `RFX${randomSuffix(5)}`;
    if (!(await isCodeTaken(code))) {
      return code;
    }
  }
  return `RFX${randomSuffix(7)}`;
};

/**
 * Lazily ensure an existing user document has a referralCode.
 */
const ensureUserReferralCode = async (user) => {
  if (!user) return null;
  if (user.referralCode) return user.referralCode;
  const code = await generateUniqueReferralCode();
  user.referralCode = code;
  await user.save({ validateBeforeSave: false });
  return code;
};

/**
 * Look up a referrer across Referring Doctors (GeneralPractitioner) and Consultant Doctors (Doctor).
 */
const findReferrerByCode = async (rawCode) => {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return null;

  const gp = await GeneralPractitioner.findOne({ referralCode: code, isActive: true })
    .select('_id firstName lastName referralCode registeringAs')
    .lean();
  if (gp) {
    return {
      user: gp,
      role: ROLES.PATIENT,
      code: gp.referralCode,
      name: formatDisplayName(gp, ROLES.PATIENT),
    };
  }

  const doc = await Doctor.findOne({ referralCode: code, isActive: true })
    .select('_id firstName lastName referralCode providerType')
    .lean();
  if (doc) {
    return {
      user: doc,
      role: ROLES.DOCTOR,
      code: doc.referralCode,
      name: formatDisplayName(doc, ROLES.DOCTOR),
    };
  }

  return null;
};

/**
 * Count total users registered using this user's referral code.
 */
const getReferralCount = async (userId) => {
  if (!userId) return 0;
  const [gpCount, docCount] = await Promise.all([
    GeneralPractitioner.countDocuments({ 'referredBy.userId': userId }),
    Doctor.countDocuments({ 'referredBy.userId': userId }),
  ]);
  return gpCount + docCount;
};

module.exports = {
  generateUniqueReferralCode,
  ensureUserReferralCode,
  findReferrerByCode,
  getReferralCount,
};
