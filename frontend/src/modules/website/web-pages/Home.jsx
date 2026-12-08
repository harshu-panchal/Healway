import { useBranding } from '../../../contexts/BrandingContext'
import { useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  IoArrowForwardOutline,
  IoChevronDownOutline,
  IoCheckmarkCircleOutline,
  IoNotificationsOutline,
  IoMicOutline,
  IoShieldCheckmarkOutline,
  IoSearchOutline,
  IoSendOutline,
  IoPulseOutline,
  IoAddOutline,
  IoRibbonOutline,
} from 'react-icons/io5'
import { FaUserMd, FaStethoscope, FaXRay, FaHospitalUser } from 'react-icons/fa'
import { MdOutlineMonitorHeart } from 'react-icons/md'
import WebNavbar from '../web-components/WebNavbar'
import WebFooter from '../web-components/WebFooter'
import slideRefer from '../../../assets/images/img6.png'
import slideTrack from '../../../assets/images/img2.png'
import slideNetwork from '../../../assets/images/img4.png'
import slideGrow from '../../../assets/images/img3.png'
import slideGrow2 from '../../../assets/images/img6.png'

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5 },
}

const heroSlides = [
  {
    image: slideRefer,
    headline: ['Smarter Referrals.', 'Better Patient Care.'],
    text: 'connects general practitioners with consultants, Sonography, X-ray and MRI centres. Refer a patient in seconds and follow the outcome.',
  },
  {
    image: slideTrack,
    headline: ['Track every', 'outcome'],
    text: 'Get notified the moment a consultant accepts or sees your patient. No calls, no chasing.',
  },
  {
    image: slideNetwork,
    headline: ['A trusted', 'network'],
    text: 'Verified consultants, Sonography, X-ray and MRI centres in one place.',
  },
  {
    image: slideGrow,
    headline: ['Grow your', 'practice'],
    text: 'Consultants receive qualified referrals directly from general practitioners.',
  },
]

const Chip = ({ icon: Icon, children, className = '' }) => (
  <div className={`absolute flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-xl ring-1 ring-primary/10 ${className}`}>
    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-lg text-white">
      <Icon />
    </span>
    <span className="text-sm font-semibold leading-tight text-secondary">{children}</span>
  </div>
)

const Card = ({ className = '', children }) => (
  <div className={`rounded-3xl bg-white p-5 shadow-2xl ring-1 ring-secondary/10 ${className}`}>{children}</div>
)

const ReferVisual = () => (
  <>
    <Card className="absolute left-10 top-4 w-72 -rotate-2">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary/10 text-lg text-secondary"><FaUserMd /></span>
        <div>
          <p className="text-sm font-bold text-secondary">New referral</p>
          <p className="text-xs text-slate-500">Takes less than a minute</p>
        </div>
      </div>
      <div className="space-y-2.5 text-xs">
        <div className="rounded-xl bg-slate-50 px-3 py-2"><span className="text-slate-400">Patient</span><p className="font-semibold text-secondary">Ravi Kumar · 45 · M</p></div>
        <div className="rounded-xl bg-slate-50 px-3 py-2"><span className="text-slate-400">Refer to</span><p className="font-semibold text-secondary">Cardiologist · Dr. A. Sharma</p></div>
        <div className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2.5 text-primary">
          <IoMicOutline className="text-lg" />
          <span className="flex flex-1 items-end gap-0.5">
            {[6, 12, 8, 16, 10, 14, 7, 12, 9, 15, 8, 11].map((h, i) => <i key={i} className="w-1 rounded-full bg-primary/70" style={{ height: h }} />)}
          </span>
          <span className="font-semibold">0:24</span>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white"><IoSendOutline /> Send referral</div>
    </Card>
    <Chip icon={IoCheckmarkCircleOutline} className="right-2 top-24">Referral Sent<br /><span className="text-primary">Successfully</span></Chip>
    <Chip icon={IoShieldCheckmarkOutline} className="bottom-8 right-10">Verified<br /><span className="text-primary">consultants</span></Chip>
  </>
)

