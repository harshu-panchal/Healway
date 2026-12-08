// Opens the provider profile, where the "Refer Now" button lives.
export const openDoctorBooking = (navigate, doctorId) => {
  const normalizedDoctorId = String(doctorId || '').trim()
  if (!normalizedDoctorId) return false
  navigate(`/patient/doctors/${normalizedDoctorId}`)
  return true
}
