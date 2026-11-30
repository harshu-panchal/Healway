import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IoAlertCircleOutline, IoCheckmarkCircle, IoChevronForwardOutline } from 'react-icons/io5'
import { getDoctorProfile, getDoctorReferrals, getSubscriptionOverview } from '../doctor-services/doctorService'
import { REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel, PROVIDER_TYPES } from '../../../utils/providerTypes'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import DoctorPendingApproval from '../doctor-components/DoctorPendingApproval'
import PageLoader from '../../../components/PageLoader'

const STAT_ORDER = ['pending', 'accepted', 'visited', 'completed']
const STAT_STYLE = {
  pending: 'from-amber-50 to-white border-amber-100 text-amber-700',
  accepted: 'from-blue-50 to-white border-blue-100 text-blue-700',
  visited: 'from-indigo-50 to-white border-indigo-100 text-indigo-700',
  completed: 'from-emerald-50 to-white border-emerald-100 text-emerald-700',
}

const DoctorDashboard = () => {
  const navigate = useNavigate()
  const [doctor, setDoctor] = useState(null)
  const [referrals, setReferrals] = useState({ items: [], counts: {} })
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.allSettled([getDoctorProfile(), getDoctorReferrals({ limit: 5 }), getSubscriptionOverview()]).then(([p, r, s]) => {
      if (!active) return
      if (p.status === 'fulfilled') setDoctor(p.value?.doctor || p.value)
      if (r.status === 'fulfilled') setReferrals({ items: r.value.items || [], counts: r.value.counts || {} })
      if (s.status === 'fulfilled') setPlan(s.value)
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  if (loading) return <PageLoader />

  const type = doctor?.providerType || PROVIDER_TYPES.CONSULTANT_DOCTOR
  const isConsultant = type === PROVIDER_TYPES.CONSULTANT_DOCTOR
  const name = [doctor?.firstName, doctor?.lastName].filter(Boolean).join(' ')
  const viewOnly = plan && !plan.required

  if (doctor?.status === 'pending') {
    return <DoctorPendingApproval doctorName={name} />
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-sm text-slate-500">{getProviderTypeLabel(type)}</p>
        <h1 className="text-2xl font-bold text-secondary">{isConsultant ? `Dr. ${name}` : name || 'Welcome'}</h1>
      </div>

      {viewOnly ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-600">
          <p className="font-semibold text-secondary">View-only account</p>
          <p className="mt-1 text-sm">Your account type does not receive referrals.</p>
        </div>
      ) : (
        <>
          {plan && (
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${plan.current.active ? 'border-emerald-200 bg-gradient-to-r from-emerald-50 to-white' : 'border-amber-200 bg-gradient-to-r from-amber-50 to-white'}`}>
              <div className="flex items-start gap-3 text-sm">
                {plan.current.active ? <IoCheckmarkCircle className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" /> : <IoAlertCircleOutline className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />}
                <div>
                  <p className={`font-bold ${plan.current.active ? 'text-emerald-800' : 'text-amber-800'}`}>
                    {plan.current.active ? `${plan.current.planCode} plan active` : 'No active plan'}
                  </p>
                  <p className={plan.current.active ? 'text-emerald-700' : 'text-amber-700'}>
                    {plan.current.active ? `${plan.current.daysLeft} days left` : 'GPs cannot send you referrals until you subscribe.'}
                  </p>
                </div>
              </div>
              <Link to="/doctor/subscription" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark">
                {plan.current.active ? 'Manage plan' : 'View plans'}
              </Link>
            </div>
          )}

          <section>
            <h2 className="mb-3 text-lg font-bold text-secondary">Referrals received</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {STAT_ORDER.map((s) => (
                <button key={s} onClick={() => navigate('/doctor/referrals')} className={`rounded-2xl border bg-gradient-to-br p-4 text-left transition hover:shadow-md ${STAT_STYLE[s]}`}>
                  <p className="text-2xl font-extrabold">{referrals.counts[s] || 0}</p>
                  <p className="text-xs font-semibold uppercase tracking-wide">{REFERRAL_STATUS_META[s].label}</p>
                </button>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-secondary">Latest referrals</h2>
              {referrals.items.length > 0 && (
                <button onClick={() => navigate('/doctor/referrals')} className="flex items-center gap-0.5 text-sm font-semibold text-primary">View all <IoChevronForwardOutline /></button>
              )}
            </div>
            {referrals.items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No referrals yet. They will appear here when general practitioners refer patients to you.
              </div>
            ) : (
              <div className="space-y-2">
                {referrals.items.map((r) => (
                  <button key={r._id} onClick={() => navigate('/doctor/referrals')} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm hover:border-primary">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{r.patient?.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {[r.patient?.age != null ? `${r.patient.age}y` : null, r.patient?.gender].filter(Boolean).join(' · ')}
                        {r.referrer ? ` · from Dr. ${[r.referrer.firstName, r.referrer.lastName].filter(Boolean).join(' ')}` : ''}
                      </p>
                      <p className="text-xs text-slate-400">{formatReferralDate(r.createdAt)}</p>
                    </div>
                    <ReferralStatusBadge status={r.status} />
                  </button>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default DoctorDashboard
