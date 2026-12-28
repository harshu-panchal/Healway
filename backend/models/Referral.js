const mongoose = require('mongoose');

const REFERRAL_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  CONSULTATION_PENDING: 'consultation_pending',
  VISITED: 'visited',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

// Allowed status transitions (a consultant/centre moves a referral forward)
const REFERRAL_TRANSITIONS = {
  [REFERRAL_STATUS.PENDING]: [REFERRAL_STATUS.ACCEPTED, REFERRAL_STATUS.CONSULTATION_PENDING, REFERRAL_STATUS.VISITED, REFERRAL_STATUS.CANCELLED],
  [REFERRAL_STATUS.ACCEPTED]: [REFERRAL_STATUS.CONSULTATION_PENDING, REFERRAL_STATUS.VISITED, REFERRAL_STATUS.CANCELLED],
  [REFERRAL_STATUS.CONSULTATION_PENDING]: [REFERRAL_STATUS.VISITED, REFERRAL_STATUS.CANCELLED],
  [REFERRAL_STATUS.VISITED]: [REFERRAL_STATUS.COMPLETED],
  [REFERRAL_STATUS.COMPLETED]: [],
  [REFERRAL_STATUS.CANCELLED]: [],
};

const referralSchema = new mongoose.Schema(
  {
    // Who made the referral (General Practitioner = 'patient' collection)
    referrerId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    referrerRole: { type: String, enum: ['patient', 'doctor'], default: 'patient' },
    // Who receives it (Consultant account: doctor, centre ...)
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    providerType: { type: String, required: true },
    forSelf: { type: Boolean, default: false },
    patient: {
      name: { type: String, required: true, trim: true, maxlength: 100 },
      age: { type: Number, min: 0, max: 120 },
      gender: { type: String, enum: ['male', 'female', 'other'] },
      mobile: { type: String, required: true, trim: true },
    },
    clinicalNote: { type: String, trim: true, maxlength: 2000 },
    voiceNoteUrl: { type: String, trim: true },
    photos: [{ type: String, trim: true }],
    status: {
      type: String,
      enum: Object.values(REFERRAL_STATUS),
      default: REFERRAL_STATUS.ACCEPTED,
      index: true,
    },
    statusHistory: [
      {
        status: { type: String, enum: Object.values(REFERRAL_STATUS) },
        by: { type: String, enum: ['patient', 'doctor', 'admin'] },
        note: { type: String, trim: true },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, versionKey: false }
);

referralSchema.index({ providerId: 1, status: 1, createdAt: -1 });
referralSchema.index({ referrerId: 1, createdAt: -1 });

const Referral = mongoose.model('Referral', referralSchema);

module.exports = Referral;
module.exports.REFERRAL_STATUS = REFERRAL_STATUS;
module.exports.REFERRAL_TRANSITIONS = REFERRAL_TRANSITIONS;
