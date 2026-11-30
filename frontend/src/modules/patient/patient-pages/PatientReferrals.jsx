import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoDocumentTextOutline, IoPersonOutline, IoSearchOutline } from 'react-icons/io5'
import { getReferrals, cancelReferral } from '../patient-services/patientService'
import { REFERRAL_STATUSES, REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import { Card, EmptyState, PageHeader, PrimaryButton, fieldClass } from '../../../components/ui'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const STRIPE = { pending: 'bg-amber-400', accepted: 'bg-blue-500', visited: 'bg-indigo-500', completed: 'bg-emerald-500', cancelled: 'bg-red-400' }

const PatientReferrals = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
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
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((r) => `${r.patient?.name} ${r.providerId?.firstName} ${r.providerId?.lastName}`.toLowerCase().includes(q))
  }, [items, query])

  return (
    <div>
      <PageHeader
        title="Referrals"
        subtitle="Every patient you have referred, and where they stand."
        action={<PrimaryButton onClick={() => navigate('/patient/doctors')}>New referral</PrimaryButton>}
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {['all', ...REFERRAL_STATUSES].map((s) => (
            <button
              key={s}
              onClick={() => setTab(s)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${tab === s ? 'border-primary bg-primary text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'}`}
            >
              {s === 'all' ? `All (${total})` : `${REFERRAL_STATUS_META[s].label} (${counts[s] || 0})`}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <IoSearchOutline className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search patient or provider" className={`${fieldClass} !py-2.5 pl-10`} aria-label="Search referrals" />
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
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((r) => {
            const p = r.providerId || {}
            const isConsultant = (r.providerType || p.providerType) === 'consultant_doctor'
            const providerName = [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Provider'
            return (
              <Card key={r._id} className="relative overflow-hidden">
                <span className={`absolute inset-y-0 left-0 w-1 ${STRIPE[r.status]}`} aria-hidden="true" />
                <div className="p-5 pl-6">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">{isConsultant ? `Dr. ${providerName}` : providerName}</p>
                      <p className="text-xs text-slate-500">{isConsultant ? p.specialization : getProviderTypeLabel(r.providerType)}</p>
                    </div>
                    <ReferralStatusBadge status={r.status} />
                  </div>

                  <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm">
                    <IoPersonOutline className="shrink-0 text-primary" />
                    <span className="font-semibold text-slate-800">{r.patient?.name}</span>
                    <span className="text-slate-500">{[r.patient?.age != null ? `${r.patient.age}y` : null, r.patient?.gender].filter(Boolean).join(' · ')}</span>
                    {r.forSelf && <span className="ml-auto rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary-dark">Self</span>}
                  </div>

                  {r.clinicalNote && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">{r.clinicalNote}</p>}
                  {r.voiceNoteUrl && <audio controls preload="none" src={r.voiceNoteUrl} className="mt-3 h-10 w-full" />}

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400">
                    <span>Sent {formatReferralDate(r.createdAt)}</span>
                    {r.status === 'pending' && <button onClick={() => handleCancel(r._id)} className="font-semibold text-red-600 hover:underline">Cancel referral</button>}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default PatientReferrals
