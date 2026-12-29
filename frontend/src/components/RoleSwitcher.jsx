import { useNavigate } from 'react-router-dom'
import { IoSwapHorizontalOutline } from 'react-icons/io5'
import { getAuthToken } from '../utils/apiClient'
import { getPatientProfile } from '../modules/patient/patient-services/patientService'
import { getDoctorProfile } from '../modules/doctor/doctor-services/doctorService'

const safeGet = (key) => {
  try {
    return localStorage.getItem(key) || ''
  } catch {
    return ''
  }
}

/**
 * Switch between the General Practitioner ('patient') and Consultant ('doctor')
 * accounts that share one mobile number.
 * - If the other account is already signed in on this device, go straight to it.
 * - Otherwise open the login screen for that role with the phone pre-filled.
 *   If no account exists there yet, that screen moves to Sign Up with the
 *   current account's name, email and phone filled in.
 */
const RoleSwitcher = ({ currentRole, className = '', onSwitch }) => {
  const navigate = useNavigate()
  const targetRole = currentRole === 'doctor' ? 'patient' : 'doctor'
  const targetLabel = targetRole === 'doctor' ? 'Consultant' : 'General Practitioner'
  const mobileTargetLabel = targetRole === 'doctor' ? 'Consultant' : 'GP'

  const loadCurrentProfile = async () => {
    try {
      if (currentRole === 'doctor') {
        const res = await getDoctorProfile()
        return res?.doctor || res || {}
      }
      const res = await getPatientProfile()
      return res?.data?.patient || res?.data || {}
    } catch {
      return {} // switching still works, just without pre-filled details
    }
  }

  const handleSwitch = async () => {
    onSwitch?.()
    if (getAuthToken(targetRole)) {
      navigate(targetRole === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard')
      return
    }
    const { firstName, lastName, email, phone: profilePhone } = await loadCurrentProfile()
    const phone = profilePhone || safeGet(currentRole === 'doctor' ? 'rememberedDoctorPhone' : 'rememberedPatientPhone')
    navigate('/doctor/login?force=1', {
      state: { restoreAuthView: { mode: 'login', userRole: targetRole }, switchPhone: phone, prefill: { firstName, lastName, email, phone } },
    })
  }

  return (
    <button
      type="button"
      onClick={handleSwitch}
      className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-secondary transition hover:border-primary hover:text-primary sm:px-3 sm:text-xs ${className}`}
      title={`Switch to ${targetLabel}`}
    >
      <IoSwapHorizontalOutline className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
      <span className="sm:hidden">Switch to {mobileTargetLabel}</span>
      <span className="hidden sm:inline">Switch to {targetLabel}</span>
    </button>
  )
}

export default RoleSwitcher
