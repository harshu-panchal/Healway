import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { IoArrowBackOutline, IoSearchOutline, IoLocationOutline } from 'react-icons/io5'
import { getDiscoveryDoctors, getSpecialties } from '../patient-services/patientService'
import { getCategory } from '../../../utils/providerCategories'
import ReferralForm from '../patient-components/ReferralForm'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const PAGE_SIZE = 20

const Chip = ({ active, onClick, children }) => (
  <button
    onClick={onClick}
    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${active ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-primary'}`}
  >
    {children}
  </button>
)

const PatientProviderList = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const type = params.get('type') || 'consultant_doctor'
  const specialty = params.get('specialty') || ''
  const symptom = params.get('symptom') || ''
  const search = params.get('search') || ''
  const category = getCategory(type)
  const isConsultant = type === 'consultant_doctor'

  const [searchInput, setSearchInput] = useState(search)
  const [specialties, setSpecialties] = useState([])
  const [items, setItems] = useState([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [referTo, setReferTo] = useState(null)

  const update = (changes) => {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    setParams(next, { replace: true })
  }

  useEffect(() => {
    if (!isConsultant) return
    getSpecialties().then((d) => setSpecialties(Array.isArray(d) ? d : [])).catch(() => {})
  }, [isConsultant])

  const load = useCallback(async (pageToLoad) => {
    try {
      const data = await getDiscoveryDoctors({
        providerType: type,
        ...(specialty && { specialty }),
        ...(symptom && { symptom }),
        ...(search && { search }),
        page: pageToLoad,
        limit: PAGE_SIZE,
      })
      const list = data.items || []
      setItems((prev) => (pageToLoad === 1 ? list : [...prev, ...list]))
      setHasMore(pageToLoad < (data.pagination?.totalPages || 1))
    } catch (error) {
      toast.error(error.message || 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [type, specialty, symptom, search, toast])

  useEffect(() => { setLoading(true); setPage(1); load(1) }, [load])

  const selectedSpecialty = specialties.find((s) => s.name.toLowerCase() === specialty.toLowerCase())
  const symptoms = selectedSpecialty?.symptoms || []

  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={() => navigate('/patient/doctors')} className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-primary">
        <IoArrowBackOutline /> Categories
      </button>
      <h1 className="text-2xl font-bold text-secondary">{category.label}</h1>

      <form onSubmit={(e) => { e.preventDefault(); update({ search: searchInput.trim() }) }} className="relative my-4">
        <IoSearchOutline className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={isConsultant ? 'Search by name or specialization' : 'Search by centre name'}
          className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-12 pr-4 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </form>

      {isConsultant && specialties.length > 0 && (
        <div className="mb-3 space-y-2">
          <div className="flex gap-2 overflow-x-auto pb-1">
            <Chip active={!specialty} onClick={() => update({ specialty: '', symptom: '' })}>All</Chip>
            {specialties.map((s) => (
              <Chip key={s._id || s.name} active={specialty.toLowerCase() === s.name.toLowerCase()} onClick={() => update({ specialty: s.name, symptom: '' })}>
                {s.name}
              </Chip>
            ))}
          </div>
          {symptoms.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Symptoms</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                <Chip active={!symptom} onClick={() => update({ symptom: '' })}>Any</Chip>
                {symptoms.map((s) => (
                  <Chip key={s} active={symptom.toLowerCase() === s.toLowerCase()} onClick={() => update({ symptom: s })}>{s}</Chip>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          No {category.short.toLowerCase()} found{search || specialty || symptom ? ' for these filters' : ' yet'}.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((p) => {
            const name = [p.firstName, p.lastName].filter(Boolean).join(' ')
            const clinic = p.clinicDetails
            const city = clinic?.address?.city
            const fee = p.fees?.inPerson ?? p.consultationFee
            return (
              <div key={p._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex gap-3">
                  {p.profileImage ? (
                    <img src={p.profileImage} alt={name} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xl font-bold text-primary">{(p.firstName || '?').charAt(0)}</div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-900">{isConsultant ? `Dr. ${name}` : name}</p>
                    {isConsultant && p.specialization && <p className="text-sm text-slate-600">{p.specialization}</p>}
                    {(clinic?.name || city) && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                        <IoLocationOutline className="shrink-0" /> {[clinic?.name, city].filter(Boolean).join(', ')}
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-slate-500">
                      {p.experienceYears ? `${p.experienceYears} yrs experience` : ''}
                      {isConsultant && Number(fee) > 0 ? `${p.experienceYears ? ' · ' : ''}OPD ₹${fee}` : ''}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button onClick={() => navigate(`/patient/doctors/${p._id}`)} className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 hover:border-primary">View profile</button>
                  <button
                    onClick={() => setReferTo({ provider: p, name: isConsultant ? `Dr. ${name}` : name })}
                    disabled={!p.canRefer}
                    title={p.canRefer ? '' : 'Not accepting referrals right now'}
                    className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Refer Now
                  </button>
                </div>
                {!p.canRefer && <p className="mt-1.5 text-xs text-amber-600">Not accepting referrals right now.</p>}
              </div>
            )
          })}
          {hasMore && (
            <button onClick={() => { const n = page + 1; setPage(n); load(n) }} className="w-full rounded-xl border border-slate-200 bg-white py-3 text-sm font-semibold text-primary hover:border-primary">
              Load more
            </button>
          )}
        </div>
      )}

      {referTo && (
        <ReferralForm
          provider={referTo.provider}
          providerName={referTo.name}
          onClose={() => setReferTo(null)}
          onSuccess={() => { setReferTo(null); navigate('/patient/referrals') }}
        />
      )}
    </div>
  )
}

export default PatientProviderList
