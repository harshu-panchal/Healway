export const getDoctorAccessMode = (doctor) => {
  const mode = doctor?.accessMode

  if (mode === 'visible_unbookable' || mode === 'hidden' || mode === 'active') {
    return mode
  }

  return doctor?.isActive === false ? 'hidden' : 'active'
}

// A provider can receive referrals when active and (if the API says so) allowed to receive them
export const canBookDoctor = (doctor) => getDoctorAccessMode(doctor) === 'active' && doctor?.canRefer !== false

export const canShowDoctorProfile = (doctor) => getDoctorAccessMode(doctor) !== 'hidden'

export const canViewFullDoctorProfile = (doctor) => getDoctorAccessMode(doctor) === 'active'

export const getDoctorBookingStatusText = (doctor) => (
  canBookDoctor(doctor)
    ? ''
    : 'This provider is not accepting referrals right now'
)