const TrackVisual = () => {
  const steps = [
    { label: 'Referral sent', time: '10:02 AM', done: true },
    { label: 'Consultant accepted', time: '10:15 AM', done: true },
    { label: 'Patient seen', time: 'Just now', done: true, current: true },
  ]
  return (
    <>
      <Card className="absolute left-10 top-6 w-80 rotate-1">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-secondary">Ravi Kumar</p>
            <p className="text-xs text-slate-500">Referred to Dr. A. Sharma</p>
          </div>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">Seen</span>
        </div>
        <ol className="space-y-4">
          {steps.map((st, i) => (
            <li key={st.label} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm text-white ${st.current ? 'bg-primary ring-4 ring-primary/20' : 'bg-primary'}`}><IoCheckmarkCircleOutline /></span>
                {i < steps.length - 1 && <span className="mt-1 h-6 w-0.5 bg-primary/40" />}
              </div>
              <div>
                <p className="text-sm font-semibold text-secondary">{st.label}</p>
                <p className="text-xs text-slate-500">{st.time}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>
      <Chip icon={IoNotificationsOutline} className="right-4 top-16">Status updated<br /><span className="text-primary">Patient seen</span></Chip>
    </>
  )
}

const networkTiles = [
  { icon: FaUserMd, label: 'Consultants' },
  { icon: MdOutlineMonitorHeart, label: 'Sonography' },
  { icon: FaXRay, label: 'X-ray' },
  { icon: IoPulseOutline, label: 'MRI' },
]

const NetworkVisual = () => (
  <>
    <Card className="absolute left-8 top-6 w-80">
      <p className="mb-4 text-sm font-bold text-secondary">Verified providers</p>
      <div className="grid grid-cols-2 gap-3">
        {networkTiles.map(({ icon: Icon, label }) => (
          <div key={label} className="relative flex flex-col items-center rounded-2xl bg-gradient-to-br from-primary/10 to-secondary/10 px-3 py-4">
            <IoCheckmarkCircleOutline className="absolute right-2 top-2 text-primary" />
            <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-white text-2xl text-primary shadow">
              <Icon />
            </span>
            <span className="text-xs font-bold text-secondary">{label}</span>
          </div>
        ))}
      </div>
    </Card>
    <Chip icon={IoShieldCheckmarkOutline} className="-right-2 bottom-12">Every provider<br /><span className="text-primary">is reviewed</span></Chip>
  </>
)

const GrowVisual = () => (
  <>
    <Card className="absolute left-8 top-6 w-80 -rotate-1">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-bold text-secondary">Referrals received</p>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">This month</span>
      </div>
      <div className="flex h-28 items-end gap-2">
        {[35, 50, 42, 66, 58, 80, 95].map((h, i) => (
          <div key={i} className="flex-1 rounded-t-lg bg-gradient-to-t from-secondary to-primary" style={{ height: `${h}%`, opacity: 0.5 + i * 0.07 }} />
        ))}
      </div>
      <div className="mt-4 space-y-2 text-xs">
        {['New referral from a GP', 'Patient visit confirmed'].map((t) => (
          <div key={t} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 font-semibold text-secondary">
            <IoCheckmarkCircleOutline className="text-base text-primary" /> {t}
          </div>
        ))}
      </div>
    </Card>
    <Chip icon={IoRibbonOutline} className="right-2 top-20">Qualified referrals<br /><span className="text-primary">direct from GPs</span></Chip>
  </>
)

const heroVisuals = [ReferVisual, TrackVisual, NetworkVisual, GrowVisual]

const trustBadges = [
  { icon: IoRibbonOutline, label: 'Trusted by healthcare professionals' },
  { icon: IoSendOutline, label: 'Fast & easy referrals' },
  { icon: IoShieldCheckmarkOutline, label: 'Secure & reliable' },
]

const HeroBanner = ({ appName, onJoin, onHow }) => {
  const trackRef = useRef(null)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)

  const goTo = (i) => {
    const el = trackRef.current
    if (!el) return
    const n = (i + heroSlides.length) % heroSlides.length
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' })
    setIndex(n)
  }

  const handleScroll = () => {
    const el = trackRef.current
    if (!el) return
    const i = Math.round(el.scrollLeft / el.clientWidth)
    if (i !== index) setIndex(i)
  }

  useEffect(() => {
    if (paused) return undefined
    const t = setInterval(() => goTo(index + 1), 5000)
    return () => clearInterval(t)
  })

  return (
    <section
      className="relative bg-white pt-16 md:pt-20"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {heroSlides.map((slide, i) => (
          <div
            key={slide.headline.join(' ')}
            className="relative min-w-full snap-start overflow-hidden bg-gradient-to-br from-primary/15 via-white to-secondary/10"
          >
            <div className="pointer-events-none absolute -right-32 -top-24 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-40 left-1/4 h-80 w-[40rem] rounded-[50%] bg-secondary/10 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-12 -left-[10%] z-[1] h-24 w-[120%] rounded-[50%] bg-white" />
            <div
              className="pointer-events-none absolute right-10 top-24 hidden h-20 w-28 opacity-60 lg:block"
              style={{ backgroundImage: 'radial-gradient(circle, rgb(27 154 47 / 0.5) 2px, transparent 2px)', backgroundSize: '14px 14px' }}
            />
            {/* Background image */}
            <div className="pointer-events-none absolute right-[4%] top-1/2 hidden h-[26rem] w-[26rem] -translate-y-1/2 rounded-full bg-white/70 shadow-[0_0_80px_rgba(27,154,47,0.18)] lg:block xl:h-[30rem] xl:w-[30rem]" />
            <div
              className="pointer-events-none absolute inset-0 bg-contain bg-[position:88%_center] bg-no-repeat opacity-25 lg:hidden"
              style={{ backgroundImage: `url(${slide.image})` }}
            />
            <div className="pointer-events-none absolute right-[3%] top-1/2 z-[2] hidden h-[26rem] w-[28rem] -translate-y-1/2 lg:block xl:right-[6%]">
              {(() => {
                const Visual = heroVisuals[i]
                return <Visual />
              })()}
            </div>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white via-white/80 to-transparent lg:via-white/30" />

            <div className="relative mx-auto flex min-h-[460px] max-w-7xl items-center px-4 pb-24 pt-8 sm:px-6 md:min-h-[500px] lg:px-8">
              <div className="max-w-xl space-y-6">
                {i === 0 && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
                    <FaHospitalUser /> Doctor-to-doctor referral platform
                  </span>
                )}
                {i === 0 ? (
                  <h1 className="text-3xl font-bold leading-tight text-secondary sm:text-5xl">
                    {slide.headline[0]}
                    <span className="block text-primary">{slide.headline[1]}</span>
                  </h1>
                ) : (
                  <h2 className="text-3xl font-bold leading-tight text-secondary sm:text-5xl">
                    {slide.headline[0]}
                    <span className="block text-primary">{slide.headline[1]}</span>
                  </h2>
                )}
                <p className="text-lg text-slate-600 sm:text-xl">
                  {i === 0 ? `${appName} ${slide.text}` : slide.text}
                </p>
                <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                  <button
                    onClick={() => onJoin('patient')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-primary px-7 py-3.5 text-base font-semibold text-white shadow-lg transition hover:bg-primary-dark hover:shadow-xl"
                  >
                    <FaStethoscope /> I’m a General Practitioner
                    <IoArrowForwardOutline />
                  </button>
                  <button
                    onClick={() => onJoin('doctor')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-secondary px-7 py-3.5 text-base font-semibold text-white shadow-lg transition hover:bg-secondary-dark hover:shadow-xl"
                  >
                    <FaUserMd /> I’m a Consultant
                    <IoArrowForwardOutline />
                  </button>
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
                  {trustBadges.map(({ icon: Icon, label }) => (
                    <span key={label} className="flex items-center gap-2 text-xs font-semibold text-secondary sm:text-sm">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-base text-primary">
                        <Icon />
                      </span>
                      {label}
                    </span>
                  ))}
                </div>
                <button
                  onClick={onHow}
                  className="flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-primary"
                >
                  See how it works <IoChevronDownOutline />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => goTo(index - 1)}
        aria-label="Previous slide"
        className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-secondary shadow-lg transition hover:bg-white md:flex"
      >
        <IoArrowForwardOutline className="rotate-180" />
      </button>
      <button
        onClick={() => goTo(index + 1)}
        aria-label="Next slide"
        className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-secondary shadow-lg transition hover:bg-white md:flex"
      >
        <IoArrowForwardOutline />
      </button>

      <div className="absolute bottom-3 left-0 right-0 z-10 flex items-center justify-center gap-2">
        {heroSlides.map((sl, i) => (
          <button
            key={sl.headline.join(' ')}
            onClick={() => goTo(i)}
            aria-label={`Show slide ${i + 1}`}
            className={`h-2 rounded-full transition-all ${i === index ? 'w-7 bg-primary' : 'w-2 bg-slate-300 hover:bg-primary/50'}`}
          />
        ))}
      </div>
    </section>
  )
}

const steps = [
  {
    icon: IoSearchOutline,
    title: 'Find the right provider',
    text: 'Browse verified consultants by specialization or symptom, or pick a Sonography, X-ray or MRI centre.',
  },
  {
    icon: IoSendOutline,
    title: 'Refer your patient',
    text: 'Add the patient’s name, age, gender, mobile and a clinical note, with an optional voice note. No scheduling, no payment.',
  },
  {
    icon: IoNotificationsOutline,
    title: 'Track the outcome',
    text: 'The consultant updates the status when the patient visits, and you are notified instantly.',
  },
]

const referTo = [
  { icon: FaUserMd, title: 'Consultant Doctors', text: 'Every specialization, with symptom-based search', cta: 'Search Doctors' },
  { icon: MdOutlineMonitorHeart, title: 'Sonography Centres', text: 'Find centres by name and location', cta: 'Find Centre' },
  { icon: FaXRay, title: 'X-ray Centres', text: 'Refer for imaging in a few taps', cta: 'Book X-ray' },
  { icon: IoPulseOutline, title: 'MRI Centres', text: 'Send patients to trusted MRI centres', cta: 'Find MRI' },
]

const gpPoints = [
  'Refer patients to consultants and diagnostic centres',
  'Refer for yourself or on behalf of a patient',
  'Real-time status updates on every referral',
  'Verified providers with clear profiles',
]

const consultantPoints = [
  'Receive referrals directly from general practitioners',
  'Update patient status in one tap',
  'No fixed dates, no payments to handle in the app',
  'Stay visible to GPs while your plan is active',
]

const features = [
  { icon: IoMicOutline, title: 'Voice notes', text: 'Record a quick clinical note instead of typing.' },
  { icon: IoNotificationsOutline, title: 'Push notifications', text: 'Know the moment a referral is received or updated.' },
  { icon: IoShieldCheckmarkOutline, title: 'Verified doctors', text: 'Every provider is reviewed before going live.' },
  { icon: IoRibbonOutline, title: 'Subscription plans', text: 'Consultants choose a plan that fits their practice.' },
]

const Home = () => {
  const { appName } = useBranding()
  const navigate = useNavigate()

  const join = (role) =>
    navigate('/onboarding', { state: { initialMode: 'signup', initialRole: role } })

  const scrollTo = (selector) =>
    document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="min-h-screen bg-white">
      <WebNavbar />

      {/* Hero */}
      <HeroBanner appName={appName} onJoin={join} onHow={() => scrollTo('#how')} />

      {/* Refer to */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-primary/5 to-white py-10 md:py-14">
        <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-secondary/10 blur-3xl" />
        <div
          className="pointer-events-none absolute left-8 top-16 hidden h-24 w-24 opacity-50 md:block"
          style={{ backgroundImage: 'radial-gradient(circle, rgb(34 160 60 / 0.45) 2px, transparent 2px)', backgroundSize: '16px 16px' }}
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="mb-8 text-center">
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Our services</span>
            <h2 className="mt-2 text-3xl font-bold text-secondary md:text-4xl">Refer to the right place</h2>
            <p className="mt-3 text-slate-600">One app for every referral your patients need.</p>
            <div className="mx-auto mt-4 h-1 w-16 rounded-full bg-primary" />
          </motion.div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {referTo.map(({ icon: Icon, title, text, cta }, i) => (
              <motion.button
                type="button"
                key={title}
                {...fadeUp}
                transition={{ duration: 0.5, delay: i * 0.08 }}
                onClick={() => join('patient')}
                className="group relative flex flex-col items-center overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-7 text-center shadow-sm transition duration-300 hover:-translate-y-2 hover:border-primary/60 hover:shadow-2xl"
              >
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-primary/10 to-transparent opacity-0 transition group-hover:opacity-100" />
                <div className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 via-primary/10 to-secondary/10 ring-8 ring-primary/5 transition group-hover:scale-105">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-3xl text-primary shadow-md">
                    <Icon />
                  </div>
                </div>
                <h3 className="text-lg font-bold text-secondary">{title}</h3>
                <p className="mt-2 text-sm text-slate-600">{text}</p>
                <span className="relative mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  {cta}
                  <IoArrowForwardOutline className="transition group-hover:translate-x-1" />
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="relative overflow-hidden bg-white py-10 md:py-14">
        <div className="pointer-events-none absolute -right-24 top-0 h-72 w-72 rounded-full bg-secondary/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="mb-8 text-center">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Simple process</span>
            <h2 className="mt-2 text-3xl font-bold text-secondary md:text-4xl">How {appName} works</h2>
            <p className="mt-3 text-slate-600">Three simple steps from consultation room to the right specialist.</p>
            <div className="mx-auto mt-4 h-1 w-16 rounded-full bg-primary" />
          </motion.div>
          <motion.div {...fadeUp} className="relative grid divide-y divide-primary/20 md:grid-cols-3 md:divide-x md:divide-y-0">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="relative flex gap-4 p-7 md:p-8">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-white shadow-md">{i + 1}</span>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-secondary">{title}</h3>
                    <Icon className="text-xl text-primary" />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
                </div>
                {i < steps.length - 1 && (
                  <span className="absolute -right-4 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white text-primary shadow-md ring-1 ring-primary/20 md:flex">
                    <IoArrowForwardOutline />
                  </span>
                )}
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Audiences */}
      <section id="gp" className="bg-gradient-to-b from-white via-primary/5 to-white py-10 md:py-14">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <motion.div {...fadeUp} className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/15 via-primary/5 to-white p-8 md:p-10">
            <img src={slideGrow2} alt="" className="pointer-events-none absolute -bottom-2 -right-4 hidden w-64 opacity-90 sm:block" />
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-2xl text-white shadow-lg"><FaStethoscope /></span>
            <h3 className="text-2xl font-bold text-secondary">For General Practitioners</h3>
            <ul className="relative mt-5 space-y-3 sm:max-w-[60%]">
              {gpPoints.map((p) => (
                <li key={p} className="flex gap-2 text-slate-700"><IoCheckmarkCircleOutline className="mt-0.5 shrink-0 text-xl text-primary" />{p}</li>
              ))}
            </ul>
            <button onClick={() => join('patient')} className="relative mt-8 flex items-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-white shadow-lg transition hover:bg-primary-dark">
              Join as GP <IoArrowForwardOutline />
            </button>
          </motion.div>

          <motion.div {...fadeUp} id="consultants" transition={{ duration: 0.5, delay: 0.1 }} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-secondary via-secondary to-secondary-light p-8 text-white md:p-10">
            <FaHospitalUser className="pointer-events-none absolute -bottom-6 -right-4 text-[11rem] text-white/10" />
            <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-primary/30 blur-3xl" />
            <span className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-2xl text-primary-lighter ring-1 ring-white/20"><FaUserMd /></span>
            <h3 className="relative text-2xl font-bold">For Consultants &amp; Centres</h3>
            <ul className="relative mt-5 space-y-3">
              {consultantPoints.map((p) => (
                <li key={p} className="flex gap-2 text-white/90"><IoCheckmarkCircleOutline className="mt-0.5 shrink-0 text-xl text-primary-lighter" />{p}</li>
              ))}
            </ul>
            <button onClick={() => join('doctor')} className="relative mt-8 flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-semibold text-secondary shadow-lg transition hover:bg-slate-100">
              Join as Consultant <IoArrowForwardOutline />
            </button>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-white to-secondary/10 py-10 md:py-14">
        <div className="pointer-events-none absolute left-1/3 -top-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="mb-8 text-center">
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-primary">Why {appName}</span>
            <h2 className="mt-2 text-3xl font-bold text-secondary md:text-4xl">Built for busy clinics</h2>
            <div className="mx-auto mt-4 h-1 w-16 rounded-full bg-primary" />
          </motion.div>
          <motion.div {...fadeUp} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex flex-col items-center rounded-2xl bg-white/80 p-6 text-center shadow-sm ring-1 ring-primary/10 transition hover:-translate-y-1 hover:shadow-lg">
                <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-primary/20 to-secondary/10 text-2xl text-primary ring-8 ring-primary/5">
                  <Icon />
                </span>
                <h3 className="font-bold text-secondary">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-white px-4 pb-10 sm:px-6 md:pb-14 lg:px-8">
        <motion.div
          {...fadeUp}
          className="relative mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-secondary via-secondary to-primary px-8 py-10 text-center md:flex-row md:px-12 md:text-left"
        >
          <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <h2 className="text-3xl font-bold text-white md:text-4xl">Better Connections. Smarter Referrals.</h2>
            <p className="mt-2 text-white/90">Join a growing network of healthcare professionals and simplify patient referrals.</p>
          </div>
          <div className="relative flex shrink-0 flex-col gap-3 sm:flex-row">
            <button onClick={() => join('patient')} className="rounded-xl bg-white px-6 py-3 font-semibold text-secondary shadow-lg transition hover:bg-slate-100">
              Join as General Practitioner
            </button>
            <button onClick={() => join('doctor')} className="rounded-xl border-2 border-white px-6 py-3 font-semibold text-white transition hover:bg-white/10">
              Join as Consultant
            </button>
          </div>
        </motion.div>
      </section>

      <WebFooter />
    </div>
  )
}

export default Home
