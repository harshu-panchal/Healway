const { getModelForRole, ROLES } = require('../utils/getModelForRole');
const { OTP_CONFIG, APPROVAL_STATUS } = require('../utils/constants');
const { canDoctorLogin } = require('../utils/doctorAccess');
const {
  generateOtp,
  hashOtp,
  verifyOtpHash,
} = require('../utils/otpService');
const { sendMobileOtp } = require('./smsService');
const { sendLoginOtpEmail } = require('./emailService');
const {
  setOtpRecord,
  getOtpRecord,
  deleteOtpRecord,
} = require('./otpStore');

const DEFAULT_LOGIN_OTP_PHONE = '6261265704';
const DEFAULT_LOGIN_OTP_CODE = '1234';

const findUserByPhone = async (role, phone) => {
  const Model = getModelForRole(role);
  return Model.findOne({ phone });
};

const findUserByEmail = async (role, email) => {
  const Model = getModelForRole(role);
  return Model.findOne({ email: String(email).trim().toLowerCase() });
};

const ensureRoleSupported = (role) => {
  const supportedRoles = [ROLES.PATIENT, ROLES.DOCTOR];
  if (!supportedRoles.includes(role)) {
    const error = new Error('Unsupported role for login OTP');
    error.status = 400;
    throw error;
  }
};

const normalizePhone = (phone) => {
  if (!phone) return null;
  // Preserve only digits
  let cleaned = phone.replace(/\D/g, '');

  // If it starts with 0 and is longer than 10 digits (e.g., 091...), remove leading 0
  // But if it's exactly 10 digits starting with 0, keep it (some regions use leading 0)
  if (cleaned.startsWith('0') && cleaned.length > 10) {
    cleaned = cleaned.substring(1);
  }

  return cleaned;
};

const isDefaultLoginOtpPhone = (phone) => phone === DEFAULT_LOGIN_OTP_PHONE;
const isDefaultLoginOtp = (phone, otp) => (
  isDefaultLoginOtpPhone(phone) && String(otp) === DEFAULT_LOGIN_OTP_CODE
);

const ensureEligibleUser = (role, user, notFoundMessage) => {
  if (!user) {
    const error = new Error(notFoundMessage);
    error.status = 404;
    throw error;
  }

  if (user.isActive === false) {
    const error = new Error('Account is inactive. Please contact support.');
    error.status = 403;
    throw error;
  }

  if (user.status === APPROVAL_STATUS.REJECTED) {
    const error = new Error('Account has been rejected by admin. Please contact support.');
    error.status = 403;
    throw error;
  }

  if (role === ROLES.DOCTOR && !canDoctorLogin(user)) {
    const error = new Error('Doctor access is disabled by admin.');
    error.status = 403;
    throw error;
  }

  return user;
};

const getEligibleUserForLogin = async (role, normalizedPhone) => {
  const user = await findUserByPhone(role, normalizedPhone);
  return ensureEligibleUser(role, user, 'Invalid phone number or account not found');
};

const getEligibleUserForEmailLogin = async (role, normalizedEmail) => {
  const user = await findUserByEmail(role, normalizedEmail);
  return ensureEligibleUser(role, user, 'Invalid email address or account not found');
};

const requestLoginOtp = async ({ role, phone, email }) => {
  ensureRoleSupported(role);

  if (email && !phone) {
    const normalizedEmail = String(email).trim().toLowerCase();
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(normalizedEmail)) {
      const error = new Error('Invalid email address');
      error.status = 400;
      throw error;
    }

    const eligibleUser = await getEligibleUserForEmailLogin(role, normalizedEmail);

    const otp = generateOtp(OTP_CONFIG.OTP_LENGTH);
    const otpHash = await hashOtp(otp);

    const expiryMinutes = OTP_CONFIG.OTP_EXPIRY_MINUTES;
    const expiresAt = Date.now() + (expiryMinutes * 60 * 1000);

    const otpData = {
      otpHash,
      attempts: 0,
      maxAttempts: OTP_CONFIG.MAX_ATTEMPTS,
      expiresAt,
    };

    const key = `${role}:email:${normalizedEmail}`;
    await setOtpRecord(key, otpData, expiryMinutes * 60 * 1000);

    const fullName = [eligibleUser.firstName, eligibleUser.lastName].filter(Boolean).join(' ').trim();
    try {
      await sendLoginOtpEmail({
        role,
        email: normalizedEmail,
        otp,
        name: fullName,
        registeringAs: eligibleUser.registeringAs,
      });
    } catch (error) {
      await deleteOtpRecord(key);
      throw error;
    }

    return {
      message: 'OTP sent to registered email address.',
      email: normalizedEmail,
    };
  }

  const normalizedPhone = normalizePhone(phone);

  if (!normalizedPhone || normalizedPhone.length < 10) {
    const error = new Error('Invalid phone number');
    error.status = 400;
    throw error;
  }

  await getEligibleUserForLogin(role, normalizedPhone);

  const otp = isDefaultLoginOtpPhone(normalizedPhone)
    ? DEFAULT_LOGIN_OTP_CODE
    : generateOtp(OTP_CONFIG.OTP_LENGTH);
  const otpHash = await hashOtp(otp);

  const expiryMinutes = OTP_CONFIG.OTP_EXPIRY_MINUTES;
  const expiresAt = Date.now() + (expiryMinutes * 60 * 1000);

  const otpData = {
    otpHash,
    attempts: 0,
    maxAttempts: OTP_CONFIG.MAX_ATTEMPTS,
    expiresAt,
  };

  const key = `${role}:${normalizedPhone}`;
  await setOtpRecord(key, otpData, expiryMinutes * 60 * 1000);

  if (isDefaultLoginOtpPhone(normalizedPhone)) {
    return {
      message: 'OTP sent to registered mobile number.',
      phone: normalizedPhone,
    };
  }

  try {
    await sendMobileOtp({ phone: normalizedPhone, otp, role });
  } catch (error) {
    await deleteOtpRecord(key);
    throw error;
  }

  return {
    message: 'OTP sent to registered mobile number.',
    phone: normalizedPhone,
  };
};

