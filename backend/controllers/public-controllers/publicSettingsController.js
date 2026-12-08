const asyncHandler = require('../../middleware/asyncHandler');
const AdminSettings = require('../../models/AdminSettings');

const defaultFooterSettings = {
  brandImage: '',
  description: '',
  supportPhone: '',
  supportEmail: '',
  whatsappNumber: '',
  facebookUrl: '',
  twitterUrl: '',
  linkedinUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  lastUpdatedAt: null,
};

// GET /api/public/settings/branding  (app name, tagline and logo - managed by admin)
exports.getBranding = asyncHandler(async (req, res) => {
  const settings = await AdminSettings.getSettings();
  const platform = settings.platformSettings?.toObject?.() || settings.platformSettings || {};
  res.set('Cache-Control', 'public, max-age=60');
  return res.status(200).json({
    success: true,
    data: {
      appName: platform.name || 'RefNex',
      tagline: platform.tagline || 'The Future of Doctor Referrals',
      logoUrl: platform.logo || '',
    },
  });
});

// GET /api/public/settings/footer
exports.getFooterSettings = asyncHandler(async (req, res) => {
  const settings = await AdminSettings.getSettings();

  return res.status(200).json({
    success: true,
    data: {
      ...defaultFooterSettings,
      ...(settings.footerSettings?.toObject?.() || settings.footerSettings || {}),
    },
  });
});
