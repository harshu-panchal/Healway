const { PROVIDER_TYPES } = require('./constants');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Supports British/American spelling (centre/center), singular/plural, and spacing/hyphenation.
const CATEGORY_ALIASES = [
  {
    primaryProviderType: PROVIDER_TYPES.LABORATORY,
    providerTypes: [PROVIDER_TYPES.LABORATORY],
    namePattern: /^laborator(y|ies)$/i,
    specializationRegex: /^laborator(y|ies)$/i,
  },
  {
    primaryProviderType: PROVIDER_TYPES.RADIOLOGY_CENTRE,
    providerTypes: [
      PROVIDER_TYPES.RADIOLOGY_CENTRE,
      PROVIDER_TYPES.SONOGRAPHY_CENTRE,
      PROVIDER_TYPES.XRAY_CENTRE,
      PROVIDER_TYPES.MRI_CENTRE,
    ],
    namePattern: /^(radiologist|radiology|sonography|x-?ray|mri)(\s*cent(re|er))?s?$/i,
    specializationRegex: /^(radiologist|radiology|sonography|x-?ray|mri)(\s*cent(re|er))?s?$/i,
  },
  {
    primaryProviderType: PROVIDER_TYPES.OTHER_SPECIALIST,
    providerTypes: [PROVIDER_TYPES.OTHER_SPECIALIST],
    namePattern: /^other\s*specialists?$/i,
    specializationRegex: /^other\s*specialists?$/i,
  },
];

const isCategoryMappedSpecialty = (specialtyName) =>
  CATEGORY_ALIASES.some((entry) => entry.namePattern.test(String(specialtyName || '').trim()));

const inferProviderTypeFromSpecialization = (specialtyName) => {
  const trimmed = String(specialtyName || '').trim();
  if (!trimmed) return null;
  const alias = CATEGORY_ALIASES.find((entry) => entry.namePattern.test(trimmed));
  return alias ? alias.primaryProviderType : null;
};

/**
 * Returns a MongoDB filter matching doctors for a given providerType,
 * including consultant doctors whose specialization matches that category name.
 */
const buildProviderTypeFilter = (providerType) => {
  if (!providerType || providerType === 'undefined') return {};

  if (providerType === PROVIDER_TYPES.CONSULTANT_DOCTOR) {
    return {
      $or: [{ providerType: PROVIDER_TYPES.CONSULTANT_DOCTOR }, { providerType: { $exists: false } }],
    };
  }

  const alias = CATEGORY_ALIASES.find((entry) => entry.providerTypes.includes(providerType));
  if (alias) {
    return {
      $or: [
        { providerType: alias.providerTypes.length === 1 ? alias.providerTypes[0] : { $in: alias.providerTypes } },
        { specialization: alias.specializationRegex },
      ],
    };
  }

  return { providerType };
};

/**
 * Returns a MongoDB filter matching doctors for a given specialty name / ID,
 * including providers whose providerType corresponds to that category.
 */
const buildSpecialtyMatchFilter = (specialtyName, { exact = false, specialtyId = null } = {}) => {
  const trimmed = String(specialtyName || '').trim();
  const orConditions = [];

  if (specialtyId) {
    orConditions.push({ specialtyId });
  }

  if (trimmed) {
    const escaped = escapeRegex(trimmed);
    const specRegex = exact ? new RegExp(`^${escaped}$`, 'i') : new RegExp(escaped, 'i');
    orConditions.push({ specialization: specRegex });

    const alias = CATEGORY_ALIASES.find((entry) => entry.namePattern.test(trimmed));
    if (alias) {
      orConditions.push({
        providerType: alias.providerTypes.length === 1 ? alias.providerTypes[0] : { $in: alias.providerTypes },
      });
    }
  }

  if (!orConditions.length) return {};
  return orConditions.length === 1 ? orConditions[0] : { $or: orConditions };
};

module.exports = {
  isCategoryMappedSpecialty,
  inferProviderTypeFromSpecialization,
  buildProviderTypeFilter,
  buildSpecialtyMatchFilter,
};
