const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { registerModel, ROLES } = require('../utils/getModelForRole');

const generalPractitionerSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    password: { type: String, minlength: 8 },
    referenceName: { type: String, trim: true },
    referralCode: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    referredBy: {
      userId: { type: mongoose.Schema.Types.ObjectId },
      role: { type: String, enum: ['patient', 'doctor'] },
      code: { type: String, uppercase: true, trim: true },
      name: { type: String, trim: true },
    },
    registeringAs: { type: String, enum: ['doctor', 'marketing_person', 'insurance_agent', 'social_worker', 'pro', 'other'], default: 'doctor' },
    // Professional details
    degree: { type: String, trim: true },
    profession: { type: String, trim: true },
    experienceYears: { type: Number, min: 0 },
    qualification: { type: String, trim: true },
    languages: [{ type: String, trim: true }],
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['male', 'female', 'other', 'prefer_not_to_say'] },
    bloodGroup: {
      type: String,
      trim: true,
      uppercase: true,
      enum: [
        'A+',
        'A-',
        'B+',
        'B-',
        'AB+',
        'AB-',
        'O+',
        'O-',
        'UNKNOWN',
      ],
      default: undefined,
    },
    profileImage: { type: String, trim: true },
    address: {
      line1: { type: String, trim: true },
      line2: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
      country: { type: String, trim: true },
    },
    emergencyContact: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      relation: { type: String, trim: true },
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
    // FCM Push Notification Tokens
    fcmTokens: { type: [String], default: [] },       // Web browser tokens
    fcmTokenMobile: { type: [String], default: [] },  // Mobile app tokens
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform: (_, ret) => {
        delete ret.password;
        return ret;
      },
    },
  }
);

generalPractitionerSchema.pre('save', async function encryptPassword(next) {
  if (!this.isModified('password') || !this.password) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
  } catch (error) {
    return next(error);
  }
});

generalPractitionerSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Collection: generalpractitioners. Consultants have their own schema (Doctor.js).
// The auth role stays 'patient' so existing API routes keep working.
const GeneralPractitioner = mongoose.model('GeneralPractitioner', generalPractitionerSchema);

registerModel(ROLES.PATIENT, GeneralPractitioner);

module.exports = GeneralPractitioner;


