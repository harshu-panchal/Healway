import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoArrowForwardOutline, IoChevronBackOutline, IoChevronForwardOutline, IoDocumentTextOutline, IoTimeOutline, IoThumbsUpOutline, IoWalkOutline, IoCheckmarkDoneOutline } from 'react-icons/io5'
import { getPatientProfile, getReferrals, getActiveBanners } from '../patient-services/patientService'
import { REFERRAL_CATEGORIES } from '../../../utils/providerCategories'
import { REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import { useBranding } from '../../../contexts/BrandingContext'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import { Card, EmptyState } from '../../../components/ui'
import PageLoader from '../../../components/PageLoader'
import ReferBySpeciality from '../patient-components/ReferBySpeciality'
import FeaturedDoctors from '../patient-components/FeaturedDoctors'

const STAT_ORDER = ['pending', 'accepted', 'visited', 'completed']
const STAT_STYLE = {
  pending: { Icon: IoTimeOutline, tile: 'from-amber-50 to-amber-100/60', chip: 'bg-amber-500' },
  accepted: { Icon: IoThumbsUpOutline, tile: 'from-blue-50 to-blue-100/60', chip: 'bg-blue-500' },
  visited: { Icon: IoWalkOutline, tile: 'from-indigo-50 to-indigo-100/60', chip: 'bg-indigo-500' },
  completed: { Icon: IoCheckmarkDoneOutline, tile: 'from-emerald-50 to-emerald-100/60', chip: 'bg-emerald-500' },
}

/** Swipeable carousel of the admin managed banners. */
const BannerCarousel = ({ banners }) => {
  const navigate = useNavigate()
  const trackRef = useRef(null)
  const [slideIndex, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = banners.length
  // Never point past the last banner (the list can get shorter)
  const index = Math.min(slideIndex, count - 1)

  const goTo = (i) => {
    const el = trackRef.current
    if (!el) return
    const n = (i + count) % count
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' })
    setIndex(n)
  }

  const onScroll = () => {
    const el = trackRef.current
    if (!el) return
    const i = Math.round(el.scrollLeft / el.clientWidth)
    if (i !== index) setIndex(i)
  }

  useEffect(() => {
    if (count <= 1 || paused) return undefined
    const t = setInterval(() => goTo(index + 1), 5000)
    return () => clearInterval(t)
  })

  const open = (link) => {
    if (!link) return
    if (/^https?:\/\//.test(link)) window.open(link, '_blank', 'noopener,noreferrer')
    else navigate(link)
  }

  return (
    <section
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      <div
        ref={trackRef}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth rounded-2xl shadow-lg sm:rounded-3xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {banners.map((b, i) => (
          <div
            key={b._id || i}
            onClick={() => open(b.link)}
            className={`relative aspect-[3/1] min-w-full snap-start overflow-hidden bg-slate-100 ${b.link ? 'cursor-pointer' : ''}`}
          >
            <img src={b.imageUrl} alt={b.title || 'Banner'} className="absolute inset-0 h-full w-full object-cover" />
            {b.title && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/60 to-transparent px-3 pb-1.5 pt-4 md:px-6 md:pb-10 md:pt-8">
                <h3 className="line-clamp-1 text-xs font-bold text-white drop-shadow md:text-base">{b.title}</h3>
              </div>
            )}
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            onClick={() => goTo(index - 1)}
            aria-label="Previous"
            className="absolute left-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-secondary shadow-md hover:bg-white md:flex"
          >
            <IoChevronBackOutline />
          </button>
          <button
            onClick={() => goTo(index + 1)}
            aria-label="Next"
            className="absolute right-3 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-secondary shadow-md hover:bg-white md:flex"
          >
            <IoChevronForwardOutline />
          </button>
          <div className="mt-2.5 flex justify-center gap-1.5 md:absolute md:bottom-3 md:left-1/2 md:mt-0 md:-translate-x-1/2">
            {Array.from({ length: count }).map((_, i) => (
              <button
                key={i}
                onClick={() => goTo(i)}
                aria-label={`Slide ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-secondary md:bg-white' : 'w-1.5 bg-slate-300 md:bg-white/50'}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}

const PatientDashboard = () => {
  const navigate = useNavigate()
  const { appName, tagline } = useBranding()
  const [name, setName] = useState('')
  const [isDoctor, setIsDoctor] = useState(true)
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
        setIsDoctor((p.registeringAs || 'doctor') === 'doctor')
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
      {banners.length > 0 && <BannerCarousel banners={banners} />}

      {/* Welcome card */}
      <div className="relative overflow-hidden rounded-2xl shadow-lg sm:rounded-3xl bg-gradient-to-br from-secondary-dark via-secondary to-secondary-light p-4 text-white sm:px-10 sm:py-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex flex-col gap-3 sm:gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-white/70 sm:text-sm">Welcome back</p>
            <h1 className="text-lg font-bold tracking-tight sm:mt-1 sm:text-3xl">{name ? `${isDoctor ? 'Dr. ' : ''}${name}` : 'Welcome'}</h1>
            <p className="mt-1 text-xs leading-snug text-white/80 sm:mt-2 sm:text-base sm:leading-relaxed">
              {tagline ? `${appName} · ${tagline}.` : appName} Refer patients to verified consultants and diagnostic centres, and follow every outcome.
            </p>
            <div className="mt-3 flex gap-2 sm:mt-5 sm:flex-wrap sm:gap-3">
              <button onClick={() => navigate('/patient/doctors')} className="inline-flex items-center gap-2 flex-1 justify-center rounded-lg bg-primary px-3 py-2 text-xs sm:flex-none sm:rounded-xl sm:px-5 sm:py-3 sm:text-sm font-semibold text-white shadow-md transition hover:bg-primary-dark">
                Refer a patient <IoArrowForwardOutline />
              </button>
              <button onClick={() => navigate('/patient/referrals')} className="inline-flex items-center gap-2 flex-1 justify-center rounded-lg border border-white/30 px-3 py-2 text-xs sm:flex-none sm:rounded-xl sm:px-5 sm:py-3 sm:text-sm font-semibold text-white transition hover:bg-white/10">
                View referrals
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 md:w-72">
            <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 sm:block sm:rounded-2xl sm:p-4 backdrop-blur ring-1 ring-white/15">
              <p className="text-lg font-extrabold sm:text-3xl">{total}</p>
              <p className="text-[10px] font-medium uppercase leading-tight tracking-wide text-white/70 sm:text-xs">Total referrals</p>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 sm:block sm:rounded-2xl sm:p-4 backdrop-blur ring-1 ring-white/15">
              <p className="text-lg font-extrabold sm:text-3xl">{referrals.counts.completed || 0}</p>
              <p className="text-[10px] font-medium uppercase leading-tight tracking-wide text-white/70 sm:text-xs">Completed</p>
            </div>
          </div>
        </div>
      </div>

      {/* Refer to */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-secondary">Refer to</h2>
          <button onClick={() => navigate('/patient/doctors')} className="flex items-center gap-0.5 text-sm font-semibold text-primary hover:text-primary-dark">All categories <IoChevronForwardOutline /></button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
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

      <ReferBySpeciality />

      <FeaturedDoctors />

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        {/* Status overview */}
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-secondary">Referral status</h2>
            <span className="rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
              {Object.values(referrals.counts).reduce((sum, n) => sum + n, 0)} total
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {STAT_ORDER.map((s) => {
              const { Icon: StatIcon, tile, chip } = STAT_STYLE[s]
              return (
                <button key={s} type="button" onClick={() => navigate('/patient/referrals')} className={`flex items-center gap-3 rounded-2xl bg-gradient-to-br p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md ${tile}`}>
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${chip}`}>
                    <StatIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-2xl font-extrabold leading-tight text-slate-900">{referrals.counts[s] || 0}</span>
                    <span className="block text-xs font-semibold leading-tight text-slate-600">{REFERRAL_STATUS_META[s].label}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </Card>

        {/* Recent */}
        <Card className="p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-bold text-secondary">Recent referrals</h2>
            {referrals.items.length > 0 && (
              <button type="button" onClick={() => navigate('/patient/referrals')} className="flex items-center gap-0.5 text-sm font-semibold text-primary hover:text-primary-dark">View all <IoChevronForwardOutline /></button>
            )}
          </div>
          {referrals.items.length === 0 ? (
            <EmptyState icon={IoDocumentTextOutline} title="No referrals yet" text="Choose a category to refer your first patient." />
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto">
              {referrals.items.map((r) => {
                const p = r.providerId || {}
                const consultant = r.providerType === 'consultant_doctor'
                const providerName = [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Provider'
                return (
                  <li key={r._id}>
                    <button type="button" onClick={() => navigate('/patient/referrals')} className="flex w-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5 text-left transition hover:border-primary/40 hover:bg-white">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-secondary to-primary text-sm font-bold uppercase text-white">
                        {r.patient?.name?.charAt(0) || '?'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900">{r.patient?.name}</span>
                        <span className="block truncate text-xs text-slate-500">To {consultant ? `Dr. ${providerName}` : providerName} · {consultant ? p.specialization : getProviderTypeLabel(r.providerType)}</span>
                        <span className="block text-[11px] text-slate-400">{formatReferralDate(r.createdAt)}</span>
                      </span>
                      <ReferralStatusBadge status={r.status} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

export default PatientDashboard
