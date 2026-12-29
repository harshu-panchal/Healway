const mongoose = require('mongoose');

const directorySpecializationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      default: 'directory_specialization',
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    symptoms: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const DirectorySpecialization = mongoose.model('DirectorySpecialization', directorySpecializationSchema);

module.exports = DirectorySpecialization;
