import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { IoArrowBackOutline, IoCheckmarkOutline, IoChevronDownOutline, IoLocationOutline, IoShieldCheckmarkOutline } from 'react-icons/io5'
import { createReferral, getDoctorById, getReferralById, updateReferral, uploadReferralPhotos, uploadVoiceNote } from '../patient-services/patientService'
import { getFileUrl } from '../../../utils/apiClient'
import { getProviderTypeLabel, isCentreProvider } from '../../../utils/providerTypes'
import VoiceRecorder from '../patient-components/VoiceRecorder'
import ReferralPhotoPicker from '../patient-components/ReferralPhotoPicker'
import { Avatar } from '../../../components/shell/AppShell'
import { Card, Field, fieldClass } from '../../../components/ui'
import { canBookDoctor } from '../patient-utils/doctorAccess'
import { blobToDataUrl, clearDraft, dataUrlToBlob, readDraft, writeDraft } from '../patient-utils/referDraft'
import { buildSchedule } from '../../../utils/opdSchedule'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'
import { useKeyboardOpen } from '../../../hooks/useKeyboardOpen'

const cleanName = (v) => v.replace(/[^a-zA-Z\s.]/g, '').slice(0, 100)

const GENDER_OPTIONS = [
  { value: '', label: 'Select gender' },
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
]

