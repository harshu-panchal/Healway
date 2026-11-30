import { FaUserMd, FaXRay } from 'react-icons/fa'
import { MdOutlineMonitorHeart } from 'react-icons/md'
import { IoPulseOutline } from 'react-icons/io5'

// Categories a General Practitioner can refer to
export const REFERRAL_CATEGORIES = [
  { type: 'consultant_doctor', label: 'Consultant Doctors', short: 'Consultants', icon: FaUserMd, text: 'Find specialists by specialization or symptom', accent: 'from-primary/15 to-primary/5 text-primary' },
  { type: 'sonography_centre', label: 'Sonography Centres', short: 'Sonography', icon: MdOutlineMonitorHeart, text: 'Ultrasound and sonography centres', accent: 'from-secondary/15 to-secondary/5 text-secondary' },
  { type: 'xray_centre', label: 'X-ray Centres', short: 'X-ray', icon: FaXRay, text: 'X-ray and imaging centres', accent: 'from-primary/15 to-secondary/5 text-primary-dark' },
  { type: 'mri_centre', label: 'MRI Centres', short: 'MRI', icon: IoPulseOutline, text: 'MRI scan centres', accent: 'from-secondary/15 to-primary/5 text-secondary' },
]

export const getCategory = (type) => REFERRAL_CATEGORIES.find((c) => c.type === type) || REFERRAL_CATEGORIES[0]
