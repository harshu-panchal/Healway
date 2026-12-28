import { useEffect, useState } from 'react'
import { IoCallOutline, IoCloseOutline } from 'react-icons/io5'
import { getDoctorById } from '../patient-services/patientService'
import { getFileUrl } from '../../../utils/apiClient'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import { buildSchedule } from '../../../utils/opdSchedule'
import { REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { getProviderTypeLabel } from '../../../utils/providerTypes'

const Line = ({ label, value }) => (
  value ? (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold text-slate-800">{value}</dd>
    </div>
  ) : null
)

const Section = ({ title, children }) => (
  <section className="rounded-xl border border-slate-200 p-3">
    <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">{title}</h3>
    {children}
  </section>
)

// Full patient and provider details of one referral
const ReferralDetailsModal = ({ referral, onClose, role = 'patient' }) => {
  const basic = referral.providerId || {}
  const [details, setDetails] = useState(null)

  useEffect(() => {
    let active = true
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // A provider that is no longer listed cannot be fetched; the referral's own copy is shown then
    if (role === 'patient' && basic._id) getDoctorById(basic._id).then((data) => active && setDetails(data?.doctor || null)).catch(() => {})
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      active = false
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [basic._id, onClose, role])

  const provider = { ...basic, ...details }
  const isConsultant = (referral.providerType || provider.providerType) === 'consultant_doctor'
  const name = [provider.firstName, provider.lastName].filter(Boolean).join(' ') || 'Provider'
  const clinic = provider.clinicDetails
  const address = clinic?.address || {}
  const fee = Number(provider.fees?.inPerson?.final ?? provider.consultationFee) || 0
  const schedule = isConsultant ? buildSchedule(provider.availabilitySlots) : []
  const patient = referral.patient || {}
  const gp = referral.referrer || {}
  const gpName = [gp.firstName, gp.lastName].filter(Boolean).join(' ') || 'Referring doctor'
  const voiceUrl = getFileUrl(referral.voiceNoteUrl)

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/60 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Referral details" onClick={(e) => e.stopPropagation()} className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-secondary">Referral details</h2>
            <ReferralStatusBadge status={referral.status} />
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><IoCloseOutline className="h-5 w-5" /></button>
        </div>

        <div className="space-y-3 overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+var(--app-safe-bottom))] text-sm">
          <Section title="Patient">
            <dl className="space-y-1.5">
              <Line label="Name" value={patient.name} />
              <Line label="Age" value={patient.age != null ? `${patient.age} years` : ''} />
              <Line label="Gender" value={patient.gender} />
              <Line label="Mobile" value={patient.mobile} />
              <Line label="Referred for" value={referral.forSelf ? 'Myself' : ''} />
            </dl>
            {patient.mobile && (
              <div className="mt-3">
                <a
                  href={`tel:${patient.mobile}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2 text-xs font-semibold text-primary-dark shadow-sm transition hover:bg-primary hover:text-white"
                >
                  <IoCallOutline className="h-4 w-4 shrink-0" />
                  Call to Patient
                </a>
              </div>
            )}
            {referral.clinicalNote && <p className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-2 text-slate-600">{referral.clinicalNote}</p>}
            <div className="mt-2.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Voice note</p>
              {voiceUrl ? (
                <audio controls preload="metadata" src={voiceUrl} className="h-9 w-full" />
              ) : (
                <p className="text-xs text-slate-400">No voice note attached</p>
              )}
            </div>
            {Array.isArray(referral.photos) && referral.photos.length > 0 && (
              <div className="mt-2.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Photos ({referral.photos.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {referral.photos.map((photoUrl, idx) => {
                    const resolved = getFileUrl(photoUrl)
                    return (
                      <a
                        key={`${photoUrl}-${idx}`}
                        href={resolved}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block h-20 w-20 overflow-hidden rounded-lg border border-slate-200 bg-white transition hover:border-primary"
                      >
                        <img
                          src={resolved}
                          alt={`Referral photo ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </a>
                    )
                  })}
                </div>
              </div>
            )}
          </Section>

          {role === 'doctor' ? (
            <Section title="Referring Doctor">
              <p className="font-bold text-slate-900">{(gp.registeringAs || 'doctor') === 'doctor' ? `Dr. ${gpName}` : gpName}</p>
              <dl className="mt-1.5 space-y-1.5">
                <Line label="Degree" value={gp.degree} />
                <Line label="Profession" value={gp.profession} />
                <Line label="Phone" value={gp.phone} />
              </dl>
              {gp.phone && (
                <div className="mt-3">
                  <a
                    href={`tel:${gp.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-secondary/30 bg-secondary/10 px-3.5 py-2 text-xs font-semibold text-secondary shadow-sm transition hover:bg-secondary hover:text-white"
                  >
                    <IoCallOutline className="h-4 w-4 shrink-0" />
                    Call to Referring Doctor
                  </a>
                </div>
              )}
            </Section>
          ) : (
            <Section title={isConsultant ? 'Doctor' : 'Centre'}>
              <p className="font-bold text-slate-900">{isConsultant ? `Dr. ${name}` : name}</p>
              <p className="mb-2 text-slate-500">{isConsultant ? provider.specialization : getProviderTypeLabel(referral.providerType)}</p>
              <dl className="space-y-1.5">
                <Line label="Qualification" value={provider.qualification} />
                <Line label="Experience" value={provider.experienceYears > 0 ? `${provider.experienceYears} years` : ''} />
                <Line label="Clinic" value={clinic?.name} />
                <Line label="Address" value={[address.line1, address.line2, address.city, address.state, address.postalCode].filter(Boolean).join(', ')} />
                <Line label="Phone" value={provider.phone} />
                <Line label="OPD fee" value={isConsultant && fee > 0 ? `₹${fee}` : ''} />
                {schedule.map((row) => (
                  <Line key={row.from} label={row.from === row.to ? row.from.slice(0, 3) : `${row.from.slice(0, 3)} – ${row.to.slice(0, 3)}`} value={[row.morning, row.evening].filter(Boolean).join(', ') || 'Closed'} />
                ))}
              </dl>
            </Section>
          )}

          <Section title="Timeline">
            <ul className="space-y-1">
              <li className="text-slate-600">Sent {formatReferralDate(referral.createdAt)}</li>
              {(referral.statusHistory || []).filter((h) => h.status !== 'pending').map((h, i) => (
                <li key={i} className="text-slate-600">{REFERRAL_STATUS_META[h.status]?.label || h.status} {formatReferralDate(h.at)}</li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  )
}

export default ReferralDetailsModal
