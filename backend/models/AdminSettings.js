const mongoose = require('mongoose');

const adminSettingsSchema = new mongoose.Schema(
  {
    emailNotifications: {
      type: Boolean,
      default: true,
    },
    smsNotifications: {
      type: Boolean,
      default: false,
    },
    pushNotifications: {
      type: Boolean,
      default: true,
    },
    autoVerifyDoctors: {
      type: Boolean,
      default: false,
    },
    requireTwoFactor: {
      type: Boolean,
      default: false,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    maintenanceMessage: {
      type: String,
      trim: true,
    },
    platformSettings: {
      name: { type: String, trim: true, default: 'RefNex' },
      tagline: { type: String, trim: true, default: 'The Future of Doctor Referrals' },
      logo: { type: String, trim: true },
      primaryColor: { type: String, trim: true },
      secondaryColor: { type: String, trim: true },
      contactEmail: { type: String, trim: true },
      contactPhone: { type: String, trim: true },
      supportEmail: { type: String, trim: true },
    },
    notificationSettings: {
      appointmentReminder: { type: Boolean, default: true },
      paymentConfirmation: { type: Boolean, default: true },
      prescriptionReady: { type: Boolean, default: true },
    },
    legalContent: {
      termsOfService: { type: String, default: '' },
      privacyPolicy: { type: String, default: '' },
      patientTermsOfService: { type: String, default: '' },
      patientPrivacyPolicy: { type: String, default: '' },
      doctorTermsOfService: { type: String, default: '' },
      doctorPrivacyPolicy: { type: String, default: '' },
      contactUs: { type: String, default: '' },
      faq: { type: String, default: '' },
      faqItems: [
        {
          question: { type: String, trim: true, default: '' },
          answer: { type: String, trim: true, default: '' },
        },
      ],
      helpCenter: { type: String, default: '' },
      lastUpdatedAt: { type: Date },
    },
    footerSettings: {
      brandImage: { type: String, trim: true, default: '' },
      description: { type: String, trim: true, default: '' },
      supportPhone: { type: String, trim: true, default: '' },
      supportEmail: { type: String, trim: true, default: '' },
      whatsappNumber: { type: String, trim: true, default: '' },
      facebookUrl: { type: String, trim: true, default: '' },
      twitterUrl: { type: String, trim: true, default: '' },
      linkedinUrl: { type: String, trim: true, default: '' },
      instagramUrl: { type: String, trim: true, default: '' },
      youtubeUrl: { type: String, trim: true, default: '' },
      lastUpdatedAt: { type: Date },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

let cachedSettings = null;
let cachedAt = 0;
const SETTINGS_CACHE_TTL_MS = 30 * 1000;

adminSettingsSchema.statics.invalidateCache = function () {
  cachedSettings = null;
  cachedAt = 0;
};

// Ensure only one settings document exists
adminSettingsSchema.statics.getSettings = async function ({ bypassCache = false } = {}) {
  if (!bypassCache && cachedSettings && Date.now() - cachedAt < SETTINGS_CACHE_TTL_MS) {
    return cachedSettings;
  }

  // Always get the first document to avoid issues with multiple settings docs
  let settings = await this.findOne().sort({ createdAt: 1 });

  if (!settings) {
    settings = await this.create({});
  } else if (settings.platformSettings?.name === 'Healway') {
    // One-time rename: records created before the RefNex rebrand still hold the old default name.
    // Only that exact default is replaced, so a name chosen in Admin > Branding is never overwritten.
    settings.platformSettings.name = 'RefNex';
    if (!settings.platformSettings.tagline) {
      settings.platformSettings.tagline = 'The Future of Doctor Referrals';
    }
    settings.markModified('platformSettings');
    await settings.save();
  }

  cachedSettings = settings;
  cachedAt = Date.now();
  return settings;
};

const AdminSettings = mongoose.model('AdminSettings', adminSettingsSchema);

module.exports = AdminSettings;


