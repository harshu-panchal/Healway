import { useEffect, useState } from 'react'
import { IoPeopleOutline, IoSearchOutline } from 'react-icons/io5'
import { getDoctorProfile } from '../doctor-services/doctorService'
import { PROVIDER_TYPES } from '../../../utils/providerTypes'

const Stat = ({ icon: Icon, label, value, color }) => (
  <div className="flex flex-1 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
    <span>
      <span className="block text-xl font-extrabold text-slate-900">{value}</span>
      <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
    </span>
  </div>
)

/** The same followers / searches numbers that referring doctors see on this profile. */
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

  return (
    <div className={`flex gap-3 ${className}`}>
      <Stat icon={IoPeopleOutline} label="Followers" value={doctor.followerCount || 0} color="bg-primary/10 text-primary-dark" />
      {isConsultant && <Stat icon={IoSearchOutline} label="Searches" value={doctor.specializationSearchCount || 0} color="bg-pink-50 text-pink-600" />}
    </div>
  )
}

export default FollowStats