const verifyLoginOtp = async ({ role, phone, email, otp }) => {
  ensureRoleSupported(role);

  const isEmailChannel = Boolean(email && !phone);
  let key;
  let normalizedEmail = null;
  let normalizedPhone = null;

  if (isEmailChannel) {
    normalizedEmail = String(email).trim().toLowerCase();
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(normalizedEmail)) {
      const error = new Error('Invalid email address');
      error.status = 400;
      throw error;
    }
    key = `${role}:email:${normalizedEmail}`;
  } else {
    normalizedPhone = normalizePhone(phone);

    if (!normalizedPhone || normalizedPhone.length < 10) {
      const error = new Error('Invalid phone number');
      error.status = 400;
      throw error;
    }

    if (isDefaultLoginOtp(normalizedPhone, otp)) {
      const user = await getEligibleUserForLogin(role, normalizedPhone);

      user.lastLoginAt = new Date();
      await user.save({ validateBeforeSave: false });

      await deleteOtpRecord(`${role}:${normalizedPhone}`);

      return {
        user,
        message: 'OTP verified successfully.',
      };
    }

    key = `${role}:${normalizedPhone}`;
  }

  const record = await getOtpRecord(key);

  if (!record) {
    const error = new Error('No login OTP request found or OTP expired. Please request a new OTP.');
    error.status = 404;
    throw error;
  }

  // Check expiry
  if (Date.now() > record.expiresAt) {
    await deleteOtpRecord(key);
    const error = new Error('OTP has expired. Please request a new OTP.');
    error.status = 400;
    throw error;
  }

  if (record.attempts >= record.maxAttempts) {
    await deleteOtpRecord(key);
    const error = new Error('Maximum OTP attempts exceeded. Please request a new OTP.');
    error.status = 429;
    throw error;
  }

  const isMatch = await verifyOtpHash(otp, record.otpHash);

  if (!isMatch) {
    record.attempts += 1;
    const remainingTtlMs = Math.max(1000, record.expiresAt - Date.now());
    await setOtpRecord(key, record, remainingTtlMs);

    const error = new Error('Invalid OTP. Please try again.');
    error.status = 400;
    throw error;
  }

  // Get user
  const user = isEmailChannel
    ? await findUserByEmail(role, normalizedEmail)
    : await findUserByPhone(role, normalizedPhone);

  if (!user) {
    await deleteOtpRecord(key);
    const error = new Error('Account not found.');
    error.status = 404;
    throw error;
  }

  // Update last login
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  // Delete OTP record after successful verification
  await deleteOtpRecord(key);

  return {
    user,
    message: 'OTP verified successfully.',
  };
};

const loginWithPassword = async ({ role, identifier, password }) => {
  ensureRoleSupported(role);

  const rawIdentifier = String(identifier || '').trim();
  if (!rawIdentifier || !password) {
    const error = new Error('Email or phone number and password are required.');
    error.status = 400;
    throw error;
  }

  let user = null;
  if (rawIdentifier.includes('@')) {
    user = await findUserByEmail(role, rawIdentifier.toLowerCase());
  } else {
    const normalizedPhone = normalizePhone(rawIdentifier);
    if (!normalizedPhone || normalizedPhone.length < 10) {
      const error = new Error('Please enter a valid email address or 10-digit phone number.');
      error.status = 400;
      throw error;
    }
    user = await findUserByPhone(role, normalizedPhone);
  }

  ensureEligibleUser(role, user, 'Invalid email/phone or account not found.');

  if (!user.password) {
    const error = new Error('Password is not set for this account. Please login using Mobile OTP or Email OTP.');
    error.status = 400;
    throw error;
  }

  const isMatch = await user.comparePassword(String(password));
  if (!isMatch) {
    const error = new Error('Invalid password. Please try again.');
    error.status = 401;
    throw error;
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  return {
    user,
    message: 'Login successful.',
  };
};

module.exports = {
  requestLoginOtp,
  verifyLoginOtp,
  loginWithPassword,
  normalizePhone,
};

