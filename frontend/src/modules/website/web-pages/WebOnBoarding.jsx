import { useLocation, useNavigate } from 'react-router-dom'
import { IoArrowBackOutline, IoCheckmarkCircle } from 'react-icons/io5'
import DoctorLogin from '../../doctor/doctor-pages/DoctorLogin'
import onboardingImage from '../../../assets/images/img4.png'
import { useBranding } from '../../../contexts/BrandingContext'
import BrandLogo from '../../../components/BrandLogo'

const highlights = [
  'Refer patients to verified consultants and diagnostic centres',
  'Track every referral from sent to completed',
  'Get instant updates when your patient is seen',
]

const WebOnBoarding = ({ mode, role }) => {
  const { appName, tagline } = useBranding()
  const location = useLocation()
  const navigate = useNavigate()
  const initialMode = mode || location.state?.initialMode || 'signup'
  const initialRole = role || location.state?.initialRole || 'patient'

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      {/* Brand panel (desktop) */}
      <aside className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-secondary-dark via-secondary to-secondary-light text-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:justify-between md:p-10 lg:p-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-16 h-80 w-80 rounded-full bg-white/10 blur-3xl" />

        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-white p-1.5 shadow-lg">
              <BrandLogo className="h-10 w-10 object-contain" />
            </span>
            <span className="text-xl font-bold tracking-tight">{appName}</span>
          </div>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 rounded-lg border border-white/20 px-3.5 py-2 text-sm font-medium text-white/90 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
            aria-label="Back to home"
          >
            <IoArrowBackOutline className="h-4 w-4" />
            Home
          </button>
        </div>

        <div className="relative my-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-primary-lighter">{tagline}</p>
          <h1 className="max-w-md text-3xl font-bold leading-tight lg:text-4xl">
            Refer the right patient to the right specialist, faster.
          </h1>
          <ul className="mt-7 space-y-3.5">
            {highlights.map((h) => (
              <li key={h} className="flex items-start gap-3 text-white/85">
                <IoCheckmarkCircle className="mt-0.5 h-5 w-5 shrink-0 text-primary-light" />
                <span className="text-[15px] leading-snug">{h}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex justify-center rounded-2xl bg-white/95 p-4 shadow-2xl ring-1 ring-white/20">
          <img src={onboardingImage} alt="Doctors collaborating on referrals" className="h-auto max-h-56 w-full object-contain lg:max-h-64" />
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-screen w-full flex-1 flex-col bg-gradient-to-b from-white to-slate-50 md:min-h-0 md:w-1/2 md:overflow-y-auto">
        {/* Compact brand bar (mobile) */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3 md:hidden">
          <div className="flex items-center gap-2.5">
            <BrandLogo className="h-9 w-9 object-contain" />
            <span className="text-lg font-bold text-secondary">{appName}</span>
          </div>
          <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-sm font-semibold text-slate-600" aria-label="Back to home">
            <IoArrowBackOutline className="h-4 w-4" /> Home
          </button>
        </div>

        <div className="flex flex-1 items-start justify-center px-5 py-8 sm:px-8 md:items-center md:py-12 lg:px-14">
          <div className="w-full max-w-lg">
            <DoctorLogin embedded initialMode={initialMode} initialRole={initialRole} />
          </div>
        </div>
      </main>
    </div>
  )
}

export default WebOnBoarding
