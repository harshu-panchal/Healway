import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { IoArrowBackOutline, IoBusinessOutline, IoCallOutline, IoCloseOutline, IoHeart, IoHeartOutline, IoImagesOutline, IoLanguageOutline, IoLocationOutline, IoMedicalOutline, IoPersonOutline, IoSchoolOutline, IoShieldCheckmarkOutline, IoTimeOutline } from 'react-icons/io5'
import { getDoctorById, getFollowStatus, toggleFollowDoctor } from '../patient-services/patientService'
import { getProviderTypeLabel, isCentreSpecialization, isCentreType } from '../../../utils/providerTypes'
import { Avatar } from '../../../components/shell/AppShell'
import { Card } from '../../../components/ui'
import { canBookDoctor, canViewFullDoctorProfile } from '../patient-utils/doctorAccess'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'
import { buildSchedule } from '../../../utils/opdSchedule'
import { getFileUrl } from '../../../utils/apiClient'

const buildAddress = (clinic) => {
  const a = clinic?.address || {}
  return [clinic?.name, a.line1, a.line2, a.city, a.state, a.postalCode].filter(Boolean).join(', ')
}

const ScheduleRow = ({ label, value }) => (
  <div className="flex items-start justify-between gap-4 text-sm">
    <span className="text-slate-500">{label}</span>
    <span className="text-right font-bold text-slate-900">{value}</span>
  </div>
)

