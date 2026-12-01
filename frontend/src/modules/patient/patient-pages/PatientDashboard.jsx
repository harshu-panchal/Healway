import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoArrowForwardOutline, IoChevronBackOutline, IoChevronForwardOutline, IoDocumentTextOutline } from 'react-icons/io5'
import { getPatientProfile, getReferrals, getActiveBanners } from '../patient-services/patientService'
import { REFERRAL_CATEGORIES } from '../../../utils/providerCategories'
import { REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import { useBranding } from '../../../contexts/BrandingContext'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import { Card, EmptyState } from '../../../components/ui'
import PageLoader from '../../../components/PageLoader'

const STAT_ORDER = ['pending', 'accepted', 'visited', 'completed']
const STAT_DOT = { pending: 'bg-amber-500', accepted: 'bg-blue-500', visited: 'bg-indigo-500', completed: 'bg-emerald-500' }

/** Welcome card. The admin managed banners scroll as its background; the welcome content stays on top. */
const HeroCarousel = ({ banners = [], children }) => {
  const navigate = useNavigate()
  const touchX = useRef(null)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = banners.length

  const goTo = (i) => count && setIndex((i + count) % count)

  useEffect(() => {
    if (count <= 1 || paused) return undefined
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 5000)
    return () => clearInterval(t)
  }, [count, paused])

  const open = (link) => {
    if (!link) return
    if (/^https?:\/\//.test(link)) window.open(link, '_blank', 'noopener,noreferrer')
    else navigate(link)
  }

  const onTouchEnd = (e) => {
    if (touchX.current == null) return
    const dx = e.changedTouches[0].clientX - touchX.current
    touchX.current = null
    if (Math.abs(dx) > 40) goTo(index + (dx < 0 ? 1 : -1))
  }

  const current = banners[index]

  return (
    <section
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-secondary-dark via-secondary to-secondary-light text-white shadow-lg"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { setPaused(true); touchX.current = e.touches[0].clientX }}
      onTouchEnd={onTouchEnd}
    >
      {count > 0 && (
        <>
          <div className="absolute inset-0 flex transition-transform duration-700 ease-out" style={{ transform: `translateX(-${index * 100}%)` }}>
            {banners.map((b, i) => (
              <img key={b._id || i} src={b.imageUrl} alt={b.title || 'Banner'} className="h-full w-full flex-shrink-0 object-cover" loading="lazy" />
            ))}
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-secondary-dark/95 via-secondary/80 to-secondary/40" />
        </>
      )}

      <div className="relative">{children}</div>

      {count > 1 && (
        <>
          <button
            onClick={() => goTo(index - 1)}
            aria-label="Previous banner"
            className="absolute left-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-secondary shadow-md hover:bg-white md:flex"
          >
            <IoChevronBackOutline />
          </button>
          <button
            onClick={() => goTo(index + 1)}
            aria-label="Next banner"
            className="absolute right-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-secondary shadow-md hover:bg-white md:flex"
          >
            <IoChevronForwardOutline />
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((b, i) => (
              <button
                key={b._id || i}
                onClick={() => goTo(i)}
                aria-label={`Banner ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-white' : 'w-1.5 bg-white/50'}`}
              />
            ))}
          </div>
        </>
      )}

      {current?.link && (
        <button
          onClick={() => open(current.link)}
          className="absolute right-4 top-4 hidden rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/25 sm:inline-flex"
        >
          {current.title || 'Learn more'}
        </button>
      )}
    </section>
  )
}

const PatientDashboard = () => {
  const navigate = useNavigate()
  const { appName, tagline } = useBranding()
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

  const total = Object.values(referrals.counts).reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Welcome card with the admin banners scrolling behind it */}
      <HeroCarousel banners={banners}>
      <div className="p-6 pb-10 sm:px-16 sm:py-8 sm:pb-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-white/70">Welcome back</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{name ? `Dr. ${name}` : 'Doctor'}</h1>
            <p className="mt-2 text-sm leading-relaxed text-white/80 sm:text-base">
              {tagline ? `${appName} · ${tagline}.` : appName} Refer patients to verified consultants and diagnostic centres, and follow every outcome.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button onClick={() => navigate('/patient/doctors')} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-primary-dark">
                Refer a patient <IoArrowForwardOutline />
              </button>
              <button onClick={() => navigate('/patient/referrals')} className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                View referrals
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:w-72">
            <div className="rounded-2xl bg-white/10 p-4 backdrop-blur ring-1 ring-white/15">
              <p className="text-3xl font-extrabold">{total}</p>
              <p className="text-xs font-medium uppercase tracking-wide text-white/70">Total referrals</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 backdrop-blur ring-1 ring-white/15">
              <p className="text-3xl font-extrabold">{referrals.counts.completed || 0}</p>
              <p className="text-xs font-medium uppercase tracking-wide text-white/70">Completed</p>
            </div>
          </div>
        </div>
      </div>
      </HeroCarousel>

      <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="space-y-6 lg:col-span-2 lg:space-y-8">
          {/* Refer to */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-secondary">Refer to</h2>
              <button onClick={() => navigate('/patient/doctors')} className="flex items-center gap-0.5 text-sm font-semibold text-primary hover:text-primary-dark">All categories <IoChevronForwardOutline /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {REFERRAL_CATEGORIES.map(({ type, label, text, icon: Icon, accent }) => (
                <button
                  key={type}
                  onClick={() => navigate(`/patient/doctors/list?type=${type}`)}
                  className="group flex flex-col items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md sm:p-5"
                >
                  <span className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br text-2xl ${accent}`}><Icon /></span>
                  <span>
                    <span className="block font-bold text-secondary">{label}</span>
                    <span className="mt-0.5 hidden text-sm text-slate-500 sm:block">{text}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Status overview */}
          <section>
            <h2 className="mb-3 text-lg font-bold text-secondary">Referral status</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              {STAT_ORDER.map((s) => (
                <button key={s} onClick={() => navigate('/patient/referrals')} className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-primary hover:shadow-md">
                  <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <span className={`h-2 w-2 rounded-full ${STAT_DOT[s]}`} /> {REFERRAL_STATUS_META[s].label}
                  </span>
                  <p className="mt-2 text-3xl font-extrabold text-secondary">{referrals.counts[s] || 0}</p>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Recent */}
        <aside>
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-secondary">Recent referrals</h2>
              {referrals.items.length > 0 && (
                <button onClick={() => navigate('/patient/referrals')} className="text-sm font-semibold text-primary hover:text-primary-dark">View all</button>
              )}
            </div>
            {referrals.items.length === 0 ? (
              <EmptyState icon={IoDocumentTextOutline} title="No referrals yet" text="Choose a category to refer your first patient." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {referrals.items.map((r) => {
                  const p = r.providerId || {}
                  const consultant = r.providerType === 'consultant_doctor'
                  const providerName = [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Provider'
                  return (
                    <li key={r._id}>
                      <button onClick={() => navigate('/patient/referrals')} className="flex w-full items-center justify-between gap-3 py-3 text-left">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-slate-900">{r.patient?.name}</span>
                          <span className="block truncate text-xs text-slate-500">To {consultant ? `Dr. ${providerName}` : providerName} · {consultant ? p.specialization : getProviderTypeLabel(r.providerType)}</span>
                          <span className="block text-xs text-slate-400">{formatReferralDate(r.createdAt)}</span>
                        </span>
                        <ReferralStatusBadge status={r.status} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}

export default PatientDashboard
