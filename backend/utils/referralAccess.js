const { APPROVAL_STATUS, REFERRABLE_PROVIDER_TYPES } = require('./constants');
const { isDoctorVisibleToPatients, getDoctorAccessMode } = require('./doctorAccess');
const { DOCTOR_ACCESS_MODES } = require('./constants');

/**
 * A provider can receive referrals when it is an approved, active, referrable type
 * (consultant doctor / sonography / X-ray / MRI centre) with an active subscription.
 */
const hasActiveSubscription = (provider) =>
  Boolean(provider?.subscription?.expiresAt && new Date(provider.subscription.expiresAt) > new Date());

const getReferralBlockReason = (provider) => {
  if (!provider || !isDoctorVisibleToPatients(provider)) return 'Provider not found.';
  if (provider.status !== APPROVAL_STATUS.APPROVED) return 'Provider is not approved yet.';
  if (getDoctorAccessMode(provider) !== DOCTOR_ACCESS_MODES.ACTIVE) return 'Provider is not accepting referrals right now.';
  if (!REFERRABLE_PROVIDER_TYPES.includes(provider.providerType || 'consultant_doctor')) {
    return 'This provider type cannot receive referrals.';
  }
  if (!hasActiveSubscription(provider)) return 'This provider does not have an active plan, so referrals cannot be sent right now.';
  return null;
};

const canReceiveReferrals = (provider) => !getReferralBlockReason(provider);

module.exports = { canReceiveReferrals, getReferralBlockReason, hasActiveSubscription };
