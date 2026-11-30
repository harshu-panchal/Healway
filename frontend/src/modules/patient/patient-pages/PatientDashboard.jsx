import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoChevronForwardOutline } from 'react-icons/io5'
import { getPatientProfile, getReferrals, getActiveBanners } from '../patient-services/patientService'
import { REFERRAL_CATEGORIES } from '../../../utils/providerCategories'
import { REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import BannerSlider from '../../../components/BannerSlider'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import PageLoader from '../../../components/PageLoader'

const STAT_ORDER = ['pending', 'accepted', 'visited', 'completed']
const STAT_STYLE = {
  pending: 'from-amber-50 to-white border-amber-100 text-amber-700',
  accepted: 'from-blue-50 to-white border-blue-100 text-blue-700',
  visited: 'from-indigo-50 to-white border-indigo-100 text-indigo-700',
  completed: 'from-emerald-50 to-white border-emerald-100 text-emerald-700',
}

const PatientDashboard = () => {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [banners, setBanners] = useState([])
  const [referrals, setReferrals] = useState({ items: [], counts: {} })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.allSettled([getPatientProfile(), getActiveBanners(), getReferrals({ limit: 5 })]).then(([profile, bn, refs]) => {
      if (!active) return
      if (profile.status === 'fulfilled') {
        const p = profile.value?.data?.patient || profile.value?.data || {}
        setName([p.firstName, p.lastName].filter(Boolean).join(' '))
      }
      if (bn.status === 'fulfilled') setBanners(Array.isArray(bn.value) ? bn.value : [])
      if (refs.status === 'fulfilled') setReferrals({ items: refs.value.items || [], counts: refs.value.counts || {} })
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  if (loading) return <PageLoader />

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm text-slate-500">Welcome back</p>
        <h1 className="text-2xl font-bold text-secondary">{name ? `Dr. ${name}` : 'Doctor'}</h1>
      </div>

      <BannerSlider banners={banners} />

      <section>
        <h2 className="mb-3 text-lg font-bold text-secondary">Your referrals</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STAT_ORDER.map((s) => (
            <button
              key={s}
              onClick={() => navigate('/patient/referrals')}
              className={`rounded-2xl border bg-gradient-to-br p-4 text-left transition hover:shadow-md ${STAT_STYLE[s]}`}
            >
              <p className="text-2xl font-extrabold">{referrals.counts[s] || 0}</p>
              <p className="text-xs font-semibold uppercase tracking-wide">{REFERRAL_STATUS_META[s].label}</p>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-secondary">Refer to</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {REFERRAL_CATEGORIES.map(({ type, short, icon: Icon, accent }) => (
            <button
              key={type}
              onClick={() => navigate(`/patient/doctors/list?type=${type}`)}
              className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
            >
              <span className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br text-xl ${accent}`}><Icon /></span>
              <span className="text-sm font-semibold text-slate-800">{short}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-secondary">Recent referrals</h2>
          {referrals.items.length > 0 && (
            <button onClick={() => navigate('/patient/referrals')} className="flex items-center gap-0.5 text-sm font-semibold text-primary">View all <IoChevronForwardOutline /></button>
          )}
        </div>
        {referrals.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No referrals yet. Choose a category above to refer your first patient.
          </div>
        ) : (
          <div className="space-y-2">
            {referrals.items.map((r) => {
              const p = r.providerId || {}
              const consultant = r.providerType === 'consultant_doctor'
              const providerName = [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Provider'
              return (
                <button key={r._id} onClick={() => navigate('/patient/referrals')} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm hover:border-primary">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{r.patient?.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      To {consultant ? `Dr. ${providerName}` : providerName} · {consultant ? p.specialization : getProviderTypeLabel(r.providerType)}
                    </p>
                    <p className="text-xs text-slate-400">{formatReferralDate(r.createdAt)}</p>
                  </div>
                  <ReferralStatusBadge status={r.status} />
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

export default PatientDashboard
