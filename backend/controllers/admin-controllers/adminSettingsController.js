const asyncHandler = require('../../middleware/asyncHandler');
const AdminSettings = require('../../models/AdminSettings');

// GET /api/admin/settings
exports.getSettings = asyncHandler(async (req, res) => {
  const settings = await AdminSettings.getSettings();

  return res.status(200).json({
    success: true,
    data: settings,
  });
});

// PATCH /api/admin/settings
exports.updateSettings = asyncHandler(async (req, res) => {
  const updateData = req.body;
  const settings = await AdminSettings.getSettings();

  // Handle nested object merges manually to ensure Mongoose detects changes
  if (updateData.platformSettings) {
    const freshPlatform = {
      ...(settings.platformSettings?.toObject?.() || settings.platformSettings || {}),
      ...updateData.platformSettings,
    };
    settings.platformSettings = freshPlatform;
    settings.markModified('platformSettings');
  }

  if (updateData.notificationSettings) {
    const freshNotification = {
      ...(settings.notificationSettings?.toObject?.() || settings.notificationSettings || {}),
      ...updateData.notificationSettings,
    };
    settings.notificationSettings = freshNotification;
    settings.markModified('notificationSettings');
  }

  if (updateData.legalContent) {
    const freshLegal = {
      ...(settings.legalContent?.toObject?.() || settings.legalContent || {}),
      ...updateData.legalContent,
      lastUpdatedAt: new Date(),
    };
    settings.legalContent = freshLegal;
    settings.markModified('legalContent');
  }

  if (updateData.footerSettings) {
    const freshFooter = {
      ...(settings.footerSettings?.toObject?.() || settings.footerSettings || {}),
      ...updateData.footerSettings,
      lastUpdatedAt: new Date(),
    };
    settings.footerSettings = freshFooter;
    settings.markModified('footerSettings');
  }

  // Handle remaining top-level fields
  const handled = ['platformSettings', 'notificationSettings', 'legalContent', 'footerSettings'];
  Object.keys(updateData).forEach(key => {
    if (!handled.includes(key)) {
      settings[key] = updateData[key];
    }
  });

  await settings.save();

  return res.status(200).json({
    success: true,
    message: 'Settings updated successfully',
    data: settings,
  });
});


