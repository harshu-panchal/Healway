import { confirmDialog } from '../../../utils/dialog'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { IoCallOutline, IoDocumentTextOutline, IoPersonOutline, IoSearchOutline } from 'react-icons/io5'
import { getReferrals, cancelReferral } from '../patient-services/patientService'
import { formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import { Card, EmptyState, PageHeader, PrimaryButton, fieldClass } from '../../../components/ui'
import Pagination from '../../../components/Pagination'
import { usePagination } from '../../../utils/usePagination'
import ReferralDetailsModal from '../patient-components/ReferralDetailsModal'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const STRIPE = { pending: 'bg-amber-400', accepted: 'bg-blue-500', visited: 'bg-indigo-500', completed: 'bg-emerald-500', cancelled: 'bg-red-400' }

const GP_TABS = [
  { id: 'all', label: 'All' },
  { id: 'new_reference', label: 'New Reference' },
  { id: 'consultation_pending', label: 'Consultation Pending' },
  { id: 'visited', label: 'Patient Visited' },
  { id: 'cancelled', label: 'Cancelled' },
]

const VALID_TABS = new Set(GP_TABS.map((t) => t.id))

const PatientReferrals = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = searchParams.get('tab')
  const [tab, setTab] = useState(VALID_TABS.has(initialTab) ? initialTab : 'all')

  const selectTab = (nextTab) => {
    setTab(nextTab)
    if (nextTab === 'all') setSearchParams({}, { replace: true })
    else setSearchParams({ tab: nextTab }, { replace: true })
  }
  const [query, setQuery] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [items, setItems] = useState([])
  const [tabCounts, setTabCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const closeDetails = useCallback(() => setSelected(null), [])

  const load = useCallback(async () => {
    try {
      const filters = {
        limit: 100,
        ...(tab === 'all' ? {} : { tab }),
        ...(fromDate ? { fromDate } : {}),
        ...(toDate ? { toDate } : {}),
      }
      const data = await getReferrals(filters)
      // Fetch the remaining batches too, so search and pages cover every referral
      const all = [...(data.items || [])]
      for (let page = 2; page <= (data.pagination?.totalPages || 1); page += 1) {
        all.push(...((await getReferrals({ ...filters, page })).items || []))
      }
      setItems(all)
      setTabCounts(data.tabCounts || {})
    } catch (error) {
      toast.error(error.message || 'Failed to load referrals')
    } finally {
      setLoading(false)
    }
  }, [tab, fromDate, toDate, toast])

  useEffect(() => { setLoading(true); load() }, [load])

  const handleCancel = async (id) => {
    if (!(await confirmDialog({ title: 'Cancel referral', message: 'Cancel this referral?', confirmText: 'Cancel referral', cancelText: 'Keep it', danger: true }))) return
    try {
      await cancelReferral(id)
      toast.success('Referral cancelled')
      load()
    } catch (error) {
      toast.error(error.message || 'Could not cancel')
    }
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((r) => `${r.patient?.name} ${r.providerId?.firstName} ${r.providerId?.lastName}`.toLowerCase().includes(q))
  }, [items, query])
  // The API lists the newest referral first
  const paged = usePagination(visible, 9, `${tab}|${query}|${fromDate}|${toDate}`)

  return (
    <div>
      <PageHeader
        title="Referrals"
        subtitle="Every patient you have referred, and where they stand."
        action={<PrimaryButton onClick={() => navigate('/patient/doctors')}>New referral</PrimaryButton>}
      />

      <div className="mb-5 space-y-3">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {GP_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => selectTab(t.id)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${tab === t.id ? 'border-primary bg-primary text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'}`}
            >
              {`${t.label} (${tabCounts[t.id] ?? 0})`}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <IoSearchOutline className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search patient or provider" className={`${fieldClass} !py-2.5 pl-10`} aria-label="Search referrals" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex flex-1 items-center gap-1.5 text-xs font-medium text-slate-500 sm:flex-initial">
              <span>From</span>
              <input type="date" value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" className={`${fieldClass} !w-auto !px-3 !py-2 text-xs`} />
            </label>
            <label className="flex flex-1 items-center gap-1.5 text-xs font-medium text-slate-500 sm:flex-initial">
              <span>To</span>
              <input type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} aria-label="To date" className={`${fieldClass} !w-auto !px-3 !py-2 text-xs`} />
            </label>
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => { setFromDate(''); setToDate('') }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-primary hover:text-primary"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <PageLoader />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={IoDocumentTextOutline}
          title={query ? 'No matching referrals' : 'No referrals yet'}
          text={query ? 'Try a different name.' : 'Refer your first patient to a consultant or diagnostic centre.'}
          action={!query && <PrimaryButton onClick={() => navigate('/patient/doctors')}>Find a provider</PrimaryButton>}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {paged.items.map((r) => {
              const p = r.providerId || {}
              const isConsultant = (r.providerType || p.providerType) === 'consultant_doctor'
              const providerName = [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Provider'
              return (
                <Card
                  key={r._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(r)}
                  onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && setSelected(r)}
                  className="relative cursor-pointer overflow-hidden transition hover:border-primary hover:shadow-md"
                >
                  <span className={`absolute inset-y-0 left-0 w-1 ${STRIPE[r.status]}`} aria-hidden="true" />
                  <div className="p-3 pl-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{isConsultant ? `Dr. ${providerName}` : providerName}</p>
                        <p className="truncate text-xs text-slate-500">{isConsultant ? p.specialization : getProviderTypeLabel(r.providerType)}</p>
                      </div>
                      <ReferralStatusBadge status={r.status} />
                    </div>

                    <div className="mt-2 flex items-center gap-2 text-sm">
                      <IoPersonOutline className="shrink-0 text-primary" />
                      <span className="truncate font-semibold text-slate-800">{r.patient?.name}</span>
                      <span className="shrink-0 text-xs text-slate-500">{[r.patient?.age != null ? `${r.patient.age}y` : null, r.patient?.gender].filter(Boolean).join(' · ')}</span>
                      {r.forSelf && <span className="ml-auto rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary-dark">Self</span>}
                    </div>

                    {r.patient?.mobile && (
                      <div className="mt-2.5">
                        <a
                          href={`tel:${r.patient.mobile}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary-dark shadow-sm transition hover:bg-primary hover:text-white"
                        >
                          <IoCallOutline className="h-3.5 w-3.5 shrink-0" />
                          Call to Patient
                        </a>
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs text-slate-400">
                      <span className="truncate">{formatReferralDate(r.createdAt)}</span>
                      {['pending', 'accepted'].includes(r.status) ? (
                        <div className="flex shrink-0 items-center gap-3" onClick={(e) => e.stopPropagation()}>
                          <button type="button" onClick={() => navigate(`/patient/referrals/${r._id}/edit`)} className="font-semibold text-primary hover:underline">Modify</button>
                          <button type="button" onClick={() => handleCancel(r._id)} className="font-semibold text-red-600 hover:underline">Cancel</button>
                        </div>
                      ) : (
                        <span className="shrink-0 font-semibold text-primary">View details</span>
                      )}
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
          <div className="mt-5">
            <Pagination {...paged.pager} />
          </div>
        </>
      )}

      {selected && <ReferralDetailsModal referral={selected} onClose={closeDetails} />}
    </div>
  )
}

export default PatientReferrals
