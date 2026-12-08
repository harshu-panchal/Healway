import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoAlertCircleOutline, IoCalendarOutline, IoCashOutline, IoWalletOutline, IoCheckmarkCircleOutline, IoPricetagOutline, IoTimeOutline, IoDocumentTextOutline, IoHelpBuoyOutline, IoMedkitOutline, IoPeopleOutline, IoPersonAddOutline, IoRibbonOutline, IoShieldCheckmarkOutline } from 'react-icons/io5'
import { ReferralArea, SignupBars, StatusDonut } from '../admin-components/DashboardCharts'
import StatCard from '../admin-components/StatCard'
import { getDashboardStats, getDashboardChartData, getRecentActivities } from '../admin-services/adminService'
import { REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import { formatINR } from '../../../utils/subscriptionPricing'
import { TbStethoscope } from 'react-icons/tb'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const STATUS_COLORS = { pending: '#F59E0B', accepted: '#3B82F6', visited: '#8B5CF6', completed: '#10B981', cancelled: '#EF4444' }

const ACTIVITY_ICONS = {
  referral: { Icon: IoDocumentTextOutline, tone: 'bg-primary/10 text-primary' },
  provider: { Icon: IoMedkitOutline, tone: 'bg-secondary/10 text-secondary' },
  gp: { Icon: IoPersonAddOutline, tone: 'bg-amber-100 text-amber-700' },
}

const Panel = ({ title, subtitle, className = '', children }) => (
  <section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
    <h2 className="text-base font-bold text-secondary">{title}</h2>
    <p className="mb-4 text-xs text-slate-400">{subtitle}</p>
    {children}
  </section>
)

const Empty = () => <p className="py-10 text-center text-sm text-slate-400">No data yet</p>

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

  const segments = Object.keys(REFERRAL_STATUS_META).map((key) => ({
    key,
    label: REFERRAL_STATUS_META[key].label,
    value: stats.referralsByStatus?.[key] || 0,
    color: STATUS_COLORS[key],
  }))
  const recentReferrals = series.reduce((sum, d) => sum + d.referrals, 0)

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-8">
      <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-secondary-dark via-secondary to-primary p-6 text-white shadow-lg">
        <p className="text-sm text-white/70">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1 className="mt-1 text-2xl font-bold">Overview</h1>
        <p className="mt-1 text-sm text-white/80">Referrals, providers and subscriptions at a glance.</p>
      </div>

      <div className="grid gap-x-5 gap-y-9 pt-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Verification" value={stats.pendingVerifications} hint="Waiting for review" hintIcon={IoAlertCircleOutline} icon={IoShieldCheckmarkOutline} tone="red" onClick={() => navigate('/admin/verification')} />
        <StatCard label="Consultant Doctors" value={stats.totalProviders} hint="Approved doctors and centres" hintIcon={IoCheckmarkCircleOutline} icon={TbStethoscope} tone="cyan" onClick={() => navigate('/admin/doctors')} />
        <StatCard label="Referring Doctors" value={stats.totalGPs} hint="Active accounts" hintIcon={IoPersonAddOutline} icon={IoPeopleOutline} tone="green" onClick={() => navigate('/admin/users')} />
        <StatCard label="Referrals" value={stats.totalReferrals} hint={`${stats.referralsToday} today`} hintIcon={IoCalendarOutline} icon={IoDocumentTextOutline} tone="orange" onClick={() => navigate('/admin/referrals')} />
        <StatCard label="Subscriptions" value={stats.activeSubscriptions} hint="Active plans" hintIcon={IoTimeOutline} icon={IoRibbonOutline} tone="purple" onClick={() => navigate('/admin/subscriptions')} />
        <StatCard label="Total Revenue" value={formatINR(stats.revenue?.online || 0)} hint={`Online. Manual activations: ${formatINR(stats.revenue?.manual || 0)}`} hintIcon={IoPricetagOutline} icon={IoWalletOutline} tone="green" onClick={() => navigate('/admin/subscriptions')} />
        <StatCard label="Revenue This Month" value={formatINR(stats.revenue?.onlineThisMonth || 0)} hint="Online payments" hintIcon={IoCalendarOutline} icon={IoCashOutline} tone="cyan" onClick={() => navigate('/admin/subscriptions')} />
        <StatCard label="Support" value={stats.openTickets} hint="Open tickets" hintIcon={IoPricetagOutline} icon={IoHelpBuoyOutline} tone="navy" onClick={() => navigate('/admin/support')} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Referral trend" subtitle={`${recentReferrals} referrals in the last 14 days`} className="lg:col-span-2">
          {series.length ? <ReferralArea series={series} /> : <Empty />}
        </Panel>
        <Panel title="Referral status" subtitle="All referrals">
          <StatusDonut segments={segments} />
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="New sign-ups" subtitle="Last 14 days" className="lg:col-span-2">
          {series.length ? <SignupBars series={series} /> : <Empty />}
        </Panel>
        <Panel title="Approved providers" subtitle="By type">
          {types.length === 0 ? <Empty /> : (
            <ul className="space-y-4 text-sm">
              {types.map(([type, count]) => (
                <li key={type}>
                  <div className="mb-1.5 flex justify-between gap-3">
                    <span className="truncate text-slate-600">{getProviderTypeLabel(type)}</span>
                    <span className="font-bold text-slate-800">{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-primary" style={{ width: `${(count / (stats.totalProviders || 1)) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Recent activity" subtitle="Latest referrals and registrations">
        {activities.length === 0 ? <Empty /> : (
          <ul className="grid gap-x-8 md:grid-cols-2">
            {activities.map((a, i) => {
              const { Icon: ActivityIcon, tone } = ACTIVITY_ICONS[a.type] || ACTIVITY_ICONS.referral
              return (
                <li key={`${a.type}-${i}`} className="flex items-center gap-3 border-b border-slate-100 py-3 text-sm">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
                    <ActivityIcon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-800">{a.title}</p>
                    <p className="truncate text-xs text-slate-500">{a.description}</p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">{formatReferralDate(a.createdAt)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
    </div>
  )
}

export default AdminDashboard
