const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan' },
    // Snapshots, so later plan edits don't change history
    planCode: { type: String, required: true },
    planName: { type: String },
    durationKey: { type: String, required: true },
    durationLabel: { type: String },
    months: { type: Number, required: true },
    monthlyPrice: { type: Number, required: true },
    discountPercent: { type: Number, default: 0 },
    amount: { type: Number, required: true }, // after discount, before GST
    gstAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'active', 'expired', 'cancelled'], default: 'pending', index: true },
    startsAt: { type: Date },
    expiresAt: { type: Date, index: true },
    payment: {
      method: { type: String, enum: ['razorpay', 'manual'] },
      orderId: { type: String },
      paymentId: { type: String },
      note: { type: String },
      activatedBy: { type: mongoose.Schema.Types.ObjectId },
    },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('Subscription', subscriptionSchema);
