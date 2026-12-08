import { Link } from 'react-router-dom'
import { IoCheckmarkCircle, IoChevronForwardOutline, IoTimeOutline } from 'react-icons/io5'
import BrandLogo from '../../../components/BrandLogo'
import { PROVIDER_TYPES } from '../../../utils/providerTypes'

const DoctorPendingApproval = ({ doctor }) => {
  const type = doctor?.providerType || PROVIDER_TYPES.CONSULTANT_DOCTOR
  const isConsultant = type === PROVIDER_TYPES.CONSULTANT_DOCTOR
  const name = [doctor?.firstName, doctor?.lastName].filter(Boolean).join(' ')
  const expiresAt = doctor?.subscription?.expiresAt
  const steps = [
    {
      to: '/doctor/profile',
      title: 'Complete your profile',
      text: 'Add your details, save, then press Submit for Approval.',
      done: Boolean(doctor?.submittedForApprovalAt),
    },
    {
      to: '/doctor/subscription',
      title: 'Choose a plan',
      text: 'Needed to receive referrals. Without it, general practitioners can only view your profile.',
      done: Boolean(expiresAt && new Date(expiresAt) > new Date()),
    },
  ]

  return (
    <div className="mx-auto w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center gap-3 bg-gradient-to-r from-primary to-primary-dark px-4 py-3 text-white sm:px-5">
        <span className="shrink-0 rounded-xl bg-white p-1.5">
          <BrandLogo className="h-8 w-8 object-contain" />
        </span>
        <div className="min-w-0">
          <h1 className="text-base font-bold leading-tight sm:text-lg">{doctor?.submittedForApprovalAt ? 'Verification in progress' : 'Submit your profile'}</h1>
          <p className="truncate text-xs text-white/85">{name ? `${isConsultant ? 'Dr. ' : ''}${name}, your` : 'Your'} account {doctor?.submittedForApprovalAt ? 'is being reviewed' : 'is not submitted yet'}.</p>
        </div>
        <IoTimeOutline className="ml-auto h-6 w-6 shrink-0 text-white/80" aria-hidden="true" />
      </header>

      <div className="space-y-4 p-4 sm:p-5">
        <ol className="space-y-3">
          {steps.map((step, index) => (
            <li key={step.to}>
              <Link to={step.to} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-primary">
                {step.done ? (
                  <IoCheckmarkCircle className="h-7 w-7 shrink-0 text-primary" aria-label="Done" />
                ) : (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-700">{index + 1}</span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-slate-900">{step.title}</span>
                  <span className="block text-xs text-slate-500">{step.text}</span>
                </span>
                <IoChevronForwardOutline className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>

        <p className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
          Our team will verify your details and notify you. This usually takes 24-48 business hours.
        </p>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <Link to="/doctor/support" className="text-sm font-semibold text-slate-600 hover:text-primary">Need help?</Link>
          <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-secondary px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90">
            Check status
          </button>
        </div>
      </div>
    </div>
  )
}

export default DoctorPendingApproval
