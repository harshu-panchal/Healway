const ROLES = {
  PATIENT: 'patient',
  DOCTOR: 'doctor',
  ADMIN: 'admin',
};

// Fixed list of provider types a Consultant account can be
const PROVIDER_TYPES = {
  CONSULTANT_DOCTOR: 'consultant_doctor',
  RADIOLOGY_CENTRE: 'radiology_centre',
  LABORATORY: 'laboratory',
  OTHER_SPECIALIST: 'other_specialist',
  GENERAL_PRACTITIONER: 'general_practitioner',
  AYURVEDIC_PRACTITIONER: 'ayurvedic_practitioner',
  HOMEOPATHIC_PRACTITIONER: 'homeopathic_practitioner',
  SONOGRAPHY_CENTRE: 'sonography_centre',
  XRAY_CENTRE: 'xray_centre',
  MRI_CENTRE: 'mri_centre',
  INSURANCE_AGENT: 'insurance_agent',
  MARKETING_PERSON: 'marketing_person',
};

// Types that can receive referrals and are listed to GPs
const REFERRABLE_PROVIDER_TYPES = [
  PROVIDER_TYPES.CONSULTANT_DOCTOR,
  PROVIDER_TYPES.RADIOLOGY_CENTRE,
  PROVIDER_TYPES.LABORATORY,
  PROVIDER_TYPES.OTHER_SPECIALIST,
  PROVIDER_TYPES.GENERAL_PRACTITIONER,
  PROVIDER_TYPES.AYURVEDIC_PRACTITIONER,
  PROVIDER_TYPES.HOMEOPATHIC_PRACTITIONER,
  PROVIDER_TYPES.SONOGRAPHY_CENTRE,
  PROVIDER_TYPES.XRAY_CENTRE,
  PROVIDER_TYPES.MRI_CENTRE,
];

const APPROVAL_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
};

const DOCTOR_ACCESS_MODES = {
  ACTIVE: 'active',
  HIDDEN: 'hidden',
  VISIBLE_UNBOOKABLE: 'visible_unbookable',
};

const CONSULTATION_MODES = {
  IN_PERSON: 'in_person',
  VIDEO_CALL: 'video_call',
  VOICE_CALL: 'voice_call',
  HOME_VISIT: 'home_visit',
};

const OTP_CONFIG = {
  OTP_LENGTH: Number(process.env.OTP_LENGTH) || 4,
  OTP_EXPIRY_MINUTES: Number(process.env.OTP_EXPIRY_MINUTES) || 5,
  MAX_ATTEMPTS: Number(process.env.OTP_MAX_ATTEMPTS) || 5,
};

const WITHDRAWAL_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  PAID: 'paid',
};

const JOB_NAMES = {
  ETA_RECALCULATION: 'queue:eta:recalculate',
  AUTO_NOSHOW: 'queue:token:auto-noshow',
  NOTIFICATION_DISPATCH: 'notification:dispatch',
  PAYOUT_RECONCILIATION: 'payments:reconcile',
};

const PASSWORD_RESET_CONFIG = {
  ...OTP_CONFIG,
  RESET_TOKEN_EXPIRY_MINUTES: Number(process.env.PASSWORD_RESET_TOKEN_EXPIRY_MINUTES) || 30,
};

module.exports = {
  ROLES,
  APPROVAL_STATUS,
  PROVIDER_TYPES,
  REFERRABLE_PROVIDER_TYPES,
  DOCTOR_ACCESS_MODES,
  WITHDRAWAL_STATUS,
  JOB_NAMES,
  OTP_CONFIG,
  PASSWORD_RESET_CONFIG,
  CONSULTATION_MODES,
};


