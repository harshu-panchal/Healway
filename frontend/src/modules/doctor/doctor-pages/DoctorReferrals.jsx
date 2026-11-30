import { useCallback, useEffect, useState } from 'react'
import { IoCallOutline, IoSendOutline, IoPersonOutline } from 'react-icons/io5'
import { Link } from 'react-router-dom'
import { getDoctorReferrals, updateReferralStatus, getSubscriptionOverview } from '../doctor-services/doctorService'
import { REFERRAL_STATUSES, REFERRAL_STATUS_META, REFERRAL_NEXT_ACTIONS, formatReferralDate } from '../../../utils/referralStatus'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const DoctorReferrals = () => {
  const toast = useToast()
  const [tab, setTab] = useState('all')
  const [items, setItems] = useState([])
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [plan, setPlan] = useState(null)

  useEffect(() => {
    getSubscriptionOverview().then(setPlan).catch(() => {})
  }, [])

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
    if (status === 'cancelled' && !window.confirm('Cancel this referral?')) return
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

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-secondary">Referrals</h1>
        <p className="text-sm text-slate-500">Patients referred to you. Update the status when they visit.</p>
      </div>

      {plan?.required && !plan.current.active && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
          <p className="text-amber-800"><span className="font-bold">No active plan.</span> General practitioners can’t send you new referrals until you subscribe.</p>
          <Link to="/doctor/subscription" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white hover:bg-primary-dark">View plans</Link>
        </div>
      )}

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {['all', ...REFERRAL_STATUSES].map((s) => (
          <button
            key={s}
            onClick={() => setTab(s)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${tab === s ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-primary'}`}
          >
            {s === 'all' ? `All (${total})` : `${REFERRAL_STATUS_META[s].label} (${counts[s] || 0})`}
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoader />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <IoSendOutline className="mx-auto mb-3 text-4xl text-slate-300" />
          <p className="font-semibold text-slate-700">No referrals yet</p>
          <p className="text-sm text-slate-500">Referrals from general practitioners will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((r) => {
            const gp = r.referrer
            const gpName = gp ? [gp.firstName, gp.lastName].filter(Boolean).join(' ') : 'Referring doctor'
            const actions = REFERRAL_NEXT_ACTIONS[r.status] || []
            return (
              <div key={r._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <IoPersonOutline className="text-primary" />
                    <div>
                      <p className="font-bold text-slate-900">{r.patient?.name}</p>
                      <p className="text-xs text-slate-500">
                        {[r.patient?.age != null ? `${r.patient.age}y` : null, r.patient?.gender].filter(Boolean).join(' · ')}
                        {r.patient?.mobile ? ` · ${r.patient.mobile}` : ''}
                      </p>
                    </div>
                  </div>
                  <ReferralStatusBadge status={r.status} />
                </div>

                {r.clinicalNote && <p className="mb-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{r.clinicalNote}</p>}
                {r.voiceNoteUrl && <audio controls preload="none" src={r.voiceNoteUrl} className="mb-2 h-10 w-full" />}

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Referred by <span className="font-semibold text-slate-700">Dr. {gpName}</span>
                    {gp?.degree ? ` (${gp.degree})` : ''}
                  </span>
                  {gp?.phone && (
                    <a href={`tel:${gp.phone}`} className="flex items-center gap-1 font-semibold text-primary">
                      <IoCallOutline /> Call
                    </a>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400">{formatReferralDate(r.createdAt)}</p>

                {actions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {actions.map((a) => (
                      <button
                        key={a.status}
                        disabled={busyId === r._id}
                        onClick={() => changeStatus(r._id, a.status)}
                        className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
                          a.primary ? 'bg-primary text-white hover:bg-primary-dark'
                            : a.danger ? 'border border-red-200 text-red-600 hover:bg-red-50'
                              : 'border border-slate-200 text-slate-700 hover:border-primary'
                        }`}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default DoctorReferrals
