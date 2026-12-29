import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoArrowBackOutline, IoSearchOutline } from 'react-icons/io5'
import { getSpecialties } from '../patient-services/patientService'
import { EmptyState, PageHeader, fieldClass } from '../../../components/ui'
import PageLoader from '../../../components/PageLoader'
import { SpecialityIcon } from '../patient-components/ReferBySpeciality'

/** All speciality categories page; selecting a category opens its doctors list. */
const PatientSpecialities = () => {
  const navigate = useNavigate()
  const [specialties, setSpecialties] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    getSpecialties()
      .then((data) => {
        if (!active || !Array.isArray(data)) return
        const sorted = [...data].sort((a, b) => Number(b.doctorCount > 0) - Number(a.doctorCount > 0))
        setSpecialties(sorted)
      })
      .catch((error) => console.warn('Could not load specialities:', error))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const query = search.trim().toLowerCase()
  const filtered = query
    ? specialties.filter((s) => s.name?.toLowerCase().includes(query))
    : specialties

  const openCategory = (name) => {
    setSpecialties((prev) =>
      prev.map((item) =>
        item.name === name ? { ...item, searchCount: (item.searchCount ?? 0) + 1 } : item
      )
    )
    navigate(`/patient/doctors/list?type=consultant_doctor&specialty=${encodeURIComponent(name)}`, {
      state: { fromSpecialities: true },
    })
  }

  return (
    <div>
      <PageHeader
        back={(
          <button
            type="button"
            onClick={() => navigate('/patient/dashboard')}
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-primary"
          >
            <IoArrowBackOutline /> Back to home
          </button>
        )}
        title="All Categories"
        subtitle="Select a speciality category to view its doctors."
      />

      <div className="relative mb-6 max-w-2xl">
        <IoSearchOutline className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search speciality category"
          className={`${fieldClass} !rounded-2xl !py-3 pl-12 shadow-sm`}
          aria-label="Search speciality category"
        />
      </div>

      {loading ? (
        <PageLoader />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={IoSearchOutline}
          title="No categories found"
          text={query ? 'Try searching with a different keyword.' : 'Speciality categories will appear here once added.'}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 sm:gap-4">
          {filtered.map((s) => {
            const count = s.doctorCount ?? 0
            const searchCount = s.searchCount ?? 0
            return (
              <button
                key={s._id || s.name}
                type="button"
                onClick={() => openCategory(s.name)}
                className="group relative flex flex-col items-center gap-2 overflow-hidden rounded-2xl border border-slate-200 bg-white px-3 py-5 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-lg"
              >
                <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-secondary to-primary opacity-0 transition group-hover:opacity-100" />
                <span className="relative">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-slate-200 bg-white p-1 text-secondary transition group-hover:border-primary sm:h-20 sm:w-20">
                    <SpecialityIcon icon={s.icon} />
                  </span>
                  <span className="absolute -right-1 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white shadow-sm">
                    {count}
                  </span>
                </span>
                <span className="line-clamp-2 text-sm font-bold leading-tight text-secondary group-hover:text-primary-dark">
                  {s.name}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {count} {count === 1 ? 'Doctor' : 'Doctors'}
                </span>
                <span className="text-[11px] font-semibold text-pink-600">
                  {searchCount} {searchCount === 1 ? 'Search' : 'Searches'}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default PatientSpecialities
