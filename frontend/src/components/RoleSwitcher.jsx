import { useNavigate } from 'react-router-dom'
import { IoSwapHorizontalOutline } from 'react-icons/io5'
import { getAuthToken } from '../utils/apiClient'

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
 * - Otherwise open the login screen for that role with the phone pre-filled
 *   (the user can switch to Sign Up there if no profile exists yet).
 */
const RoleSwitcher = ({ currentRole, className = '', onSwitch }) => {
  const navigate = useNavigate()
  const targetRole = currentRole === 'doctor' ? 'patient' : 'doctor'
  const targetLabel = targetRole === 'doctor' ? 'Consultant' : 'General Practitioner'

  const handleSwitch = () => {
    onSwitch?.()
    if (getAuthToken(targetRole)) {
      navigate(targetRole === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard')
      return
    }
    const phone = safeGet(currentRole === 'doctor' ? 'rememberedDoctorPhone' : 'rememberedPatientPhone')
    navigate('/doctor/login?force=1', {
      state: { restoreAuthView: { mode: 'login', userRole: targetRole }, switchPhone: phone },
    })
  }

  return (
    <button
      type="button"
      onClick={handleSwitch}
      className={`flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-secondary transition hover:border-primary hover:text-primary ${className}`}
      title={`Switch to ${targetLabel}`}
    >
      <IoSwapHorizontalOutline className="h-4 w-4" aria-hidden="true" />
      <span>Switch to {targetLabel}</span>
    </button>
  )
}

export default RoleSwitcher
