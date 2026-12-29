const Announcement = require('../../models/Announcement');
const Referral = require('../../models/Referral');
const Patient = require('../../models/GeneralPractitioner');
const asyncHandler = require('../../middleware/asyncHandler');

// @desc    Get all announcements relevant to the patient
// @route   GET /api/patients/announcements
// @access  Private (Patient)
exports.getAnnouncements = asyncHandler(async (req, res) => {
  const { id: patientId } = req.auth;

  // 1. Get user's account sub-type and IDs of providers this GP has referred patients to
  const [currentUser, referrals] = await Promise.all([
    Patient.findById(patientId).select('registeringAs').lean(),
    Referral.find({ referrerId: patientId }).select('providerId'),
  ]);
  const doctorIds = [...new Set(referrals.map(r => r.providerId.toString()))];
  const isSupportingPartner = Boolean(currentUser?.registeringAs && currentUser.registeringAs !== 'doctor');

  // 2. Find relevant announcements
  const targetFilters = [
    { targetType: 'all' },
    { targetType: 'both' },
    isSupportingPartner
      ? { targetType: 'supporting_partners' }
      : { targetType: 'patients' },
    {
      targetType: 'my_patients',
      senderRole: 'Doctor',
      senderId: { $in: doctorIds }
    },
    {
      targetType: 'specific_patients',
      targetPatients: patientId
    }
  ];

  const announcements = await Announcement.find({
    isActive: true,
    approvalStatus: 'approved',
    $and: [
      {
        $or: targetFilters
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
