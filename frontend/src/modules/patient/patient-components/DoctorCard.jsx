import { useNavigate } from 'react-router-dom'
import { IoBusinessOutline, IoLocationOutline, IoPersonOutline } from 'react-icons/io5'
import { canBookDoctor, canViewFullDoctorProfile } from '../patient-utils/doctorAccess'
import { isCentreSpecialization, isCentreType } from '../../../utils/providerTypes'
import { Avatar } from '../../../components/shell/AppShell'
import { Card } from '../../../components/ui'

/** The one consultant doctor card used by every dashboard section, so they always match. */
const DoctorCard = ({ doctor, className = '' }) => {
  const navigate = useNavigate()
  const doctorName = [doctor.firstName, doctor.lastName].filter(Boolean).join(' ')
  const clinicName = doctor.clinicDetails?.name
  const isCentre = isCentreType(doctor.providerType) || isCentreSpecialization(doctor.specialization)
  const displayTitle = isCentre
    ? (clinicName || (doctorName ? `Dr. ${doctorName}` : 'Diagnostic Centre'))
    : `Dr. ${doctorName}`
  const addr = doctor.clinicDetails?.address
  const place = addr
    ? [addr.line1, addr.line2, addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ')
    : ''
  const opdCharge = Number(doctor.fees?.inPerson?.final ?? doctor.consultationFee) || 0
  const canRefer = canBookDoctor(doctor)
  const canViewProfile = canViewFullDoctorProfile(doctor) && canRefer

  return (
    <Card className={`flex flex-col p-4 transition hover:shadow-md ${className}`}>
      <button
        type="button"
        onClick={() => canViewProfile && navigate(`/patient/doctors/${doctor._id}`)}
        disabled={!canViewProfile}
        className={`flex w-full items-center gap-3 text-left ${canViewProfile ? '' : 'cursor-default'}`}
      >
        <Avatar name={isCentre ? (clinicName || doctorName) : doctorName} src={doctor.profileImage} size="h-14 w-14" text="text-lg" />
        <span className="min-w-0">
          <span className="block break-words font-bold text-slate-900">{displayTitle}</span>
          {isCentre ? (
            doctorName && (
              <span className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-md bg-secondary/10 px-2 py-0.5 text-xs font-semibold text-secondary">
                <IoPersonOutline className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Dr. {doctorName}</span>
              </span>
            )
          ) : (
            clinicName && (
              <span className="mt-0.5 inline-flex max-w-full items-center gap-1 rounded-md bg-secondary/10 px-2 py-0.5 text-xs font-semibold text-secondary">
                <IoBusinessOutline className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{clinicName}</span>
              </span>
            )
          )}
          <span className="mt-0.5 block truncate text-sm font-medium text-primary-dark">{doctor.specialization}</span>
          {doctor.experienceYears ? <span className="block text-xs text-slate-500">{doctor.experienceYears} yrs experience</span> : null}
        </span>
      </button>
      {canRefer && place && <p className="mt-3 flex items-start gap-1 text-xs text-slate-500"><IoLocationOutline className="mt-0.5 shrink-0" /> <span className="line-clamp-2">{place}</span></p>}
      {canRefer && opdCharge > 0 && (
        <p className="mt-2 inline-flex w-fit items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
          OPD Charges: ₹{opdCharge}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
        <button
          type="button"
          onClick={() => navigate(`/patient/refer/${doctor._id}`)}
          disabled={!canRefer}
          className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {canRefer ? 'Refer now' : 'Not accepting referrals'}
        </button>
        <button
          type="button"
          onClick={() => navigate(`/patient/doctors/${doctor._id}`)}
          disabled={!canViewProfile}
          className="inline-flex items-center justify-center rounded-lg border border-secondary/30 bg-white px-4 py-1.5 text-xs font-semibold text-secondary transition hover:border-secondary hover:bg-secondary/5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          View Profile
        </button>
      </div>
    </Card>
  )
}

export default DoctorCard
