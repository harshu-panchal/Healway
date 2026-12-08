const mongoose = require('mongoose');

// Branch-slab plan a consultant / centre can subscribe to (managed by admin)
const subscriptionPlanSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true }, // e.g. B1
    name: { type: String, required: true, trim: true },
    minBranches: { type: Number, required: true, min: 1 },
    maxBranches: { type: Number, required: true, min: 1 },
    monthlyPrice: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
