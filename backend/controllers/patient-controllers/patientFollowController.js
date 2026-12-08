const asyncHandler = require('../../middleware/asyncHandler');
const Doctor = require('../../models/Doctor');
const Follow = require('../../models/Follow');
const { isDoctorVisibleToPatients } = require('../../utils/doctorAccess');
const { hasActiveSubscription } = require('../../utils/referralAccess');

// GET /api/patients/doctors/:id/follow
exports.getFollowStatus = asyncHandler(async (req, res) => {
  const [follow, doctor] = await Promise.all([
    Follow.exists({ patientId: req.auth.id, doctorId: req.params.id }),
    Doctor.findById(req.params.id).select('subscription').lean(),
  ]);
  return res.status(200).json({
    success: true,
    data: { isFollowing: Boolean(follow), canFollow: hasActiveSubscription(doctor) },
  });
});

// POST /api/patients/doctors/:id/follow  -> follow or unfollow
exports.toggleFollow = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.id);
  if (!doctor || !isDoctorVisibleToPatients(doctor)) {
    return res.status(404).json({ success: false, message: 'Doctor not found' });
  }
  if (!hasActiveSubscription(doctor)) {
    return res.status(403).json({
      success: false,
      message: 'Followers are available only for subscribed consultants.',
    });
  }

  const key = { patientId: req.auth.id, doctorId: doctor._id };
  const removed = await Follow.findOneAndDelete(key);
  let change = -1;
  if (!removed) {
    // Upsert, so a double tap cannot count the same follow twice
    const result = await Follow.updateOne(key, { $setOnInsert: key }, { upsert: true });
    change = result.upsertedCount ? 1 : 0;
  }

  // The admin can edit the count by hand, so adjust it instead of recounting (never below 0)
  const updated = await Doctor.findOneAndUpdate(
    { _id: doctor._id },
    [{ $set: { followerCount: { $max: [0, { $add: [{ $ifNull: ['$followerCount', 0] }, change] }] } } }],
    { new: true, projection: { followerCount: 1 } }
  ).lean();

  return res.status(200).json({
    success: true,
    data: { isFollowing: !removed, followerCount: updated?.followerCount || 0 },
  });
});
