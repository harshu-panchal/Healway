import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { IoArrowBackOutline, IoLocationOutline, IoTimeOutline, IoMedicalOutline, IoShieldCheckmarkOutline } from 'react-icons/io5'
import { getDoctorById } from '../patient-services/patientService'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import ReferralForm from '../patient-components/ReferralForm'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const buildAddress = (clinic) => {
  const a = clinic?.address || {}
  return [clinic?.name, a.line1, a.line2, a.city, a.state, a.postalCode].filter(Boolean).join(', ')
}

const PatientProviderDetails = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [provider, setProvider] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const data = await getDoctorById(id)
        if (active) setProvider(data?.doctor || null)
      } catch (error) {
        toast.error(error.message || 'Could not load profile')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [id, toast])

  if (loading) return <PageLoader />
  if (!provider) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center text-slate-500">
        Profile not found.
        <button onClick={() => navigate(-1)} className="mt-4 block w-full font-semibold text-primary">Go back</button>
      </div>
    )
  }

  const isConsultant = provider.providerType === 'consultant_doctor'
  const name = isConsultant ? `Dr. ${[provider.firstName, provider.lastName].filter(Boolean).join(' ')}` : [provider.firstName, provider.lastName].filter(Boolean).join(' ')
  const subtitle = isConsultant ? provider.specialization : getProviderTypeLabel(provider.providerType)
  const address = buildAddress(provider.clinicDetails)
  const fees = provider.fees || {}
  const feeRows = isConsultant
    ? [
        ['OPD Consultation', fees.inPerson ?? provider.consultationFee],
        ['Follow-up', fees.followUp ?? fees.followup],
      ].filter(([, v]) => v !== undefined && v !== null && v !== '' && Number(v) > 0)
    : []

  return (
    <div className="mx-auto max-w-2xl pb-8">
      <button onClick={() => navigate(-1)} className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-primary">
        <IoArrowBackOutline /> Back
      </button>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-4 bg-primary/5 p-5">
          {provider.profileImage ? (
            <img src={provider.profileImage} alt={name} className="h-24 w-24 rounded-2xl object-cover" />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-primary/10 text-3xl font-bold text-primary">
              {(provider.firstName || '?').charAt(0)}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-secondary">{name}</h1>
            <p className="text-sm font-medium text-slate-600">{subtitle}</p>
            {provider.experienceYears ? <p className="text-sm text-slate-500">{provider.experienceYears} years experience</p> : null}
            <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-primary">
              <IoShieldCheckmarkOutline /> Verified
            </p>
          </div>
        </div>

        <div className="space-y-5 p-5">
          {address && (
            <div className="flex gap-3 text-sm text-slate-700">
              <IoLocationOutline className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <span>{address}</span>
            </div>
          )}

          {provider.bio ? (
            <div>
              <h2 className="mb-1 text-sm font-bold text-secondary">About</h2>
              <p className="text-sm leading-relaxed text-slate-600">{provider.bio}</p>
            </div>
          ) : null}

          {Array.isArray(provider.services) && provider.services.length > 0 && (
            <div>
              <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-secondary"><IoMedicalOutline /> Services</h2>
              <div className="flex flex-wrap gap-2">
                {provider.services.map((s) => (
                  <span key={s} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">{s}</span>
                ))}
              </div>
            </div>
          )}

          {feeRows.length > 0 && (
            <div className="rounded-2xl bg-slate-50 p-4">
              {feeRows.map(([label, value]) => (
                <div key={label} className="flex items-center justify-between py-1.5 text-sm">
                  <span className="text-slate-600">{label}</span>
                  <span className="font-bold text-slate-900">₹{value}</span>
                </div>
              ))}
              <p className="mt-1 flex items-center gap-1 text-xs text-slate-400"><IoTimeOutline /> Fees are paid directly at the clinic.</p>
            </div>
          )}

          <div className="rounded-2xl bg-secondary/5 p-4">
            <h2 className="mb-1 font-bold text-secondary">Refer Your Patient</h2>
            <p className="mb-3 text-sm text-slate-600">Send a referral request directly to {name}.</p>
            <button
              onClick={() => setShowForm(true)}
              disabled={!provider.canRefer}
              className="h-12 w-full rounded-xl bg-primary text-base font-semibold text-white shadow-md transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              + Refer Now
            </button>
            {!provider.canRefer && provider.referBlockReason && (
              <p className="mt-2 text-xs text-red-600">{provider.referBlockReason}</p>
            )}
          </div>
        </div>
      </div>

      {showForm && (
        <ReferralForm
          provider={provider}
          providerName={name}
          onClose={() => setShowForm(false)}
          onSuccess={() => { setShowForm(false); navigate('/patient/referrals') }}
        />
      )}
    </div>
  )
}

export default PatientProviderDetails
