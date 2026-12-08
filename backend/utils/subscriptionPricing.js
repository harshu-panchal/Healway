const SubscriptionPlan = require('../models/SubscriptionPlan');
const SubscriptionConfig = require('../models/SubscriptionConfig');

const DEFAULT_PLANS = [
  ['B1', '1 Branch', 1, 1, 999],
  ['B2', '2 Branches', 2, 2, 1499],
  ['B3', '3 Branches', 3, 3, 1999],
  ['B4', '4-5 Branches', 4, 5, 2499],
  ['B5', '6-10 Branches', 6, 10, 3499],
  ['B6', '11-20 Branches', 11, 20, 4999],
  ['B7', '21-30 Branches', 21, 30, 6499],
  ['B8', '31-40 Branches', 31, 40, 7999],
  ['B9', '41-50 Branches', 41, 50, 9499],
  ['B10', '51-100 Branches', 51, 100, 12999],
];

/** Seed default plans/config the first time they are needed. */
const ensureDefaults = async () => {
  if ((await SubscriptionPlan.estimatedDocumentCount()) === 0) {
    await SubscriptionPlan.insertMany(
      DEFAULT_PLANS.map(([code, name, minBranches, maxBranches, monthlyPrice], i) => ({
        code, name, minBranches, maxBranches, monthlyPrice, sortOrder: i,
      })),
      { ordered: false }
    ).catch(() => {});
  }
  return SubscriptionConfig.getConfig();
};

/**
 * total = monthly x months, less duration discount, plus GST.
 * e.g. B1 quarterly: 999 x 3 = 2997, 5% off = 2847 (matches the pricing calculator).
 */
const computePrice = (plan, duration, gstPercent = 0) => {
  const gross = plan.monthlyPrice * duration.months;
  const discount = (gross * (duration.discountPercent || 0)) / 100;
  const amount = Math.round(gross - discount);
  const gstAmount = Math.round((amount * (gstPercent || 0)) / 100);
  return { gross, discountAmount: Math.round(discount), amount, gstAmount, totalAmount: amount + gstAmount };
};

const addMonths = (date, months) => {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
};

module.exports = { ensureDefaults, computePrice, addMonths, DEFAULT_PLANS };
