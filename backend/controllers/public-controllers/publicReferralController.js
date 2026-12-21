const asyncHandler = require('../../middleware/asyncHandler');
const { findReferrerByCode } = require('../../utils/referralCode');

// GET /api/public/referral/:code
exports.validateReferralCode = asyncHandler(async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  if (!code) {
    return res.status(400).json({
      success: false,
      message: 'Referral code is required.',
    });
  }

  const referrer = await findReferrerByCode(code);
  if (!referrer) {
    return res.status(404).json({
      success: false,
      message: 'Invalid referral code.',
    });
  }

  return res.status(200).json({
    success: true,
    data: {
      valid: true,
      code: referrer.code,
      referrerName: referrer.name,
      referrerRole: referrer.role,
    },
  });
});
