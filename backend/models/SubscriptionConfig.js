const mongoose = require('mongoose');

// Singleton: durations/discounts and GST for subscription pricing (admin editable)
const DEFAULT_DURATIONS = [
  { key: 'monthly', label: 'Monthly', months: 1, discountPercent: 0 },
  { key: 'quarterly', label: 'Quarterly', months: 3, discountPercent: 5 },
  { key: 'half_yearly', label: 'Half-Yearly', months: 6, discountPercent: 10 },
  { key: 'yearly', label: 'Yearly', months: 12, discountPercent: 20 },
];

const subscriptionConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    durations: {
      type: [
        {
          _id: false,
          key: { type: String, required: true },
          label: { type: String, required: true },
          months: { type: Number, required: true, min: 1 },
          discountPercent: { type: Number, default: 0, min: 0, max: 100 },
        },
      ],
      default: DEFAULT_DURATIONS,
    },
    gstPercent: { type: Number, default: 0, min: 0, max: 100 },
  },
  { timestamps: true, versionKey: false }
);

subscriptionConfigSchema.statics.getConfig = async function () {
  let doc = await this.findOne({ key: 'default' });
  if (!doc) doc = await this.create({ key: 'default' });
  return doc;
};

module.exports = mongoose.model('SubscriptionConfig', subscriptionConfigSchema);
