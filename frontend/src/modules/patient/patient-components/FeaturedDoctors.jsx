import { useEffect, useState } from 'react'
import { IoStar } from 'react-icons/io5'
import { getFeaturedDoctors } from '../patient-services/patientService'
import DoctorCard from './DoctorCard'

/** Doctors the admin has starred, optionally filtered by speciality. Hidden when there are none. */
const FeaturedDoctors = ({ specialty = '', className = '' }) => {
  const [doctors, setDoctors] = useState([])

  useEffect(() => {
    let active = true
    getFeaturedDoctors()
      .then((data) => active && setDoctors(Array.isArray(data) ? data : []))
      .catch((error) => console.warn('Could not load featured doctors:', error))
    return () => { active = false }
  }, [])

  const target = specialty.trim().toLowerCase()
  const visible = target
    ? doctors.filter((d) => String(d.specialization || '').toLowerCase().includes(target))
    : doctors

  if (!visible.length) return null

  return (
    <section className={`min-w-0 ${className}`.trim()}>
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-secondary">
        <IoStar className="h-5 w-5 text-amber-500" /> Featured Doctors
      </h2>
      <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {visible.map((d) => <DoctorCard key={d._id} doctor={d} className="w-72 shrink-0 snap-start" />)}
      </div>
    </section>
  )
}

export default FeaturedDoctors
