import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { IoArrowBackOutline, IoBusinessOutline, IoSearchOutline, IoLocationOutline, IoSchoolOutline, IoLanguageOutline, IoPersonOutline } from 'react-icons/io5'
import { getDiscoveryDoctors, getSpecialties } from '../patient-services/patientService'
import { getCategory } from '../../../utils/providerCategories'
import { isCentreSpecialization, isCentreType } from '../../../utils/providerTypes'
import { Avatar } from '../../../components/shell/AppShell'
import { Card, EmptyState, PageHeader, fieldClass } from '../../../components/ui'
import { canBookDoctor, canViewFullDoctorProfile } from '../patient-utils/doctorAccess'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const PAGE_SIZE = 20

const Chip = ({ active, onClick, children }) => (
  <button
    onClick={onClick}
    className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${active ? 'border-primary bg-primary text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'}`}
  >
    {children}
  </button>
)

const PatientProviderList = () => {
  const location = useLocation()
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
    <div>
      <PageHeader
        back={<button onClick={() => navigate(location.state?.fromSpecialities ? '/patient/specialities' : '/patient/doctors')} className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-primary"><IoArrowBackOutline /> All categories</button>}
        title={category.label}
        subtitle={isConsultant ? 'Filter by specialization or symptom, then refer your patient.' : 'Choose a centre and refer your patient.'}
      />

      <form onSubmit={(e) => { e.preventDefault(); update({ search: searchInput.trim() }) }} className="relative mb-5 max-w-2xl">
        <IoSearchOutline className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={isConsultant ? 'Name, hospital, area or city' : 'Centre name, area or city'}
          className={`${fieldClass} !rounded-2xl !py-3 pl-12 shadow-sm`}
          aria-label="Search"
        />
      </form>

      {isConsultant && specialties.length > 0 && (
        <div className="mb-5 space-y-3">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            <Chip active={!specialty} onClick={() => update({ specialty: '', symptom: '' })}>All</Chip>
            {specialties.map((s) => (
              <Chip key={s._id || s.name} active={specialty.toLowerCase() === s.name.toLowerCase()} onClick={() => update({ specialty: s.name, symptom: '' })}>{s.name}</Chip>
            ))}
          </div>
          {symptoms.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">Symptoms</p>
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
                <Chip active={!symptom} onClick={() => update({ symptom: '' })}>Any</Chip>
                {symptoms.map((s) => <Chip key={s} active={symptom.toLowerCase() === s.toLowerCase()} onClick={() => update({ symptom: s })}>{s}</Chip>)}
              </div>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : items.length === 0 ? (
        <EmptyState icon={IoSearchOutline} title={`No ${category.short.toLowerCase()} found`} text={search || specialty || symptom ? 'Try clearing a filter or searching with a different word.' : 'Providers will appear here once they join and are approved.'} />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => {
              const name = [p.firstName, p.lastName].filter(Boolean).join(' ')
              const clinic = p.clinicDetails
              const isCentre = isCentreType(p.providerType) || isCentreSpecialization(p.specialization)
              const displayTitle = isCentre
                ? (clinic?.name || (name ? `Dr. ${name}` : 'Diagnostic Centre'))
                : (isConsultant ? `Dr. ${name}` : name)
              const city = clinic?.address?.city
              const fee = p.fees?.inPerson?.final ?? p.consultationFee
              return (
                <Card key={p._id} className="flex flex-col p-5 transition hover:shadow-md">
                  <div className="flex gap-3">
                    <Avatar name={isCentre ? (clinic?.name || name) : name} src={p.profileImage} size="h-14 w-14" text="text-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-slate-900">{displayTitle}</p>
                      {isCentre ? (
                        name && (
                          <p className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-md bg-secondary/10 px-2 py-0.5 text-xs font-semibold text-secondary">
                            <IoPersonOutline className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">Dr. {name}</span>
                          </p>
                        )
                      ) : (
                        clinic?.name && (
                          <p className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-md bg-secondary/10 px-2 py-0.5 text-xs font-semibold text-secondary">
                            <IoBusinessOutline className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{clinic.name}</span>
                          </p>
                        )
                      )}
                      {p.specialization && <p className="mt-0.5 truncate text-sm font-medium text-primary-dark">{p.specialization}</p>}
                      {p.qualification && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-medium text-slate-600">
                          <IoSchoolOutline className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{p.qualification}</span>
                        </p>
                      )}
                      {(clinic?.name || city) && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500"><IoLocationOutline className="shrink-0" /> {[clinic?.name, city].filter(Boolean).join(', ')}</p>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {Number(p.experienceYears) > 0 ? <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">{p.experienceYears} yrs experience</span> : null}
                    {Array.isArray(p.languages) && p.languages.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
                        <IoLanguageOutline className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        {p.languages.join(', ')}
                      </span>
                    )}
                    {isConsultant && Number(fee) > 0 ? <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">OPD ₹{fee}</span> : null}
                    {!canBookDoctor(p) && <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">Not accepting referrals</span>}
                  </div>
                  <div className="mt-auto flex gap-2 pt-4">
                    <button
                      onClick={() => navigate(`/patient/doctors/${p._id}`)}
                      disabled={!canViewFullDoctorProfile(p)}
                      className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      View profile
                    </button>
                    <button
                      onClick={() => navigate(`/patient/refer/${p._id}`)}
                      disabled={!canBookDoctor(p)}
                      className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Refer now
                    </button>
                  </div>
                </Card>
              )
            })}
          </div>
          {hasMore && (
            <div className="mt-6 text-center">
              <button onClick={() => { const n = page + 1; setPage(n); load(n) }} className="rounded-xl border border-slate-200 bg-white px-8 py-3 text-sm font-semibold text-primary hover:border-primary">Load more</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default PatientProviderList
