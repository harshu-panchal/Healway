import { confirmDialog } from '../../../utils/dialog'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IoCallOutline, IoDocumentTextOutline, IoEyeOutline, IoPersonOutline, IoSearchOutline } from 'react-icons/io5'
import { getDoctorReferrals, updateReferralStatus, getSubscriptionOverview } from '../doctor-services/doctorService'
import { REFERRAL_NEXT_ACTIONS, formatReferralDate } from '../../../utils/referralStatus'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import ReferralDetailsModal from '../../patient/patient-components/ReferralDetailsModal'
import { getFileUrl } from '../../../utils/apiClient'
import { Card, EmptyState, PageHeader, fieldClass } from '../../../components/ui'
import Pagination from '../../../components/Pagination'
import { usePagination } from '../../../utils/usePagination'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const STRIPE = { pending: 'bg-amber-400', accepted: 'bg-blue-500', consultation_pending: 'bg-amber-500', visited: 'bg-indigo-500', completed: 'bg-emerald-500', cancelled: 'bg-red-400' }

const CONSULTANT_TABS = [
  { id: 'all', label: 'All' },
  { id: 'new_reference', label: 'New Reference' },
  { id: 'consultation_pending', label: 'Consultation Pending' },
  { id: 'visited', label: 'Patient Visited' },
  { id: 'cancelled', label: 'Cancel' },
]

