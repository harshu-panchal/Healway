import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getDashboardStats, getDashboardChartData, getRecentActivities } from '../admin-services/adminService'
import { REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const StatCard = ({ label, value, hint, onClick, tone = 'primary' }) => {
  const tones = {
    primary: 'from-primary/10 to-white border-primary/20 text-primary-dark',
    secondary: 'from-secondary/10 to-white border-secondary/20 text-secondary',
    amber: 'from-amber-50 to-white border-amber-200 text-amber-700',
    slate: 'from-slate-100 to-white border-slate-200 text-slate-700',
  }
  return (
    <button onClick={onClick} className={`rounded-2xl border bg-gradient-to-br p-4 text-left transition hover:shadow-md ${tones[tone]} ${onClick ? '' : 'cursor-default'}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{label}</p>
      <p className="mt-1 text-3xl font-extrabold">{value ?? 0}</p>
      {hint && <p className="mt-0.5 text-xs opacity-70">{hint}</p>}
    </button>
  )
}

// 14-day referral bars. One series, so a single brand color is enough.
const ReferralBars = ({ series }) => {
  const max = Math.max(1, ...series.map((d) => d.referrals))
  return (
    <figure>
      <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Referrals created per day over the last 14 days">
        {series.map((d) => (
          <div key={d.date} className="group flex h-full flex-1 flex-col justify-end" title={`${d.date}: ${d.referrals} referral${d.referrals === 1 ? '' : 's'}`}>
            <div className="w-full rounded-t bg-primary transition group-hover:bg-primary-dark" style={{ height: `${(d.referrals / max) * 100}%`, minHeight: d.referrals ? 4 : 2, opacity: d.referrals ? 1 : 0.25 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
        <span>{series[0]?.date.slice(5)}</span>
        <span>{series[series.length - 1]?.date.slice(5)}</span>
      </div>
      <figcaption className="sr-only">Peak {max} referrals in a day</figcaption>
    </figure>
  )
}

const AdminDashboard = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [stats, setStats] = useState(null)
  const [series, setSeries] = useState([])
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.allSettled([getDashboardStats(), getDashboardChartData(), getRecentActivities(10)]).then(([s, c, a]) => {
      if (!active) return
      if (s.status === 'fulfilled') setStats(s.value?.data || null)
      else toast.error('Failed to load dashboard stats')
      if (c.status === 'fulfilled') setSeries(c.value?.data?.series || [])
      if (a.status === 'fulfilled') setActivities(a.value?.data?.activities || [])
      setLoading(false)
    })
    return () => { active = false }
  }, [toast])

  if (loading) return <PageLoader />
  if (!stats) return null

  const types = Object.entries(stats.providersByType || {})

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-secondary">Overview</h1>
        <p className="text-sm text-slate-500">Referrals, providers and subscriptions at a glance.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Referrals" value={stats.totalReferrals} hint={`${stats.referralsToday} today`} tone="primary" />
        <StatCard label="General Practitioners" value={stats.totalGPs} onClick={() => navigate('/admin/users')} tone="secondary" />
        <StatCard label="Providers" value={stats.totalProviders} onClick={() => navigate('/admin/doctors')} tone="secondary" />
        <StatCard label="Active plans" value={stats.activeSubscriptions} onClick={() => navigate('/admin/subscriptions')} tone="primary" />
        <StatCard label="Pending verification" value={stats.pendingVerifications} onClick={() => navigate('/admin/verification')} tone="amber" />
        <StatCard label="Open support tickets" value={stats.openTickets} onClick={() => navigate('/admin/support')} tone="slate" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <h2 className="mb-3 text-base font-bold text-secondary">Referrals, last 14 days</h2>
          {series.length ? <ReferralBars series={series} /> : <p className="py-10 text-center text-sm text-slate-400">No data yet</p>}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-base font-bold text-secondary">Referral status</h2>
          <div className="space-y-2">
            {Object.keys(REFERRAL_STATUS_META).map((s) => (
              <div key={s} className="flex items-center justify-between text-sm">
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${REFERRAL_STATUS_META[s].className}`}>{REFERRAL_STATUS_META[s].label}</span>
                <span className="font-bold text-slate-800">{stats.referralsByStatus?.[s] || 0}</span>
              </div>
            ))}
          </div>
          <h2 className="mb-2 mt-5 text-base font-bold text-secondary">Approved providers</h2>
          {types.length === 0 ? (
            <p className="text-sm text-slate-400">None yet</p>
          ) : (
            <div className="space-y-1.5 text-sm">
              {types.map(([t, n]) => (
                <div key={t} className="flex justify-between"><span className="text-slate-600">{getProviderTypeLabel(t)}</span><span className="font-bold text-slate-800">{n}</span></div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-base font-bold text-secondary">Recent activity</h2>
        {activities.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">No activity yet</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {activities.map((a, i) => (
              <li key={`${a.type}-${i}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-800">{a.title}</p>
                  <p className="truncate text-xs text-slate-500">{a.description}</p>
                </div>
                <span className="shrink-0 text-xs text-slate-400">{formatReferralDate(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default AdminDashboard
