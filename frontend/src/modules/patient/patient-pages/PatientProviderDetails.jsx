import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { IoArrowBackOutline, IoLocationOutline, IoMedicalOutline, IoShieldCheckmarkOutline, IoTimeOutline } from 'react-icons/io5'
import { getDoctorById } from '../patient-services/patientService'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import { Avatar } from '../../../components/shell/AppShell'
import { Card } from '../../../components/ui'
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

  useEffect(() => {
    let active = true
    getDoctorById(id)
      .then((data) => active && setProvider(data?.doctor || null))
      .catch((error) => toast.error(error.message || 'Could not load profile'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [id, toast])

  if (loading) return <PageLoader />
  if (!provider) {
    return (
      <Card className="mx-auto max-w-lg p-10 text-center text-slate-500">
        Profile not found.
        <button onClick={() => navigate(-1)} className="mt-4 block w-full font-semibold text-primary">Go back</button>
      </Card>
    )
  }

  const isConsultant = provider.providerType === 'consultant_doctor'
  const fullName = [provider.firstName, provider.lastName].filter(Boolean).join(' ')
  const name = isConsultant ? `Dr. ${fullName}` : fullName
  const subtitle = isConsultant ? provider.specialization : getProviderTypeLabel(provider.providerType)
  const address = buildAddress(provider.clinicDetails)
  const fees = provider.fees || {}
  const feeRows = isConsultant
    ? [['OPD consultation', fees.inPerson ?? provider.consultationFee], ['Follow-up', fees.followUp ?? fees.followup]]
        .filter(([, v]) => v !== undefined && v !== null && v !== '' && Number(v) > 0)
    : []

  return (
    <div>
      <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-primary">
        <IoArrowBackOutline /> Back
      </button>

      <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <div className="h-24 bg-gradient-to-r from-secondary-dark via-secondary to-primary sm:h-28" />
            <div className="px-5 pb-6 sm:px-7">
              <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end">
                <Avatar name={fullName} src={provider.profileImage} size="h-24 w-24 sm:h-28 sm:w-28" text="text-3xl" />
                <div className="min-w-0 pb-1">
                  <h1 className="truncate text-2xl font-bold tracking-tight text-secondary">{name}</h1>
                  <p className="text-sm font-medium text-slate-600">{subtitle}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-primary-dark"><IoShieldCheckmarkOutline /> Verified provider{provider.experienceYears ? ` · ${provider.experienceYears} years experience` : ''}</p>
                </div>
              </div>
            </div>
          </Card>

          {provider.bio && (
            <Card className="p-5 sm:p-6">
              <h2 className="mb-2 text-base font-bold text-secondary">About</h2>
              <p className="text-sm leading-relaxed text-slate-600">{provider.bio}</p>
            </Card>
          )}

          {Array.isArray(provider.services) && provider.services.length > 0 && (
            <Card className="p-5 sm:p-6">
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-secondary"><IoMedicalOutline className="text-primary" /> Services</h2>
              <div className="flex flex-wrap gap-2">
                {provider.services.map((s) => <span key={s} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">{s}</span>)}
              </div>
            </Card>
          )}

          {address && (
            <Card className="p-5 sm:p-6">
              <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-secondary"><IoLocationOutline className="text-primary" /> Location</h2>
              <p className="text-sm leading-relaxed text-slate-600">{address}</p>
            </Card>
          )}
        </div>

        <aside>
          <Card className="p-5 lg:sticky lg:top-24">
            <h2 className="font-bold text-secondary">Refer your patient</h2>
            <p className="mb-4 mt-1 text-sm text-slate-500">Send a referral request directly to {name}.</p>

            {feeRows.length > 0 && (
              <div className="mb-4 rounded-xl bg-slate-50 p-3.5">
                {feeRows.map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between py-1 text-sm">
                    <span className="text-slate-600">{label}</span>
                    <span className="font-bold text-slate-900">₹{value}</span>
                  </div>
                ))}
                <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-400"><IoTimeOutline /> Paid directly at the clinic</p>
              </div>
            )}

            <button
              onClick={() => navigate(`/patient/refer/${provider._id}`)}
              disabled={!provider.canRefer}
              className="h-12 w-full rounded-xl bg-primary text-base font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              Refer now
            </button>
            {!provider.canRefer && provider.referBlockReason && <p className="mt-2 text-xs text-amber-700">{provider.referBlockReason}</p>}
          </Card>
        </aside>
      </div>
    </div>
  )
}

export default PatientProviderDetails
