const mongoose = require('mongoose');

// A referring doctor (patient role) following a provider
const followSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'GeneralPractitioner', required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  },
  { timestamps: true, versionKey: false }
);

followSchema.index({ patientId: 1, doctorId: 1 }, { unique: true });

module.exports = mongoose.model('Follow', followSchema);
