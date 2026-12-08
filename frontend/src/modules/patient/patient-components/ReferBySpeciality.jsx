import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoChevronBackOutline, IoChevronForwardOutline, IoGridOutline, IoMedkitOutline } from 'react-icons/io5'
import { getDiscoveryDoctors, getSpecialties } from '../patient-services/patientService'
import DoctorCard from './DoctorCard'
import Pagination from '../../../components/Pagination'
import { Card } from '../../../components/ui'

const PREVIEW = 4
const PAGE_SIZE = 6 // two rows of three on desktop

const iconUrl = (icon) => (/^(https?:|data:)/.test(icon) ? icon : `${(import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '')}${icon}`)

const SpecialityIcon = ({ icon }) => {
  const [failed, setFailed] = useState(false)
  if (!icon || failed) return <IoMedkitOutline className="h-8 w-8 sm:h-9 sm:w-9" />
  return <img src={iconUrl(icon)} alt="" onError={() => setFailed(true)} className="h-full w-full rounded-full object-cover" />
}

/** Round speciality buttons in a swipeable row with previous / next arrows. */
const SpecialitySlider = ({ specialties, selected, totalCount, onSelect }) => {
  const trackRef = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  const updateEdges = () => {
    const el = trackRef.current
    if (!el) return
    const next = { start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 }
    setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next))
  }

  useEffect(() => {
    const observer = new ResizeObserver(updateEdges)
    observer.observe(trackRef.current)
    return () => observer.disconnect()
  }, [specialties.length])

  const slide = (direction) => trackRef.current?.scrollBy({ left: direction * trackRef.current.clientWidth * 0.8, behavior: 'smooth' })

  const arrowClass = 'absolute top-8 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-secondary shadow-md transition hover:border-primary hover:text-primary sm:top-10'

  return (
    <div className="relative">
      {!edges.start && (
        <button type="button" onClick={() => slide(-1)} aria-label="Previous specialities" className={`${arrowClass} -left-2`}>
          <IoChevronBackOutline />
        </button>
      )}
      <div ref={trackRef} onScroll={updateEdges} className="flex snap-x gap-3 overflow-x-auto scroll-smooth py-1 [scrollbar-width:none] sm:gap-4 [&::-webkit-scrollbar]:hidden">
        {[{ _id: 'all', name: 'All', value: '', doctorCount: totalCount }, ...specialties].map((s) => {
          const value = s.value ?? s.name
          const active = selected === value
          return (
            <button key={s._id || s.name} type="button" onClick={() => onSelect(value)} aria-pressed={active} className="group flex w-20 shrink-0 snap-start flex-col items-center gap-2 text-center sm:w-24">
              <span className="relative">
                <span className={`flex h-16 w-16 items-center justify-center rounded-full border-2 p-1 transition sm:h-20 sm:w-20 ${active ? 'border-primary bg-primary/10 text-primary shadow-md' : 'border-slate-200 bg-white text-secondary group-hover:border-primary'}`}>
                  {s._id === 'all' ? <IoGridOutline className="h-7 w-7 sm:h-8 sm:w-8" /> : <SpecialityIcon icon={s.icon} />}
                </span>
                <span className={`absolute -right-1 top-0 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ${active ? 'bg-primary text-white' : 'bg-slate-200 text-slate-600'}`}>{s.doctorCount ?? 0}</span>
              </span>
              <span className={`line-clamp-2 text-xs font-semibold leading-tight ${active ? 'text-primary-dark' : 'text-slate-600'}`}>{s.name}</span>
            </button>
          )
        })}
      </div>
      {!edges.end && (
        <button type="button" onClick={() => slide(1)} aria-label="Next specialities" className={`${arrowClass} -right-2`}>
          <IoChevronForwardOutline />
        </button>
      )}
    </div>
  )
}

/** Speciality slider with the consultant doctors of the chosen speciality below. */
const ReferBySpeciality = ({ paginated = false, selected: controlledSelected, onSelect, children }) => {
  const [page, setPage] = useState(1)
  const limit = paginated ? PAGE_SIZE : PREVIEW
  const navigate = useNavigate()
  const [specialties, setSpecialties] = useState([])
  const [internalSelected, setInternalSelected] = useState('')
  const selected = controlledSelected !== undefined ? controlledSelected : internalSelected
  const [result, setResult] = useState({ key: null, items: [], total: 0, totalPages: 1, failed: false })
  const [totalCount, setTotalCount] = useState(0)

  useEffect(() => {
    let active = true
    getSpecialties()
      .then((data) => {
        if (!active || !Array.isArray(data)) return
        // Specialities that have doctors come first
        const sorted = [...data].sort((a, b) => Number(b.doctorCount > 0) - Number(a.doctorCount > 0))
        setSpecialties(sorted)
      })
      .catch((error) => console.warn('Could not load specialities:', error))
    return () => { active = false }
  }, [])

  // Remember which request the list belongs to, so an old list is never shown under a new filter
  const requestKey = `${selected}|${page}`

  useEffect(() => {
    let active = true
    const key = `${selected}|${page}`
    getDiscoveryDoctors({ providerType: 'consultant_doctor', ...(selected && { specialty: selected }), page, limit })
      .then((data) => {
        if (!active) return
        const total = data.pagination?.total || 0
        if (!selected) setTotalCount(total)
        setResult({ key, items: data.items || [], total, totalPages: data.pagination?.totalPages || 1, failed: false })
      })
      .catch(() => active && setResult({ key, items: [], total: 0, totalPages: 1, failed: true }))
    return () => { active = false }
  }, [selected, page, limit])

  const choose = (value) => {
    if (onSelect) onSelect(value)
    else setInternalSelected(value)
    setPage(1)
  }

  if (!specialties.length) return null

  const loading = result.key !== requestKey

  return (
    <section className="min-w-0">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-secondary">Refer by Speciality</h2>
        {!paginated && (
          <button
            onClick={() => navigate(`/patient/doctors/list?type=consultant_doctor${selected ? `&specialty=${encodeURIComponent(selected)}` : ''}`)}
            className="flex shrink-0 items-center gap-0.5 text-sm font-semibold text-primary hover:text-primary-dark"
          >
            View all <IoChevronForwardOutline />
          </button>
        )}
      </div>

      <div className="mb-3">
        <SpecialitySlider specialties={specialties} selected={selected} totalCount={totalCount} onSelect={choose} />
      </div>

      {children && <div className="my-5">{children}</div>}

      {loading ? (
        <p className="py-6 text-center text-sm text-slate-400">Loading doctors…</p>
      ) : result.items.length === 0 ? (
        <Card className="p-5 text-center text-sm text-slate-500">
          {result.failed ? 'Could not load doctors. Please try again.' : selected ? `No doctors in ${selected} yet.` : 'No doctors yet.'}
        </Card>
      ) : (
        <div className={`mt-1 grid gap-3 sm:grid-cols-2 ${paginated ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
          {result.items.map((d) => <DoctorCard key={d._id} doctor={d} />)}
        </div>
      )}

      {paginated && result.totalPages > 1 && (
        <div className="mt-4">
          <Pagination currentPage={page} totalPages={result.totalPages} totalItems={result.total} itemsPerPage={PAGE_SIZE} onPageChange={setPage} loading={loading} />
        </div>
      )}
    </section>
  )
}

export default ReferBySpeciality
