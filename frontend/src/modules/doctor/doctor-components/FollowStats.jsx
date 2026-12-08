import { useEffect, useState } from 'react'
import { IoEyeOutline, IoPeopleOutline, IoSearchOutline } from 'react-icons/io5'
import { getDoctorProfile } from '../doctor-services/doctorService'
import { PROVIDER_TYPES } from '../../../utils/providerTypes'

const Stat = ({ icon: Icon, label, value, color }) => (
  <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
    <span className="min-w-0">
      <span className="block text-xl font-extrabold text-slate-900">{value}</span>
      <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
    </span>
  </div>
)

/** Profile Views & Category Searched (all consultants) + Followers (paid subscribers only). */
const FollowStats = ({ className = '' }) => {
  const [doctor, setDoctor] = useState(null)

  useEffect(() => {
    let active = true
    getDoctorProfile()
      .then((data) => active && setDoctor(data?.doctor || data))
      .catch((error) => console.warn('Could not load follow stats:', error))
    return () => { active = false }
  }, [])

  if (!doctor) return null
  const isConsultant = (doctor.providerType || PROVIDER_TYPES.CONSULTANT_DOCTOR) === PROVIDER_TYPES.CONSULTANT_DOCTOR
  const hasPaidPlan = Boolean(
    doctor.hasActiveSubscription ||
    (doctor.subscription?.expiresAt && new Date(doctor.subscription.expiresAt) > new Date())
  )

  return (
    <div className={`grid gap-3 ${hasPaidPlan && isConsultant ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'} ${className}`}>
      {hasPaidPlan && (
        <Stat icon={IoPeopleOutline} label="Followers" value={doctor.followerCount || 0} color="bg-primary/10 text-primary-dark" />
      )}
      {isConsultant && (
        <>
          <Stat icon={IoEyeOutline} label="Profile Views" value={doctor.viewCount || 0} color="bg-pink-50 text-pink-600" />
          <Stat icon={IoSearchOutline} label="Category Searched" value={doctor.specializationSearchCount || 0} color="bg-blue-50 text-blue-600" />
        </>
      )}
    </div>
  )
}

export default FollowStats
