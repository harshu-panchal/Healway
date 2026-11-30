import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoSearchOutline, IoChevronForwardOutline } from 'react-icons/io5'
import { REFERRAL_CATEGORIES } from '../../../utils/providerCategories'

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
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold text-secondary">Refer a patient</h1>
      <p className="mb-4 text-sm text-slate-500">Choose where you want to refer.</p>

      <form onSubmit={submit} className="relative mb-5">
        <IoSearchOutline className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search a consultant by name or specialization"
          className="w-full rounded-2xl border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        {REFERRAL_CATEGORIES.map(({ type, label, text, icon: Icon, accent }) => (
          <button
            key={type}
            onClick={() => go(type)}
            className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-lg"
          >
            <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-2xl ${accent}`}>
              <Icon />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-secondary">{label}</span>
              <span className="block text-sm text-slate-500">{text}</span>
            </span>
            <IoChevronForwardOutline className="text-slate-300 transition group-hover:text-primary" />
          </button>
        ))}
      </div>
    </div>
  )
}

export default PatientCategories