const PatientProviderDetails = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [provider, setProvider] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isFollowing, setIsFollowing] = useState(false)
  const [followBusy, setFollowBusy] = useState(false)
  const [previewImage, setPreviewImage] = useState(null)

  useEffect(() => {
    let active = true
    getDoctorById(id)
      .then((data) => active && setProvider(data?.doctor || null))
      .catch((error) => toast.error(error.message || 'Could not load profile'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [id, toast])

  useEffect(() => {
    let active = true
    getFollowStatus(id)
      .then((data) => active && setIsFollowing(data.isFollowing))
      .catch((error) => console.warn('Could not load follow status:', error))
    return () => { active = false }
  }, [id])

  const handleFollow = async () => {
    setFollowBusy(true)
    try {
      const data = await toggleFollowDoctor(id)
      setIsFollowing(data.isFollowing)
      setProvider((prev) => ({ ...prev, followerCount: data.followerCount }))
    } catch (error) {
      toast.error(error.message || 'Could not update follow')
    } finally {
      setFollowBusy(false)
    }
  }

  if (loading) return <PageLoader />
  if (!provider || !canViewFullDoctorProfile(provider)) {
    return (
      <Card className="mx-auto max-w-lg p-10 text-center text-slate-500">
        {provider ? 'Full profile is not available for this provider.' : 'Profile not found.'}
        <button onClick={() => navigate(-1)} className="mt-4 block w-full font-semibold text-primary">Go back</button>
      </Card>
    )
  }

  const isConsultant = provider.providerType === 'consultant_doctor'
  const isCentre = isCentreType(provider.providerType) || isCentreSpecialization(provider.specialization)
  const fullName = [provider.firstName, provider.lastName].filter(Boolean).join(' ')
  const clinicName = provider.clinicDetails?.name
  const name = isCentre
    ? (clinicName || (fullName ? `Dr. ${fullName}` : getProviderTypeLabel(provider.providerType)))
    : (isConsultant ? `Dr. ${fullName}` : fullName)
  const subtitle = provider.specialization || getProviderTypeLabel(provider.providerType)
  const address = buildAddress(provider.clinicDetails)
  const clinicImages = Array.isArray(provider.clinicDetails?.images)
    ? provider.clinicDetails.images.map((img) => getFileUrl(img?.url || img)).filter(Boolean)
    : []
  const fees = provider.fees || {}
  const schedule = isConsultant ? buildSchedule(provider.availabilitySlots) : []
  const appointmentNumber = provider.clinicDetails?.phone || provider.appointmentNumber || provider.phone || ''
  const opdFee = fees.inPerson?.final ?? provider.consultationFee
  const followUpFee = fees.followUp ?? fees.followup ?? provider.followUpFee
  const feeRows = isConsultant
    ? [['OPD consultation', opdFee], ['Follow-up consultation', followUpFee]]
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
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
                <div className="relative -mt-12 w-fit shrink-0 rounded-full bg-white p-1">
                  <Avatar name={isCentre ? (clinicName || fullName) : fullName} src={provider.profileImage} size="h-24 w-24 sm:h-28 sm:w-28" text="text-3xl" />
                </div>
                <div className="min-w-0 sm:pt-3">
                  <h1 className="break-words text-2xl font-bold tracking-tight text-secondary">{name}</h1>
                  <p className="text-sm font-medium text-slate-600">{subtitle}</p>
                  {isCentre && fullName && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-secondary">
                      <IoPersonOutline className="h-4 w-4 shrink-0 text-primary" />
                      <span>Doctor: Dr. {fullName}</span>
                    </p>
                  )}
                  {!isCentre && clinicName && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-secondary">
                      <IoBusinessOutline className="h-4 w-4 shrink-0 text-primary" />
                      <span>{clinicName}</span>
                    </p>
                  )}
                  {provider.qualification && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                      <IoSchoolOutline className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>{provider.qualification}</span>
                    </p>
                  )}
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-primary-dark">
                    <IoShieldCheckmarkOutline /> Verified provider{Number(provider.experienceYears) > 0 ? ` · ${provider.experienceYears} years experience` : ''}
                  </p>
                </div>
              </div>

              {(appointmentNumber || isConsultant) && (
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {appointmentNumber && (
                    <a
                      href={`tel:${appointmentNumber}`}
                      className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm transition hover:bg-emerald-100/70"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                        <IoCallOutline className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                          Appointment Number
                        </span>
                        <span className="block truncate font-bold text-slate-900">{appointmentNumber}</span>
                      </span>
                    </a>
                  )}
                  {isConsultant && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
                      <div>
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Follow-up Consultation Charges
                        </span>
                        <span className="block font-bold text-slate-900">
                          {Number(followUpFee) > 0 ? `₹${followUpFee}` : 'Not specified'}
                        </span>
                      </div>
                      {Number(opdFee) > 0 && (
                        <div className="text-right">
                          <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            OPD Charges
                          </span>
                          <span className="block font-bold text-slate-900">₹{opdFee}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-5 flex items-stretch gap-2 sm:gap-3">
                {(provider.hasActiveSubscription || (provider.subscription?.expiresAt && new Date(provider.subscription.expiresAt) > new Date())) && (
                  <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-center sm:px-5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Followers</p>
                    <p className="text-lg font-extrabold text-slate-900">{provider.followerCount || 0}</p>
                  </div>
                )}
                {isConsultant && (
                  <div className="min-w-0 rounded-2xl border border-pink-100 bg-pink-50 px-3 py-2 text-center sm:px-5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-pink-400">Profile Views</p>
                    <p className="text-lg font-extrabold text-pink-600">{provider.viewCount || 0}</p>
                  </div>
                )}
                {(provider.hasActiveSubscription || (provider.subscription?.expiresAt && new Date(provider.subscription.expiresAt) > new Date())) && (
                  <button
                    type="button"
                    onClick={handleFollow}
                    disabled={followBusy}
                    aria-pressed={isFollowing}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold shadow-md transition disabled:opacity-60 sm:flex-none sm:px-8 ${isFollowing ? 'border border-secondary bg-white text-secondary' : 'bg-secondary text-white hover:bg-secondary-dark'}`}
                  >
                    {isFollowing ? <IoHeart className="h-5 w-5 text-pink-500" /> : <IoHeartOutline className="h-5 w-5" />}
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                )}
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

          {Array.isArray(provider.languages) && provider.languages.length > 0 && (
            <Card className="p-5 sm:p-6">
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-secondary"><IoLanguageOutline className="text-primary" /> Languages Spoken</h2>
              <div className="flex flex-wrap gap-2">
                {provider.languages.map((lang) => (
                  <span key={lang} className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary-dark">
                    {lang}
                  </span>
                ))}
              </div>
            </Card>
          )}

          {Array.isArray(provider.education) && provider.education.some((e) => e?.institution || e?.degree || e?.year) && (
            <Card className="p-5 sm:p-6">
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-secondary"><IoSchoolOutline className="text-primary" /> Qualification &amp; Education</h2>
              <ul className="space-y-2">
                {provider.education
                  .filter((e) => e?.institution || e?.degree || e?.year)
                  .map((edu, idx) => (
                    <li key={idx} className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm">
                      <p className="font-semibold text-slate-900">{[edu.degree, edu.institution].filter(Boolean).join(' · ')}</p>
                      {edu.year && <p className="text-xs text-slate-500">Year: {edu.year}</p>}
                    </li>
                  ))}
              </ul>
            </Card>
          )}

          {isConsultant && (
            <Card className="p-5 sm:p-6">
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-secondary"><IoTimeOutline className="text-primary" /> OPD Schedule</h2>
              {schedule.length === 0 ? (
                <p className="text-sm text-slate-500">The doctor has not added clinic timings yet.</p>
              ) : (
                <>
                  <div className="divide-y divide-slate-100">
                    {schedule.map((row) => (
                      <div key={row.from} className="space-y-2 py-3">
                        <ScheduleRow label={row.from === row.to ? row.from : `${row.from} – ${row.to}`} value={row.morning || row.evening || 'Closed'} />
                        {row.morning && row.evening && <ScheduleRow label="Evening OPD" value={row.evening} />}
                      </div>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">Availability subject to confirmation.</p>
                </>
              )}
            </Card>
          )}

          {(address || clinicImages.length > 0) && (
            <Card className="p-5 sm:p-6">
              {address && (
                <>
                  <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-secondary"><IoLocationOutline className="text-primary" /> Location</h2>
                  <p className="text-sm leading-relaxed text-slate-600">{address}</p>
                </>
              )}
              {clinicImages.length > 0 && (
                <div className={address ? 'mt-4 border-t border-slate-100 pt-4' : ''}>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-secondary">
                    <IoImagesOutline className="text-primary" /> Clinic / Hospital Images
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {clinicImages.map((src, idx) => (
                      <button
                        key={`${src}-${idx}`}
                        type="button"
                        onClick={() => setPreviewImage(src)}
                        className="group aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 focus:outline-none focus:ring-2 focus:ring-primary"
                      >
                        <img
                          src={src}
                          alt={`${name} clinic ${idx + 1}`}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
              disabled={!canBookDoctor(provider)}
              className="h-12 w-full rounded-xl bg-primary text-base font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              Refer now
            </button>
            {!canBookDoctor(provider) && provider.referBlockReason && <p className="mt-2 text-xs text-amber-700">{provider.referBlockReason}</p>}
          </Card>
        </aside>
      </div>
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={() => setPreviewImage(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImage(null)}
            aria-label="Close image preview"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <IoCloseOutline className="h-6 w-6" />
          </button>
          <img
            src={previewImage}
            alt="Clinic preview"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  )
}

export default PatientProviderDetails
