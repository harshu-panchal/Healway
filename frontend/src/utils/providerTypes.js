// Fixed list of provider types a Consultant account can be (mirrors backend PROVIDER_TYPES)
export const PROVIDER_TYPES = {
  CONSULTANT_DOCTOR: 'consultant_doctor',
  RADIOLOGY_CENTRE: 'radiology_centre',
  LABORATORY: 'laboratory',
  OTHER_SPECIALIST: 'other_specialist',
  GENERAL_PRACTITIONER: 'general_practitioner',
  AYURVEDIC_PRACTITIONER: 'ayurvedic_practitioner',
  HOMEOPATHIC_PRACTITIONER: 'homeopathic_practitioner',
  SONOGRAPHY_CENTRE: 'sonography_centre',
  XRAY_CENTRE: 'xray_centre',
  MRI_CENTRE: 'mri_centre',
  INSURANCE_AGENT: 'insurance_agent',
  MARKETING_PERSON: 'marketing_person',
}

export const PROVIDER_TYPE_OPTIONS = [
  { value: PROVIDER_TYPES.CONSULTANT_DOCTOR, label: 'Consultant Doctor', hint: 'Receives referrals as a specialist' },
  { value: PROVIDER_TYPES.GENERAL_PRACTITIONER, label: 'General Practitioner', hint: 'Primary care & family physician' },
  { value: PROVIDER_TYPES.AYURVEDIC_PRACTITIONER, label: 'Ayurvedic Practitioner', hint: 'Ayurvedic medicine specialist' },
  { value: PROVIDER_TYPES.HOMEOPATHIC_PRACTITIONER, label: 'Homeopathic Practitioner', hint: 'Homeopathic medicine specialist' },
  { value: PROVIDER_TYPES.RADIOLOGY_CENTRE, label: 'Radiology Centre', hint: 'Diagnostic centre' },
  { value: PROVIDER_TYPES.LABORATORY, label: 'Laboratory', hint: 'Diagnostic centre' },
  { value: PROVIDER_TYPES.OTHER_SPECIALIST, label: 'Other Specialist', hint: 'Allied & other healthcare specialists' },
]

const LEGACY_PROVIDER_LABELS = {
  [PROVIDER_TYPES.SONOGRAPHY_CENTRE]: 'Sonography Centre',
  [PROVIDER_TYPES.XRAY_CENTRE]: 'X-ray Centre',
  [PROVIDER_TYPES.MRI_CENTRE]: 'MRI Centre',
  [PROVIDER_TYPES.INSURANCE_AGENT]: 'Insurance Agent',
  [PROVIDER_TYPES.MARKETING_PERSON]: 'Marketing Person',
}

// "I am registering as" choices for a Referring Doctor / Supporting Partner account
export const REFERRER_TYPE_OPTIONS = [
  { value: 'doctor', label: 'Doctor' },
  { value: 'marketing_person', label: 'Marketing Person' },
  { value: 'insurance_agent', label: 'Insurance Agent' },
  { value: 'social_worker', label: 'Social Worker' },
  { value: 'pro', label: 'P.R.O.' },
  { value: 'other', label: 'Other' },
]

export const SUPPORTING_PARTNER_TYPE_OPTIONS = REFERRER_TYPE_OPTIONS.filter((o) => o.value !== 'doctor')

export const isCentreType = (type) =>
  [
    PROVIDER_TYPES.RADIOLOGY_CENTRE,
    PROVIDER_TYPES.LABORATORY,
    PROVIDER_TYPES.SONOGRAPHY_CENTRE,
    PROVIDER_TYPES.XRAY_CENTRE,
    PROVIDER_TYPES.MRI_CENTRE,
  ].includes(type)

export const inferProviderTypeFromSpecialization = (name) => {
  const value = String(name || '').trim()
  if (/^laborator(y|ies)$/i.test(value)) return PROVIDER_TYPES.LABORATORY
  if (/^(radiology|sonography|x-?ray|mri)\s*cent(re|er)s?$/i.test(value)) return PROVIDER_TYPES.RADIOLOGY_CENTRE
  if (/^other\s*specialists?$/i.test(value)) return PROVIDER_TYPES.OTHER_SPECIALIST
  return PROVIDER_TYPES.CONSULTANT_DOCTOR
}

export const isCentreSpecialization = (name) =>
  [PROVIDER_TYPES.RADIOLOGY_CENTRE, PROVIDER_TYPES.LABORATORY].includes(
    inferProviderTypeFromSpecialization(name)
  )

export const isCentreProvider = (provider) =>
  isCentreType(provider?.providerType) || isCentreSpecialization(provider?.specialization)

export const getCentreKindLabel = (provider) => {
  const inferred = inferProviderTypeFromSpecialization(provider?.specialization)
  if (provider?.providerType === PROVIDER_TYPES.LABORATORY || inferred === PROVIDER_TYPES.LABORATORY) {
    return 'Lab Name'
  }
  if (
    isCentreType(provider?.providerType) ||
    inferred === PROVIDER_TYPES.RADIOLOGY_CENTRE
  ) {
    return 'Radiology Centre Name'
  }
  return 'Centre Name'
}

export const getProviderTypeLabel = (type) =>
  PROVIDER_TYPE_OPTIONS.find((o) => o.value === type)?.label || LEGACY_PROVIDER_LABELS[type] || 'Consultant Doctor'
