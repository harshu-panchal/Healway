import { useNavigate } from 'react-router-dom'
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
  IoRibbonOutline,
} from 'react-icons/io5'
import { FaUserMd, FaStethoscope, FaXRay, FaHospitalUser } from 'react-icons/fa'
import { MdOutlineMonitorHeart } from 'react-icons/md'
import WebNavbar from '../web-components/WebNavbar'
import WebFooter from '../web-components/WebFooter'
import refnexLogo from '../../../assets/logo/refnex-logo.png'

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5 },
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
  { icon: FaUserMd, title: 'Consultant Doctors', text: 'Every specialization, with symptom-based search' },
  { icon: MdOutlineMonitorHeart, title: 'Sonography Centres', text: 'Find centres by name and location' },
  { icon: FaXRay, title: 'X-ray Centres', text: 'Refer for imaging in a few taps' },
  { icon: IoPulseOutline, title: 'MRI Centres', text: 'Send patients to trusted MRI centres' },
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
  const navigate = useNavigate()

  const join = (role) =>
    navigate('/onboarding', { state: { initialMode: 'signup', initialRole: role } })

  const scrollTo = (selector) =>
    document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="min-h-screen bg-white">
      <WebNavbar />

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#f1faf3] via-white to-[#eaf1fa] pt-24 md:pt-32">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-secondary/10 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 sm:px-6 md:pb-24 lg:grid-cols-2 lg:px-8">
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7 }}
            className="space-y-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
              <FaHospitalUser /> Doctor-to-doctor referral platform
            </span>
            <h1 className="text-4xl font-bold leading-tight text-secondary sm:text-5xl lg:text-6xl">
              The Future of <span className="text-primary">Doctor Referrals</span>
            </h1>
            <p className="max-w-xl text-lg text-slate-600 sm:text-xl">
              RefNex connects general practitioners with consultants, Sonography, X-ray and MRI
              centres. Refer a patient in seconds and follow the outcome.
            </p>
            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <button
                onClick={() => join('patient')}
                className="flex items-center justify-center gap-2 rounded-xl bg-primary px-7 py-3.5 text-base font-semibold text-white shadow-lg transition hover:bg-primary-dark hover:shadow-xl"
              >
                <FaStethoscope /> I’m a General Practitioner
                <IoArrowForwardOutline />
              </button>
              <button
                onClick={() => join('doctor')}
                className="flex items-center justify-center gap-2 rounded-xl bg-secondary px-7 py-3.5 text-base font-semibold text-white shadow-lg transition hover:bg-secondary-dark hover:shadow-xl"
              >
                <FaUserMd /> I’m a Consultant
                <IoArrowForwardOutline />
              </button>
            </div>
            <button
              onClick={() => scrollTo('#how')}
              className="flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-primary"
            >
              See how it works <IoChevronDownOutline />
            </button>
          </motion.div>

          {/* Referral flow illustration */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="relative mx-auto w-full max-w-md"
          >
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <img src={refnexLogo} alt="RefNex" className="h-12 w-12 rounded-xl" />
                <div>
                  <p className="text-sm font-bold text-secondary">New Referral</p>
                  <p className="text-xs text-slate-500">General Practitioner → Consultant</p>
                </div>
              </div>
              <div className="space-y-3 py-4 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Patient</span><span className="font-semibold text-slate-900">Amit Shah, 46 M</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Refer to</span><span className="font-semibold text-slate-900">Dr. Rajesh Patel · Cardiology</span></div>
                <div className="flex items-center justify-between"><span className="text-slate-500">Voice note</span><span className="flex items-center gap-1 font-semibold text-primary"><IoMicOutline /> 0:24</span></div>
              </div>
              <div className="space-y-2 border-t border-slate-100 pt-4">
                {['Referral sent', 'Consultant accepted', 'Patient visited'].map((s, i) => (
                  <div key={s} className="flex items-center gap-2 text-sm">
                    <IoCheckmarkCircleOutline className={i < 2 ? 'text-lg text-primary' : 'text-lg text-slate-300'} />
                    <span className={i < 2 ? 'font-medium text-slate-800' : 'text-slate-400'}>{s}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -bottom-5 -right-3 flex items-center gap-2 rounded-2xl bg-secondary px-4 py-3 text-sm font-semibold text-white shadow-xl">
              <IoNotificationsOutline className="text-lg" /> Status updated
            </div>
          </motion.div>
        </div>
      </section>

      {/* Refer to */}
      <section className="bg-white py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <h2 className="text-3xl font-bold text-secondary md:text-4xl">Refer to the right place</h2>
            <p className="mt-3 text-slate-600">One app for every referral your patients need.</p>
          </motion.div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {referTo.map(({ icon: Icon, title, text }, i) => (
              <motion.div
                key={title}
                {...fadeUp}
                transition={{ duration: 0.5, delay: i * 0.08 }}
                className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm transition hover:-translate-y-1 hover:border-primary hover:shadow-lg"
              >
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-2xl text-primary">
                  <Icon />
                </div>
                <h3 className="font-bold text-secondary">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="bg-slate-50 py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="mb-12 text-center">
            <h2 className="text-3xl font-bold text-secondary md:text-4xl">How RefNex works</h2>
            <p className="mt-3 text-slate-600">Three simple steps from consultation room to the right specialist.</p>
          </motion.div>
          <div className="grid gap-8 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} {...fadeUp} transition={{ duration: 0.5, delay: i * 0.1 }} className="relative rounded-2xl bg-white p-7 shadow-sm">
                <span className="absolute -top-4 left-7 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-white shadow">{i + 1}</span>
                <Icon className="mb-4 mt-2 text-3xl text-secondary" />
                <h3 className="text-lg font-bold text-secondary">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Audiences */}
      <section id="gp" className="bg-white py-16 md:py-20">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <motion.div {...fadeUp} className="rounded-3xl border border-primary/20 bg-primary/5 p-8">
            <FaStethoscope className="mb-4 text-3xl text-primary" />
            <h3 className="text-2xl font-bold text-secondary">For General Practitioners</h3>
            <ul className="mt-5 space-y-3">
              {gpPoints.map((p) => (
                <li key={p} className="flex gap-2 text-slate-700"><IoCheckmarkCircleOutline className="mt-0.5 shrink-0 text-xl text-primary" />{p}</li>
              ))}
            </ul>
            <button onClick={() => join('patient')} className="mt-7 flex items-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-white transition hover:bg-primary-dark">
              Join as GP <IoArrowForwardOutline />
            </button>
          </motion.div>

          <motion.div {...fadeUp} id="consultants" transition={{ duration: 0.5, delay: 0.1 }} className="rounded-3xl bg-secondary p-8 text-white">
            <FaUserMd className="mb-4 text-3xl text-primary-lighter" />
            <h3 className="text-2xl font-bold">For Consultants & Centres</h3>
            <ul className="mt-5 space-y-3">
              {consultantPoints.map((p) => (
                <li key={p} className="flex gap-2 text-white/90"><IoCheckmarkCircleOutline className="mt-0.5 shrink-0 text-xl text-primary-lighter" />{p}</li>
              ))}
            </ul>
            <button onClick={() => join('doctor')} className="mt-7 flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-semibold text-secondary transition hover:bg-slate-100">
              Join as Consultant <IoArrowForwardOutline />
            </button>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="bg-slate-50 py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <h2 className="text-3xl font-bold text-secondary md:text-4xl">Built for busy clinics</h2>
          </motion.div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ icon: Icon, title, text }, i) => (
              <motion.div key={title} {...fadeUp} transition={{ duration: 0.5, delay: i * 0.08 }} className="rounded-2xl bg-white p-6 shadow-sm">
                <Icon className="mb-3 text-2xl text-primary" />
                <h3 className="font-bold text-secondary">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-r from-secondary to-primary py-16 md:py-20">
        <motion.div {...fadeUp} className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="text-3xl font-bold text-white md:text-4xl">Ready to refer smarter?</h2>
          <p className="mt-3 text-lg text-white/90">Join RefNex, the future of doctor referrals.</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <button onClick={() => join('patient')} className="rounded-xl bg-white px-8 py-3.5 font-semibold text-secondary shadow-lg transition hover:bg-slate-100">
              Join as General Practitioner
            </button>
            <button onClick={() => join('doctor')} className="rounded-xl border-2 border-white px-8 py-3.5 font-semibold text-white transition hover:bg-white/10">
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
