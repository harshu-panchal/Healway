import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoSearchOutline, IoChevronForwardOutline } from 'react-icons/io5'
import { REFERRAL_CATEGORIES } from '../../../utils/providerCategories'
import { PageHeader, fieldClass } from '../../../components/ui'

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
      <PageHeader title="Refer a patient" subtitle="Choose where you want to refer, or search for a consultant by name." />

      <form onSubmit={submit} className="relative mb-6 max-w-2xl">
        <IoSearchOutline className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search a consultant by name or specialization"
          className={`${fieldClass} !rounded-2xl !py-3.5 pl-12 shadow-sm`}
          aria-label="Search consultants"
        />
      </form>

      <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
        {REFERRAL_CATEGORIES.map(({ type, label, text, icon: Icon, accent }) => (
          <button
            key={type}
            onClick={() => go(type)}
            className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md sm:p-6"
          >
            <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-3xl ${accent}`}><Icon /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold text-secondary">{label}</span>
              <span className="mt-0.5 block text-sm text-slate-500">{text}</span>
            </span>
            <IoChevronForwardOutline className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-primary" />
          </button>
        ))}
      </div>
    </div>
  )
}

export default PatientCategories
