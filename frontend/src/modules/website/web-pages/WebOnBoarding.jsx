import { useBranding } from '../../../contexts/BrandingContext'
import BrandLogo from '../../../components/BrandLogo'
import { useLocation, useNavigate } from 'react-router-dom'
import { IoArrowBackOutline } from 'react-icons/io5'
import DoctorLogin from '../../doctor/doctor-pages/DoctorLogin'
import onboardingImage from '../../../assets/images/img4.png'

const WebOnBoarding = () => {
  const { appName, tagline } = useBranding()
  const location = useLocation()
  const navigate = useNavigate()
  const initialMode = location.state?.initialMode || 'signup'
  const initialRole = location.state?.initialRole || 'patient'

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex flex-1 flex-col md:flex-row">
        <div className="relative order-1 flex w-full flex-col items-center justify-center bg-gradient-to-br from-secondary via-secondary to-secondary-light p-8 md:sticky md:top-0 md:h-screen md:w-1/2 md:overflow-hidden">
          <button
            onClick={() => navigate('/')}
            className="absolute left-6 top-6 z-10 flex items-center gap-2 rounded-lg bg-white/15 px-4 py-2 text-white transition-all duration-200 hover:scale-105 hover:bg-white/25 focus:outline-none focus:ring-2 focus:ring-white/40 md:left-8 md:top-8"
            aria-label="Back to home"
          >
            <IoArrowBackOutline className="h-5 w-5" />
            <span className="hidden text-sm font-semibold sm:inline">Back to Home</span>
          </button>

          <div className="mb-6 flex flex-col items-center gap-3 md:mb-10">
            <div className="rounded-2xl bg-white p-2 shadow-lg">
              <BrandLogo className="h-14 w-14 object-contain md:h-16 md:w-16" />
            </div>
            <p className="text-center text-sm font-semibold tracking-wide text-primary-lighter md:text-base">{tagline}</p>
          </div>
          <div className="rounded-3xl bg-white p-4 shadow-2xl md:p-6">
            <img
              src={onboardingImage}
              alt="Doctor referrals"
              className="h-auto w-full max-w-xs object-contain md:max-w-md"
            />
          </div>
        </div>

        <div className="order-2 flex w-full items-start justify-center overflow-y-auto bg-gradient-to-br from-primary to-primary-dark px-6 py-8 sm:px-8 lg:px-12 md:h-screen md:w-1/2">
          <div className="w-full">
            <div className="mb-8 text-center">
              <h1 className="mb-2 text-3xl font-bold text-white sm:text-4xl">Join {appName}</h1>
              <p className="text-sm text-white/80 sm:text-base">{tagline}</p>
            </div>

            <DoctorLogin embedded initialMode={initialMode} initialRole={initialRole} />
          </div>
        </div>
      </div>
    </div>
  )
}

export default WebOnBoarding
