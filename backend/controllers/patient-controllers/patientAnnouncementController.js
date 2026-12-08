const Announcement = require('../../models/Announcement');
const Referral = require('../../models/Referral');
const asyncHandler = require('../../middleware/asyncHandler');

// @desc    Get all announcements relevant to the patient
// @route   GET /api/patients/announcements
// @access  Private (Patient)
exports.getAnnouncements = asyncHandler(async (req, res) => {
  const { id: patientId } = req.auth;

  // 1. Get IDs of providers this GP has referred patients to
  const referrals = await Referral.find({ referrerId: patientId }).select('providerId');
  const doctorIds = [...new Set(referrals.map(r => r.providerId.toString()))];

  // 2. Find relevant announcements
  const announcements = await Announcement.find({
    isActive: true,
    approvalStatus: 'approved',
    $and: [
      {
        $or: [
          { targetType: 'all' },
          { targetType: 'both' },
          { targetType: 'patients' },
          {
            targetType: 'my_patients',
            senderRole: 'Doctor',
            senderId: { $in: doctorIds }
          },
          {
            targetType: 'specific_patients',
            targetPatients: patientId
          }
        ]
      },
      {
        $or: [
          { expiryDate: { $exists: false } },
          { expiryDate: null },
          { expiryDate: { $gt: new Date() } }
        ]
      }
    ]
  })
    .populate('senderId', 'firstName lastName name specialization profileImage')
    .sort({ sortOrder: 1, priority: -1, createdAt: -1 });

  res.status(200).json({
    success: true,
    count: announcements.length,
    data: announcements,
  });
});
