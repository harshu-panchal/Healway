import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoSearchOutline } from 'react-icons/io5'
import { REFERRAL_CATEGORIES } from '../../../utils/providerCategories'
import { PageHeader, fieldClass } from '../../../components/ui'
import ReferBySpeciality from '../patient-components/ReferBySpeciality'

const PatientCategories = () => {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const go = (type, extra = '') => navigate(`/patient/doctors/list?type=${type}${extra}`)

  const submit = (e) => {
    e.preventDefault()
    const q = search.trim()
    if (q) go('consultant_doctor', `&search=${encodeURIComponent(q)}`)
  }

  return (
    <div>
      <PageHeader title="Refer a patient" subtitle="Choose where you want to refer, or search by doctor name, specialization, hospital, area or city." />

      <form onSubmit={submit} className="relative mb-6 max-w-2xl">
        <IoSearchOutline className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Name, hospital, area or city"
          className={`${fieldClass} !rounded-2xl !py-3.5 pl-12 shadow-sm`}
          aria-label="Search consultants"
        />
      </form>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {REFERRAL_CATEGORIES.map(({ type, label, text, icon: Icon, accent }) => (
          <button
            key={type}
            onClick={() => go(type)}
            className="group relative flex flex-col items-center gap-2 overflow-hidden rounded-2xl border border-slate-200 bg-white px-3 py-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-lg"
          >
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-secondary to-primary opacity-0 transition group-hover:opacity-100" />
            <span className={`flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br text-2xl transition group-hover:scale-110 ${accent}`}><Icon /></span>
            <span className="text-sm font-bold leading-tight text-secondary">{label}</span>
            <span className="line-clamp-2 text-xs leading-snug text-slate-500">{text}</span>
          </button>
        ))}
      </div>

      <div className="mt-8">
        <ReferBySpeciality paginated />
      </div>
    </div>
  )
}

export default PatientCategories
