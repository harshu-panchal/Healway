const asyncHandler = require('../middleware/asyncHandler');
const Doctor = require('../models/Doctor');
const GeneralPractitioner = require('../models/GeneralPractitioner');
const Follow = require('../models/Follow');
const Referral = require('../models/Referral');
const Notification = require('../models/Notification');
const Announcement = require('../models/Announcement');
const DeletedAccount = require('../models/DeletedAccount');

const { REFERRAL_STATUS } = Referral;

// Referrals stay as history for the other side, but nobody can act on open ones any more
const cancelOpenReferrals = (filter, by) =>
  Referral.updateMany(
    { ...filter, status: { $in: [REFERRAL_STATUS.PENDING, REFERRAL_STATUS.ACCEPTED] } },
    {
      $set: { status: REFERRAL_STATUS.CANCELLED },
      $push: { statusHistory: { status: REFERRAL_STATUS.CANCELLED, by, note: 'Account deleted', at: new Date() } },
    }
  );

const recordDeletion = async (Model, role, id, reason) => {
  const account = await Model.findById(id).select('firstName lastName phone email').lean();
  if (!account) return;
  await DeletedAccount.create({
    accountId: id,
    role,
    name: [account.firstName, account.lastName].filter(Boolean).join(' '),
    phone: account.phone,
    email: account.email,
    reason: String(reason || '').trim().slice(0, 500),
  });
};

// DELETE /api/patients/auth/me
exports.deletePatientAccount = asyncHandler(async (req, res) => {
  const { id } = req.auth;
  const follows = await Follow.find({ patientId: id }).select('doctorId').lean();

  await cancelOpenReferrals({ referrerId: id }, 'patient');
  await Doctor.updateMany(
    { _id: { $in: follows.map((f) => f.doctorId) }, followerCount: { $gt: 0 } },
    { $inc: { followerCount: -1 } }
  );
  await Follow.deleteMany({ patientId: id });
  await Notification.deleteMany({ userId: id });
  await recordDeletion(GeneralPractitioner, 'patient', id, req.body?.reason);
  await GeneralPractitioner.findByIdAndDelete(id);

  return res.status(200).json({ success: true, message: 'Your profile has been deleted.' });
});

// DELETE /api/doctors/auth/me
exports.deleteDoctorAccount = asyncHandler(async (req, res) => {
  const { id } = req.auth;

  await cancelOpenReferrals({ providerId: id }, 'doctor');
  await Follow.deleteMany({ doctorId: id });
  await Notification.deleteMany({ userId: id });
  await Announcement.updateMany({ senderId: id }, { $set: { isActive: false } });
  await recordDeletion(Doctor, 'doctor', id, req.body?.reason);
  await Doctor.findByIdAndDelete(id);

  return res.status(200).json({ success: true, message: 'Your profile has been deleted.' });
});
