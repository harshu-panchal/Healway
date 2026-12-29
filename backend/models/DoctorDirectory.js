const mongoose = require('mongoose');

const doctorDirectorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    specialization: { type: String, required: true, trim: true },
    clinicName: { type: String, trim: true, default: '' },
    address: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    profileImage: { type: String, trim: true, default: '' },
    isVerified: { type: Boolean, default: true },
    isSample: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

doctorDirectorySchema.index({ name: 'text', specialization: 'text', clinicName: 'text', address: 'text' });

module.exports = mongoose.model('DoctorDirectory', doctorDirectorySchema);