const DoctorReferrals = () => {
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const initialTab = searchParams.get('tab')
  const [tab, setTab] = useState(CONSULTANT_TABS.some((t) => t.id === initialTab) ? initialTab : 'all')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState([])
  const [tabCounts, setTabCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [plan, setPlan] = useState(null)
  const [selected, setSelected] = useState(null)
  const closeDetails = useCallback(() => setSelected(null), [])

  useEffect(() => { getSubscriptionOverview().then(setPlan).catch(() => {}) }, [])

  const load = useCallback(async () => {
    try {
      const filters = { limit: 100, ...(tab === 'all' ? {} : { tab }) }
      const data = await getDoctorReferrals(filters)
      const all = [...(data.items || [])]
      for (let page = 2; page <= (data.pagination?.totalPages || 1); page += 1) {
        all.push(...((await getDoctorReferrals({ ...filters, page })).items || []))
      }
      setItems(all)
      setTabCounts(data.tabCounts || {})
    } catch (error) {
      toast.error(error.message || 'Failed to load referrals')
    } finally {
      setLoading(false)
    }
  }, [tab, toast])

  useEffect(() => { setLoading(true); load() }, [load])

  const changeStatus = async (id, status) => {
    if (status === 'cancelled' && !(await confirmDialog({ title: 'Cancel referral', message: 'Cancel this referral?', confirmText: 'Cancel referral', cancelText: 'Keep it', danger: true }))) return
    setBusyId(id)
    try {
      await updateReferralStatus(id, status)
      toast.success('Status updated. The referring doctor has been notified.')
      await load()
    } catch (error) {
      toast.error(error.message || 'Could not update status')
    } finally {
      setBusyId(null)
    }
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((r) => `${r.patient?.name} ${r.patient?.mobile} ${r.referrer?.firstName} ${r.referrer?.lastName}`.toLowerCase().includes(q))
  }, [items, query])
  const paged = usePagination(visible, 8, `${tab}|${query}`)

  return (
    <div>
      <PageHeader title="Referrals" subtitle="Patients referred to you. Update the status when they visit." />

      {plan?.required && !plan.current.active && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
          <p className="text-amber-800"><span className="font-bold">No active plan.</span> General practitioners can’t send you new referrals until you subscribe.</p>
          <Link to="/doctor/subscription" className="rounded-xl bg-primary px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-primary-dark">View plans</Link>
        </div>
      )}

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {CONSULTANT_TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${tab === t.id ? 'border-primary bg-primary text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'}`}>
              {`${t.label} (${tabCounts[t.id] ?? 0})`}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <IoSearchOutline className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search patient or referring doctor" className={`${fieldClass} !py-2.5 pl-10`} aria-label="Search referrals" />
        </div>
      </div>

      {loading ? (
        <PageLoader />
      ) : visible.length === 0 ? (
        <EmptyState icon={IoDocumentTextOutline} title={query ? 'No matching referrals' : 'No referrals yet'} text={query ? 'Try a different name.' : 'Referrals from general practitioners will appear here.'} />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {paged.items.map((r) => {
            const gp = r.referrer
            const gpName = gp ? [gp.firstName, gp.lastName].filter(Boolean).join(' ') : 'Referring doctor'
            const actions = REFERRAL_NEXT_ACTIONS[r.status] || []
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
                <div className="p-5 pl-6">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary-dark"><IoPersonOutline /></span>
                      <div>
                        <p className="font-bold text-slate-900">{r.patient?.name}</p>
                        <p className="text-xs text-slate-500">{[r.patient?.age != null ? `${r.patient.age}y` : null, r.patient?.gender].filter(Boolean).join(' · ')}{r.patient?.mobile ? ` · ${r.patient.mobile}` : ''}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setSelected(r) }}
                        aria-label="View referral details"
                        title="View details"
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-primary hover:text-primary"
                      >
                        <IoEyeOutline className="h-4 w-4" />
                      </button>
                      <ReferralStatusBadge status={r.status} />
                    </div>
                  </div>

                  {r.clinicalNote && (
                    <div className="mb-3 rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">
                      <p className="line-clamp-3 whitespace-pre-wrap break-words">{r.clinicalNote}</p>
                      {r.clinicalNote.length > 160 && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setSelected(r) }}
                          className="mt-1.5 text-xs font-semibold text-primary hover:underline"
                        >
                          Read full note
                        </button>
                      )}
                    </div>
                  )}
                  {r.voiceNoteUrl && <audio controls preload="metadata" onClick={(e) => e.stopPropagation()} src={getFileUrl(r.voiceNoteUrl)} className="mb-3 h-10 w-full" />}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div>
                      <p>Referred by <span className="font-semibold text-slate-700">{(gp?.registeringAs || 'doctor') === 'doctor' ? 'Dr. ' : ''}{gpName}</span>{gp?.degree ? ` (${gp.degree})` : ''}</p>
                      <p className="mt-1 text-xs text-slate-400">{formatReferralDate(r.createdAt)}</p>
                    </div>
                    {(r.patient?.mobile || gp?.phone) && (
                      <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        {r.patient?.mobile && (
                          <a
                            href={`tel:${r.patient.mobile}`}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary-dark shadow-sm transition hover:bg-primary hover:text-white"
                          >
                            <IoCallOutline className="h-4 w-4 shrink-0" />
                            Call to Patient
                          </a>
                        )}
                        {gp?.phone && (
                          <a
                            href={`tel:${gp.phone}`}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-secondary/30 bg-secondary/10 px-3.5 py-2 text-xs font-semibold text-secondary shadow-sm transition hover:bg-secondary hover:text-white"
                          >
                            <IoCallOutline className="h-4 w-4 shrink-0" />
                            Call to Referring Doctor
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {actions.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4" onClick={(e) => e.stopPropagation()}>
                      {actions.map((a) => (
                        <button
                          key={a.status}
                          disabled={busyId === r._id}
                          onClick={() => changeStatus(r._id, a.status)}
                          className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${a.primary ? 'bg-primary text-white shadow-sm hover:bg-primary-dark' : a.warning ? 'border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100' : a.danger ? 'border border-red-200 text-red-600 hover:bg-red-50' : 'border border-slate-200 text-slate-700 hover:border-primary hover:text-primary'}`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  )}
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

      {selected && <ReferralDetailsModal referral={selected} role="doctor" onClose={closeDetails} />}
    </div>
  )
}

export default DoctorReferrals
