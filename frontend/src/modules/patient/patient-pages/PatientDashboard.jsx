import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoAddOutline, IoArrowForwardOutline, IoChevronBackOutline, IoChevronForwardOutline, IoCloseCircleOutline, IoDocumentTextOutline, IoSearchOutline, IoTimeOutline, IoWalkOutline } from 'react-icons/io5'
import { getReferrals, getActiveBanners, getPatientProfile } from '../patient-services/patientService'
import { getFileUrl } from '../../../utils/apiClient'
import { formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import { Card, EmptyState } from '../../../components/ui'
import PageLoader from '../../../components/PageLoader'
import ReferBySpeciality from '../patient-components/ReferBySpeciality'
import FeaturedDoctors from '../patient-components/FeaturedDoctors'
import ShareReferralCard from '../../../components/ShareReferralCard'

const STATUS_TILES = [
  {
    key: 'consultation_pending',
    label: 'Consultation Pending',
    Icon: IoTimeOutline,
    tile: 'from-amber-50 to-amber-100/60',
    chip: 'bg-amber-500',
    getCount: (counts, tabCounts) => tabCounts.consultation_pending ?? (counts.consultation_pending || 0),
  },
  {
    key: 'visited',
    label: 'Patient Visited',
    Icon: IoWalkOutline,
    tile: 'from-indigo-50 to-indigo-100/60',
    chip: 'bg-indigo-500',
    getCount: (counts, tabCounts) => tabCounts.visited ?? ((counts.visited || 0) + (counts.completed || 0)),
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    Icon: IoCloseCircleOutline,
    tile: 'from-rose-50 to-rose-100/60',
    chip: 'bg-rose-500',
    getCount: (counts, tabCounts) => tabCounts.cancelled ?? (counts.cancelled || 0),
  },
]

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
            className={`relative aspect-[11/5] sm:aspect-[3/1] min-w-full snap-start overflow-hidden bg-slate-100 ${b.link ? 'cursor-pointer' : ''}`}
          >
            <img src={getFileUrl(b.imageUrl)} alt={b.title || 'Banner'} className="absolute inset-0 h-full w-full object-cover" />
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
  const [banners, setBanners] = useState([])
  const [selectedSpeciality, setSelectedSpeciality] = useState('')
  const [referrals, setReferrals] = useState({ items: [], counts: {}, tabCounts: {} })
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.allSettled([getActiveBanners(), getReferrals({ limit: 3 }), getPatientProfile()]).then(([bn, refs, prof]) => {
      if (!active) return
      if (bn.status === 'fulfilled') setBanners(Array.isArray(bn.value) ? bn.value : [])
      if (refs.status === 'fulfilled') setReferrals({ items: refs.value.items || [], counts: refs.value.counts || {}, tabCounts: refs.value.tabCounts || {} })
      if (prof.status === 'fulfilled') setProfile(prof.value?.data?.patient || prof.value?.data || null)
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  if (loading) return <PageLoader />

  const total = Object.values(referrals.counts).reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-6 lg:space-y-8">
      {banners.length > 0 && <BannerCarousel banners={banners} />}

      {/* Status overview */}
      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-secondary">Referral status</h2>
          <span className="rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
            {total} total
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => navigate('/patient/doctors')}
            className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100/60 p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <IoAddOutline className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold leading-tight text-slate-900">New Reference</span>
              <span className="block text-xs font-medium leading-tight text-slate-600">Refer a patient</span>
            </span>
          </button>
          {STATUS_TILES.map(({ key, label, Icon: StatIcon, tile, chip, getCount }) => (
            <button
              key={key}
              type="button"
              onClick={() => navigate(`/patient/referrals?tab=${key}`)}
              className={`flex items-center gap-3 rounded-2xl bg-gradient-to-br p-3 text-left transition hover:-translate-y-0.5 hover:shadow-md ${tile}`}
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${chip}`}>
                <StatIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-2xl font-extrabold leading-tight text-slate-900">{getCount(referrals.counts, referrals.tabCounts)}</span>
                <span className="block text-xs font-semibold leading-tight text-slate-600">{label}</span>
              </span>
            </button>
          ))}
        </div>
      </Card>

      <ReferBySpeciality selected={selectedSpeciality} onSelect={setSelectedSpeciality}>
        <FeaturedDoctors specialty={selectedSpeciality} className="my-5" />
      </ReferBySpeciality>

      <ShareReferralCard
        compact
        referralCode={profile?.referralCode}
        referralCount={profile?.referralCount || 0}
      />

      {/* Doctors Directory / Find Doctor CTA */}
      <button
        type="button"
        onClick={() => navigate('/patient/doctors-directory')}
        className="flex w-full items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-secondary-dark via-secondary to-primary px-5 py-4 text-left text-white shadow-md transition hover:opacity-95 hover:shadow-lg active:scale-[0.99]"
      >
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
            <IoSearchOutline className="h-6 w-6 text-white" aria-hidden="true" />
          </span>
          <div>
            <p className="text-base font-bold leading-tight sm:text-lg">Find Doctor · Doctors Directory</p>
            <p className="mt-0.5 text-xs text-white/80 sm:text-sm">Browse specialist doctors, clinic addresses &amp; direct contact numbers</p>
          </div>
        </div>
        <IoArrowForwardOutline className="h-6 w-6 shrink-0" aria-hidden="true" />
      </button>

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
            <ul className="space-y-2">
              {referrals.items.slice(0, 3).map((r) => {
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
  )
}

export default PatientDashboard
