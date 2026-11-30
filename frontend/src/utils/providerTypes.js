// Fixed list of provider types a Consultant account can be (mirrors backend PROVIDER_TYPES)
export const PROVIDER_TYPES = {
  CONSULTANT_DOCTOR: 'consultant_doctor',
  SONOGRAPHY_CENTRE: 'sonography_centre',
  XRAY_CENTRE: 'xray_centre',
  MRI_CENTRE: 'mri_centre',
  INSURANCE_AGENT: 'insurance_agent',
  MARKETING_PERSON: 'marketing_person',
}

export const PROVIDER_TYPE_OPTIONS = [
  { value: PROVIDER_TYPES.CONSULTANT_DOCTOR, label: 'Consultant Doctor', hint: 'Receives referrals as a specialist' },
  { value: PROVIDER_TYPES.SONOGRAPHY_CENTRE, label: 'Sonography Centre', hint: 'Diagnostic centre' },
  { value: PROVIDER_TYPES.XRAY_CENTRE, label: 'X-ray Centre', hint: 'Diagnostic centre' },
  { value: PROVIDER_TYPES.MRI_CENTRE, label: 'MRI Centre', hint: 'Diagnostic centre' },
  { value: PROVIDER_TYPES.INSURANCE_AGENT, label: 'Insurance Agent', hint: 'View-only access' },
  { value: PROVIDER_TYPES.MARKETING_PERSON, label: 'Marketing Person', hint: 'View-only access' },
]

export const isCentreType = (type) =>
  [PROVIDER_TYPES.SONOGRAPHY_CENTRE, PROVIDER_TYPES.XRAY_CENTRE, PROVIDER_TYPES.MRI_CENTRE].includes(type)

export const getProviderTypeLabel = (type) =>
  PROVIDER_TYPE_OPTIONS.find((o) => o.value === type)?.label || 'Consultant Doctor'