const GenderSelect = ({ value, onChange }) => {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const selected = GENDER_OPTIONS.find((o) => o.value === value) || GENDER_OPTIONS[0]

  useEffect(() => {
    if (!open) return undefined
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${fieldClass} flex items-center justify-between text-left ${value ? 'text-slate-900' : 'text-slate-500'}`}
      >
        <span className="truncate">{selected.label}</span>
        <IoChevronDownOutline className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          {GENDER_OPTIONS.map((opt) => {
            const isSelected = opt.value === value
            return (
              <li key={opt.label}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value)
                    setOpen(false)
                  }}
                  className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-sm transition ${isSelected ? 'bg-primary/10 font-semibold text-primary-dark' : 'text-slate-700 hover:bg-slate-50'}`}
                >
                  <span>{opt.label}</span>
                  {isSelected && opt.value && <IoCheckmarkOutline className="h-4 w-4 shrink-0 text-primary" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

const PatientReferPage = () => {
  const { id, referralId } = useParams()
  const isEdit = Boolean(referralId)
  const navigate = useNavigate()
  const toast = useToast()
  const [provider, setProvider] = useState(null)
  const [loading, setLoading] = useState(true)
  const draftId = referralId || id
  const [draft] = useState(() => readDraft(draftId))
  const [forSelf, setForSelf] = useState(draft?.forSelf || false)
  const [form, setForm] = useState(draft?.form || { name: '', age: '', gender: '', mobile: '', clinicalNote: '' })
  const [voiceBlob, setVoiceBlob] = useState(() => (draft?.voice ? dataUrlToBlob(draft.voice) : null))
  const [restoredVoice] = useState(voiceBlob)
  const voiceData = useRef(draft?.voice || '')
  const voiceRecorderRef = useRef(null)
  const dirty = useRef(Boolean(draft))
  const [submitting, setSubmitting] = useState(false)
  const [existingVoice, setExistingVoice] = useState('')
  const [removedVoice, setRemovedVoice] = useState(draft?.removedVoice || false)
  const [existingPhotos, setExistingPhotos] = useState([])
  const [newPhotos, setNewPhotos] = useState([])
  const keyboardOpen = useKeyboardOpen()

  useEffect(() => () => {
    newPhotos.forEach((item) => item.previewUrl && URL.revokeObjectURL(item.previewUrl))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Save what has been typed, so a refresh does not lose it
  useEffect(() => {
    if (dirty.current) writeDraft(draftId, { forSelf, form, removedVoice, voice: voiceData.current })
  }, [draftId, forSelf, form, removedVoice, voiceBlob])

  const changeVoice = async (blob) => {
    dirty.current = true
    setVoiceBlob(blob)
    voiceData.current = blob ? await blobToDataUrl(blob) : ''
  }

  useEffect(() => {
    let active = true
    const load = async () => {
      let providerId = id
      if (referralId) {
        const referral = await getReferralById(referralId)
        if (!active) return
        if (!['pending', 'accepted'].includes(referral.status)) {
          toast.error('Only pending or accepted referrals can be modified.')
          navigate('/patient/referrals', { replace: true })
          return
        }
        const patient = referral.patient || {}
        const saved = readDraft(referralId)
        setForSelf(saved ? saved.forSelf : Boolean(referral.forSelf))
        setForm(saved?.form || {
          name: referral.forSelf ? '' : patient.name || '',
          age: patient.age != null ? String(patient.age) : '',
          gender: patient.gender || '',
          mobile: referral.forSelf ? '' : patient.mobile || '',
          clinicalNote: referral.clinicalNote || '',
        })
        setExistingVoice(referral.voiceNoteUrl || '')
        setExistingPhotos(Array.isArray(referral.photos) ? referral.photos : [])
        providerId = referral.providerId?._id
      }
      const data = await getDoctorById(providerId)
      if (active) setProvider(data?.doctor || null)
    }
    load()
      .catch((e) => toast.error(e.message || 'Could not load provider'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [id, referralId, navigate, toast])

  const set = (field, transform) => (e) => {
    const value = transform ? transform(e.target.value) : e.target.value
    dirty.current = true
    setForm((p) => ({ ...p, [field]: value }))
  }

  if (loading) return <PageLoader />
  if (!provider) {
    return (
      <Card className="mx-auto max-w-lg p-10 text-center text-slate-500">
        Provider not found.
        <button onClick={() => navigate('/patient/doctors')} className="mt-4 block w-full font-semibold text-primary">Back to providers</button>
      </Card>
    )
  }

  const isConsultant = provider.providerType === 'consultant_doctor'
  const isCentre = isCentreProvider(provider)
  const fullName = [provider.firstName, provider.lastName].filter(Boolean).join(' ')
  const clinic = provider.clinicDetails
  const providerName = isCentre
    ? (clinic?.name || (fullName ? `Dr. ${fullName}` : getProviderTypeLabel(provider.providerType)))
    : (isConsultant ? `Dr. ${fullName}` : fullName)
  const address = clinic?.address || {}
  const addressText = [address.line1, address.line2, address.city, address.state, address.postalCode].filter(Boolean).join(', ')
  const fee = Number(provider.fees?.inPerson?.final ?? provider.consultationFee) || 0
  const followUpFee = Number(provider.fees?.followUp ?? provider.fees?.followup) || 0
  const schedule = isConsultant ? buildSchedule(provider.availabilitySlots) : []
  // An existing referral can be corrected even if the provider has stopped taking new ones
  const blocked = !isEdit && !canBookDoctor(provider)
  const submitLabel = isEdit ? 'Save changes' : 'Send referral'

  const submit = async (e) => {
    e.preventDefault()
    if (submitting) return
    if (!forSelf) {
      if (form.name.trim().length < 2) return toast.error('Enter the patient’s full name.')
      if (form.age === '' || Number(form.age) > 120) return toast.error('Enter a valid age.')
      if (!form.gender) return toast.error('Select the patient’s gender.')
      if (form.mobile.length !== 10) return toast.error('Enter a valid 10-digit mobile number.')
    }
    setSubmitting(true)
    try {
      let activeVoiceBlob = voiceBlob
      if (!activeVoiceBlob && voiceRecorderRef.current?.isRecording()) {
        activeVoiceBlob = await voiceRecorderRef.current.stopAndGetBlob()
      }
      let voiceNoteUrl
      if (activeVoiceBlob) voiceNoteUrl = await uploadVoiceNote(activeVoiceBlob)
      const uploadedPhotos = newPhotos.length > 0
        ? await uploadReferralPhotos(newPhotos.map((item) => item.file))
        : []
      const photos = [...existingPhotos, ...uploadedPhotos]
      const details = {
        forSelf,
        patient: forSelf ? {} : { name: form.name.trim(), age: Number(form.age), gender: form.gender, mobile: form.mobile },
        clinicalNote: form.clinicalNote.trim(),
        photos,
      }
      if (isEdit) {
        await updateReferral(referralId, { ...details, voiceNoteUrl: voiceNoteUrl ?? (removedVoice ? '' : undefined) })
        toast.success('Referral updated.')
      } else {
        await createReferral({ ...details, providerId: provider._id, voiceNoteUrl })
        toast.success('Referral sent successfully.')
      }
      dirty.current = false
      clearDraft(draftId)
      navigate('/patient/referrals')
    } catch (error) {
      toast.error(error.message || 'Could not save the referral.')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="overflow-x-hidden pb-6 lg:pb-0">
      <button type="button" onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-primary">
        <IoArrowBackOutline /> Back
      </button>
      <h1 className="text-2xl font-bold tracking-tight text-secondary sm:text-3xl">{isEdit ? 'Modify referral' : 'Refer a patient'}</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Share the patient’s details so {providerName} can see them.</p>

      <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
        {/* Provider summary (first on mobile, sticky sidebar on desktop) */}
        <aside className="min-w-0 lg:order-2">
          <Card className="p-4 sm:p-5 lg:sticky lg:top-24">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Referring to</p>
            <div className="flex items-center gap-3">
              <Avatar name={isCentre ? (clinic?.name || fullName) : fullName} src={provider.profileImage} size="h-14 w-14" text="text-lg" />
              <div className="min-w-0">
                <p className="truncate font-bold text-secondary">{providerName}</p>
                {isCentre && fullName && (
                  <p className="truncate text-xs font-semibold text-slate-700">Doctor: Dr. {fullName}</p>
                )}
                <p className="truncate text-sm text-slate-500">{isConsultant ? provider.specialization : getProviderTypeLabel(provider.providerType)}</p>
              </div>
            </div>
            {(provider.qualification || provider.experienceYears > 0) && (
              <p className="mt-3 text-sm text-slate-600">{[provider.qualification, provider.experienceYears > 0 && `${provider.experienceYears} years experience`].filter(Boolean).join(' · ')}</p>
            )}

            <div className="mt-3 flex items-start gap-2 text-sm text-slate-600">
              <IoLocationOutline className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 break-words">
                {clinic?.name && <p className="font-semibold text-slate-800">{clinic.name}</p>}
                <p>{addressText || 'Address not provided'}</p>
              </div>
            </div>

            {isConsultant && (
              <dl className="mt-3 space-y-1.5 rounded-xl border border-slate-200 p-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">OPD consultation fee</dt>
                  <dd className="font-bold text-slate-900">{fee > 0 ? `₹${fee}` : 'Not provided'}</dd>
                </div>
                {followUpFee > 0 && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Follow-up fee</dt>
                    <dd className="font-bold text-slate-900">₹{followUpFee}</dd>
                  </div>
                )}
              </dl>
            )}

            {schedule.length > 0 && (
              <div className="mt-3 space-y-1.5 text-xs">
                <p className="font-semibold uppercase tracking-wide text-slate-400">OPD timings</p>
                {schedule.map((row) => (
                  <div key={row.from} className="flex justify-between gap-3">
                    <span className="text-slate-500">{row.from === row.to ? row.from.slice(0, 3) : `${row.from.slice(0, 3)} – ${row.to.slice(0, 3)}`}</span>
                    <span className="text-right font-semibold text-slate-800">{[row.morning, row.evening].filter(Boolean).join(', ') || 'Closed'}</span>
                  </div>
                ))}
              </div>
            )}

            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-primary-dark"><IoShieldCheckmarkOutline /> Verified provider</p>
            <p className="mt-4 hidden rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500 lg:block">
              There is no appointment or payment here. The provider receives your referral and updates its status when the patient visits.
            </p>
          </Card>
        </aside>

        {/* Form */}
        <div className="min-w-0 space-y-6 lg:order-1 lg:col-span-2">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-base font-bold text-secondary">Who is this referral for?</h2>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" role="tablist">
              {[{ v: false, label: 'A patient' }, { v: true, label: 'Myself' }].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  role="tab"
                  aria-selected={forSelf === o.v}
                  onClick={() => { dirty.current = true; setForSelf(o.v) }}
                  className={`rounded-lg py-2.5 text-sm font-semibold transition ${forSelf === o.v ? 'bg-white text-secondary shadow ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  {o.label}
                </button>
              ))}
            </div>

            {!forSelf && (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field label="Full name" required>
                    <input className={fieldClass} value={form.name} onChange={set('name', cleanName)} placeholder="Patient full name" autoComplete="off" />
                  </Field>
                </div>
                <Field label="Age" required>
                  <input className={fieldClass} value={form.age} onChange={set('age', (v) => v.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" placeholder="Years" />
                </Field>
                <Field label="Gender" required>
                  <GenderSelect
                    value={form.gender}
                    onChange={(gender) => {
                      dirty.current = true
                      setForm((prev) => ({ ...prev, gender }))
                    }}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Mobile number" required hint="The provider may contact the patient on this number.">
                    <input className={fieldClass} value={form.mobile} onChange={set('mobile', (v) => v.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" placeholder="10-digit mobile number" />
                  </Field>
                </div>
              </div>
            )}
            {forSelf && <p className="mt-4 rounded-xl bg-primary/5 p-3 text-sm text-slate-600">Your own name and mobile number from your profile will be shared.</p>}
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-base font-bold text-secondary">Clinical details</h2>
            <Field label="Clinical note" hint={`${form.clinicalNote.length}/2000`}>
              <textarea
                className={`${fieldClass} min-h-[120px] resize-y`}
                value={form.clinicalNote}
                onChange={set('clinicalNote', (v) => v.slice(0, 2000))}
                placeholder="Symptoms, history, investigations, reason for referral…"
              />
            </Field>
            {existingVoice && !removedVoice && !voiceBlob && (
              <div className="mt-5 w-full max-w-full overflow-hidden">
                <p className="mb-1 text-sm font-semibold text-slate-700">Current voice note</p>
                <audio controls controlsList="nodownload" src={getFileUrl(existingVoice)} className="h-10 w-full max-w-full min-w-0" />
                <button type="button" onClick={() => { dirty.current = true; setRemovedVoice(true) }} className="mt-1 text-xs font-semibold text-red-600 hover:underline">Remove voice note</button>
              </div>
            )}
            <div className="mt-5"><VoiceRecorder ref={voiceRecorderRef} onChange={changeVoice} initialBlob={restoredVoice} /></div>
            <div className="mt-5">
              <ReferralPhotoPicker
                existingPhotos={existingPhotos}
                newPhotos={newPhotos}
                onAddFiles={(files) => {
                  dirty.current = true
                  setNewPhotos((prev) => [
                    ...prev,
                    ...files.map((file) => ({ file, previewUrl: URL.createObjectURL(file) })),
                  ])
                }}
                onRemoveExisting={(idx) => {
                  dirty.current = true
                  setExistingPhotos((prev) => prev.filter((_, i) => i !== idx))
                }}
                onRemoveNew={(idx) => {
                  dirty.current = true
                  setNewPhotos((prev) => {
                    const target = prev[idx]
                    if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl)
                    return prev.filter((_, i) => i !== idx)
                  })
                }}
                onError={(msg) => toast.error(msg)}
              />
            </div>
          </Card>

          {/* Form actions */}
          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-end">
            <button type="button" onClick={() => { dirty.current = false; clearDraft(draftId); navigate(-1) }} className="h-12 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:border-primary">Cancel</button>
            <button type="submit" disabled={submitting || blocked} className="h-12 rounded-xl bg-primary px-8 text-base font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:opacity-60">
              {submitting ? 'Saving…' : submitLabel}
            </button>
          </div>
          {blocked && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">{provider.referBlockReason || 'This provider cannot receive referrals right now.'}</p>}
        </div>
      </div>
    </form>
  )
}

export default PatientReferPage
