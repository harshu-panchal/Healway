import { confirmDialog } from '../../../utils/dialog'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { IoCallOutline, IoDocumentTextOutline, IoPersonOutline, IoSearchOutline } from 'react-icons/io5'
import { getDoctorReferrals, updateReferralStatus, getSubscriptionOverview } from '../doctor-services/doctorService'
import { REFERRAL_STATUSES, REFERRAL_STATUS_META, REFERRAL_NEXT_ACTIONS, formatReferralDate } from '../../../utils/referralStatus'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import { Card, EmptyState, PageHeader, fieldClass } from '../../../components/ui'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const STRIPE = { pending: 'bg-amber-400', accepted: 'bg-blue-500', visited: 'bg-indigo-500', completed: 'bg-emerald-500', cancelled: 'bg-red-400' }

const DoctorReferrals = () => {
  const toast = useToast()
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [items, setItems] = useState([])
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [plan, setPlan] = useState(null)

  useEffect(() => { getSubscriptionOverview().then(setPlan).catch(() => {}) }, [])

  const load = useCallback(async () => {
    try {
      const data = await getDoctorReferrals(tab === 'all' ? {} : { status: tab })
      setItems(data.items || [])
      setCounts(data.counts || {})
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

  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((r) => `${r.patient?.name} ${r.patient?.mobile} ${r.referrer?.firstName} ${r.referrer?.lastName}`.toLowerCase().includes(q))
  }, [items, query])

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
          {['all', ...REFERRAL_STATUSES].map((s) => (
            <button key={s} onClick={() => setTab(s)} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${tab === s ? 'border-primary bg-primary text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'}`}>
              {s === 'all' ? `All (${total})` : `${REFERRAL_STATUS_META[s].label} (${counts[s] || 0})`}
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
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((r) => {
            const gp = r.referrer
            const gpName = gp ? [gp.firstName, gp.lastName].filter(Boolean).join(' ') : 'Referring doctor'
            const actions = REFERRAL_NEXT_ACTIONS[r.status] || []
            return (
              <Card key={r._id} className="relative overflow-hidden">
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
                    <ReferralStatusBadge status={r.status} />
                  </div>

                  {r.clinicalNote && <p className="mb-3 rounded-xl bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-700">{r.clinicalNote}</p>}
                  {r.voiceNoteUrl && <audio controls preload="none" src={r.voiceNoteUrl} className="mb-3 h-10 w-full" />}

                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span>Referred by <span className="font-semibold text-slate-700">{(gp?.registeringAs || 'doctor') === 'doctor' ? 'Dr. ' : ''}{gpName}</span>{gp?.degree ? ` (${gp.degree})` : ''}</span>
                    {gp?.phone && <a href={`tel:${gp.phone}`} className="inline-flex items-center gap-1 font-semibold text-primary-dark hover:underline"><IoCallOutline /> Call</a>}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{formatReferralDate(r.createdAt)}</p>

                  {actions.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                      {actions.map((a) => (
                        <button
                          key={a.status}
                          disabled={busyId === r._id}
                          onClick={() => changeStatus(r._id, a.status)}
                          className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${a.primary ? 'bg-primary text-white shadow-sm hover:bg-primary-dark' : a.danger ? 'border border-red-200 text-red-600 hover:bg-red-50' : 'border border-slate-200 text-slate-700 hover:border-primary hover:text-primary'}`}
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
      )}
    </div>
  )
}

export default DoctorReferrals
