const mongoose = require('mongoose');

const specialtySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
    },
    icon: {
      type: String,
      trim: true,
    },
    // Symptom subcategories shown under this specialization (e.g. chest pain, palpitations)
    symptoms: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    doctorCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    searchCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Indexes

const Specialty = mongoose.model('Specialty', specialtySchema);

module.exports = Specialty;

