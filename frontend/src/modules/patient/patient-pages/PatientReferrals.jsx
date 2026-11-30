import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoSendOutline, IoPersonOutline } from 'react-icons/io5'
import { getReferrals, cancelReferral } from '../patient-services/patientService'
import { REFERRAL_STATUSES, REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const PatientReferrals = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [tab, setTab] = useState('all')
  const [items, setItems] = useState([])
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const data = await getReferrals(tab === 'all' ? {} : { status: tab })
      setItems(data.items || [])
      setCounts(data.counts || {})
    } catch (error) {
      toast.error(error.message || 'Failed to load referrals')
    } finally {
      setLoading(false)
    }
  }, [tab, toast])

  useEffect(() => { setLoading(true); load() }, [load])

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this referral?')) return
    try {
      await cancelReferral(id)
      toast.success('Referral cancelled')
      load()
    } catch (error) {
      toast.error(error.message || 'Could not cancel')
    }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0)

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-secondary">Referrals</h1>
        <p className="text-sm text-slate-500">Track the patients you have referred.</p>
      </div>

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
          <button onClick={() => navigate('/patient/doctors')} className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">
            Find a consultant
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((r) => {
            const p = r.providerId || {}
            const isConsultant = (r.providerType || p.providerType) === 'consultant_doctor'
            const providerName = [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Provider'
            return (
              <div key={r._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{isConsultant ? `Dr. ${providerName}` : providerName}</p>
                    <p className="text-xs text-slate-500">{isConsultant ? p.specialization : getProviderTypeLabel(r.providerType)}</p>
                  </div>
                  <ReferralStatusBadge status={r.status} />
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  <IoPersonOutline className="text-primary" />
                  <span className="font-semibold">{r.patient?.name}</span>
                  <span className="text-slate-500">
                    {[r.patient?.age != null ? `${r.patient.age}y` : null, r.patient?.gender].filter(Boolean).join(' · ')}
                  </span>
                  {r.forSelf && <span className="ml-auto rounded bg-primary/10 px-1.5 text-xs font-semibold text-primary">Self</span>}
                </div>
                {r.clinicalNote && <p className="mt-2 text-sm text-slate-600">{r.clinicalNote}</p>}
                {r.voiceNoteUrl && <audio controls preload="none" src={r.voiceNoteUrl} className="mt-2 h-10 w-full" />}
                <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                  <span>{formatReferralDate(r.createdAt)}</span>
                  {r.status === 'pending' && (
                    <button onClick={() => handleCancel(r._id)} className="font-semibold text-red-600 hover:underline">Cancel</button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default PatientReferrals
