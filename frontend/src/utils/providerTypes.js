// Fixed list of provider types a Consultant account can be (mirrors backend PROVIDER_TYPES)
export const PROVIDER_TYPES = {
  CONSULTANT_DOCTOR: 'consultant_doctor',
  RADIOLOGY_CENTRE: 'radiology_centre',
  LABORATORY: 'laboratory',
  SONOGRAPHY_CENTRE: 'sonography_centre',
  XRAY_CENTRE: 'xray_centre',
  MRI_CENTRE: 'mri_centre',
  INSURANCE_AGENT: 'insurance_agent',
  MARKETING_PERSON: 'marketing_person',
}

export const PROVIDER_TYPE_OPTIONS = [
  { value: PROVIDER_TYPES.CONSULTANT_DOCTOR, label: 'Consultant Doctor', hint: 'Receives referrals as a specialist' },
  { value: PROVIDER_TYPES.RADIOLOGY_CENTRE, label: 'Radiology Centre', hint: 'Diagnostic centre' },
  { value: PROVIDER_TYPES.LABORATORY, label: 'Laboratory', hint: 'Diagnostic centre' },
]

const LEGACY_PROVIDER_LABELS = {
  [PROVIDER_TYPES.SONOGRAPHY_CENTRE]: 'Sonography Centre',
  [PROVIDER_TYPES.XRAY_CENTRE]: 'X-ray Centre',
  [PROVIDER_TYPES.MRI_CENTRE]: 'MRI Centre',
  [PROVIDER_TYPES.INSURANCE_AGENT]: 'Insurance Agent',
  [PROVIDER_TYPES.MARKETING_PERSON]: 'Marketing Person',
}

// "I am registering as" choices for a Referring Doctor account
export const REFERRER_TYPE_OPTIONS = [
  { value: 'doctor', label: 'Doctor' },
  { value: 'marketing_person', label: 'Marketing Person' },
  { value: 'insurance_agent', label: 'Insurance Agent' },
  { value: 'social_worker', label: 'Social Worker' },
  { value: 'pro', label: 'P.R.O.' },
  { value: 'other', label: 'Other' },
]

export const isCentreType = (type) =>
  [
    PROVIDER_TYPES.RADIOLOGY_CENTRE,
    PROVIDER_TYPES.LABORATORY,
    PROVIDER_TYPES.SONOGRAPHY_CENTRE,
    PROVIDER_TYPES.XRAY_CENTRE,
    PROVIDER_TYPES.MRI_CENTRE,
  ].includes(type)

export const getProviderTypeLabel = (type) =>
  PROVIDER_TYPE_OPTIONS.find((o) => o.value === type)?.label || LEGACY_PROVIDER_LABELS[type] || 'Consultant Doctor'
