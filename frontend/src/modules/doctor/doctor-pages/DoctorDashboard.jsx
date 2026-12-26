import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IoAlertCircleOutline, IoArrowForwardOutline, IoCheckmarkCircle, IoChevronForwardOutline, IoDocumentTextOutline } from 'react-icons/io5'
import { getDoctorProfile, getDoctorReferrals, getSubscriptionOverview } from '../doctor-services/doctorService'
import { formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel, PROVIDER_TYPES } from '../../../utils/providerTypes'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import { Card, EmptyState } from '../../../components/ui'
import PageLoader from '../../../components/PageLoader'
import FollowStats from '../doctor-components/FollowStats'
import ShareReferralCard from '../../../components/ShareReferralCard'

const CONSULTANT_STATUS_CARDS = [
  {
    key: 'new_reference',
    label: 'New Reference',
    dot: 'bg-blue-500',
    getCount: (counts, tabCounts) => tabCounts.new_reference ?? ((counts.pending || 0) + (counts.accepted || 0)),
  },
  {
    key: 'consultation_pending',
    label: 'Consultation Pending',
    dot: 'bg-amber-500',
    getCount: (counts, tabCounts) => tabCounts.consultation_pending ?? (counts.consultation_pending || 0),
  },
  {
    key: 'visited',
    label: 'Patient Visited',
    dot: 'bg-indigo-500',
    getCount: (counts, tabCounts) => tabCounts.visited ?? ((counts.visited || 0) + (counts.completed || 0)),
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    dot: 'bg-red-500',
    getCount: (counts, tabCounts) => tabCounts.cancelled ?? (counts.cancelled || 0),
  },
]

const DoctorDashboard = () => {
  const navigate = useNavigate()
  const [doctor, setDoctor] = useState(null)
  const [referrals, setReferrals] = useState({ items: [], counts: {}, tabCounts: {} })
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.allSettled([getDoctorProfile(), getDoctorReferrals({ limit: 5 }), getSubscriptionOverview()]).then(([p, r, s]) => {
      if (!active) return
      if (p.status === 'fulfilled') setDoctor(p.value?.doctor || p.value)
      if (r.status === 'fulfilled') setReferrals({ items: r.value.items || [], counts: r.value.counts || {}, tabCounts: r.value.tabCounts || {} })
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
  const total = Object.values(referrals.counts).reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-6 lg:space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-secondary-dark via-secondary to-secondary-light p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary/25 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-white/70">{getProviderTypeLabel(type)}</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{isConsultant ? `Dr. ${name}` : name || 'Welcome'}</h1>
            <p className="mt-2 text-sm leading-relaxed text-white/80 sm:text-base">
              {viewOnly ? 'Your account has view-only access.' : 'General practitioners refer patients to you here. Update each referral as the patient visits.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {!viewOnly && (
                <button onClick={() => navigate('/doctor/referrals')} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-primary-dark">
                  Open referrals <IoArrowForwardOutline />
                </button>
              )}
              <button onClick={() => navigate('/doctor/doctors-directory')} className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-5 py-3 text-sm font-semibold text-white ring-1 ring-white/25 shadow-md transition hover:bg-white/25">
                Find Doctor / Doctors Directory <IoArrowForwardOutline />
              </button>
            </div>
          </div>
          {!viewOnly && (
            <div className="grid grid-cols-2 gap-3 md:w-72">
              <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur"><p className="text-3xl font-extrabold">{total}</p><p className="text-xs font-medium uppercase tracking-wide text-white/70">Total referrals</p></div>
              <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur"><p className="text-3xl font-extrabold">{(referrals.counts.pending || 0) + (referrals.counts.accepted || 0) + (referrals.counts.consultation_pending || 0)}</p><p className="text-xs font-medium uppercase tracking-wide text-white/70">Awaiting you</p></div>
            </div>
          )}
        </div>
      </section>

      <FollowStats />

      <ShareReferralCard
        compact
        referralCode={doctor?.referralCode}
        referralCount={doctor?.referralCount || 0}
      />

      {viewOnly ? (
        <EmptyState title="View-only account" text="Your account type does not receive referrals." />
      ) : (
        <>
          {plan && (
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 sm:p-5 ${plan.current.active ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
              <div className="flex items-start gap-3 text-sm">
                {plan.current.active ? <IoCheckmarkCircle className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" /> : <IoAlertCircleOutline className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />}
                <div>
                  <p className={`font-bold ${plan.current.active ? 'text-emerald-800' : 'text-amber-800'}`}>{plan.current.active ? `${plan.current.planCode} plan active` : 'No active plan'}</p>
                  <p className={plan.current.active ? 'text-emerald-700' : 'text-amber-700'}>{plan.current.active ? `${plan.current.daysLeft} days left` : 'General practitioners cannot send you referrals until you subscribe.'}</p>
                </div>
              </div>
              <Link to="/doctor/subscription" className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark">{plan.current.active ? 'Manage plan' : 'View plans'}</Link>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
            <section className="lg:col-span-1">
              <h2 className="mb-3 text-lg font-bold text-secondary">Referral status</h2>
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {CONSULTANT_STATUS_CARDS.map(({ key, label, dot, getCount }) => (
                  <button key={key} onClick={() => navigate(`/doctor/referrals?tab=${key}`)} className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-primary hover:shadow-md">
                    <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><span className={`h-2 w-2 rounded-full ${dot}`} /> {label}</span>
                    <p className="mt-2 text-3xl font-extrabold text-secondary">{getCount(referrals.counts, referrals.tabCounts)}</p>
                  </button>
                ))}
              </div>
            </section>

            <section className="lg:col-span-2">
              <Card className="p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-bold text-secondary">Latest referrals</h2>
                  {referrals.items.length > 0 && <button onClick={() => navigate('/doctor/referrals')} className="flex items-center gap-0.5 text-sm font-semibold text-primary hover:text-primary-dark">View all <IoChevronForwardOutline /></button>}
                </div>
                {referrals.items.length === 0 ? (
                  <EmptyState icon={IoDocumentTextOutline} title="No referrals yet" text="They appear here when general practitioners refer patients to you." />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {referrals.items.map((r) => (
                      <li key={r._id}>
                        <button onClick={() => navigate('/doctor/referrals')} className="flex w-full items-center justify-between gap-3 py-3 text-left">
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-900">{r.patient?.name}</span>
                            <span className="block truncate text-xs text-slate-500">
                              {[r.patient?.age != null ? `${r.patient.age}y` : null, r.patient?.gender].filter(Boolean).join(' · ')}
                              {r.referrer ? ` · from Dr. ${[r.referrer.firstName, r.referrer.lastName].filter(Boolean).join(' ')}` : ''}
                            </span>
                            <span className="block text-xs text-slate-400">{formatReferralDate(r.createdAt)}</span>
                          </span>
                          <ReferralStatusBadge status={r.status} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export default DoctorDashboard
