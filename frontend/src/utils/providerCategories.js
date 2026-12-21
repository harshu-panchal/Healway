import { FaBriefcaseMedical, FaFlask, FaUserMd, FaXRay } from 'react-icons/fa'

// Categories a General Practitioner can refer to
export const REFERRAL_CATEGORIES = [
  { type: 'consultant_doctor', label: 'Consultant Doctors', short: 'Consultants', icon: FaUserMd, text: 'Find specialists by specialization or symptom', accent: 'from-primary/15 to-primary/5 text-primary' },
  { type: 'radiology_centre', label: 'Radiology Centres', short: 'Radiology', icon: FaXRay, text: 'X-ray, sonography, CT and MRI imaging centres', accent: 'from-secondary/15 to-secondary/5 text-secondary' },
  { type: 'laboratory', label: 'Laboratories', short: 'Laboratory', icon: FaFlask, text: 'Pathology and diagnostic laboratories', accent: 'from-primary/15 to-secondary/5 text-primary-dark' },
  { type: 'other_specialist', label: 'Other Specialists', short: 'Other Specialists', icon: FaBriefcaseMedical, text: 'Physiotherapy, dietetics, psychology & allied care', accent: 'from-secondary/15 to-primary/5 text-secondary' },
]

export const getCategory = (type) => REFERRAL_CATEGORIES.find((c) => c.type === type) || REFERRAL_CATEGORIES[0]
