import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { IoArrowBackOutline, IoLocationOutline, IoShieldCheckmarkOutline } from 'react-icons/io5'
import { createReferral, getDoctorById, uploadVoiceNote } from '../patient-services/patientService'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import VoiceRecorder from '../patient-components/VoiceRecorder'
import { Avatar } from '../../../components/shell/AppShell'
import { Card, Field, fieldClass } from '../../../components/ui'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const cleanName = (v) => v.replace(/[^a-zA-Z\s.]/g, '').slice(0, 100)

const PatientReferPage = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [provider, setProvider] = useState(null)
  const [loading, setLoading] = useState(true)
  const [forSelf, setForSelf] = useState(false)
  const [form, setForm] = useState({ name: '', age: '', gender: '', mobile: '', clinicalNote: '' })
  const [voiceBlob, setVoiceBlob] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    getDoctorById(id)
      .then((d) => active && setProvider(d?.doctor || null))
      .catch((e) => toast.error(e.message || 'Could not load provider'))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [id, toast])

  const set = (field, transform) => (e) => {
    const value = transform ? transform(e.target.value) : e.target.value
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
  const fullName = [provider.firstName, provider.lastName].filter(Boolean).join(' ')
  const providerName = isConsultant ? `Dr. ${fullName}` : fullName
  const clinic = provider.clinicDetails
  const place = [clinic?.name, clinic?.address?.city].filter(Boolean).join(', ')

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
      let voiceNoteUrl
      if (voiceBlob) voiceNoteUrl = await uploadVoiceNote(voiceBlob)
      await createReferral({
        providerId: provider._id,
        forSelf,
        patient: forSelf ? {} : { name: form.name.trim(), age: Number(form.age), gender: form.gender, mobile: form.mobile },
        clinicalNote: form.clinicalNote.trim(),
        voiceNoteUrl,
      })
      toast.success('Referral sent successfully.')
      navigate('/patient/referrals')
    } catch (error) {
      toast.error(error.message || 'Could not send the referral.')
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="pb-28 lg:pb-0">
      <button type="button" onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-primary">
        <IoArrowBackOutline /> Back
      </button>
      <h1 className="text-2xl font-bold tracking-tight text-secondary sm:text-3xl">Refer a patient</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Share the patient’s details so {providerName} can see them.</p>

      <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
        {/* Provider summary (first on mobile, sticky sidebar on desktop) */}
        <aside className="lg:order-2">
          <Card className="p-4 sm:p-5 lg:sticky lg:top-24">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Referring to</p>
            <div className="flex items-center gap-3">
              <Avatar name={fullName} src={provider.profileImage} size="h-14 w-14" text="text-lg" />
              <div className="min-w-0">
                <p className="truncate font-bold text-secondary">{providerName}</p>
                <p className="truncate text-sm text-slate-500">{isConsultant ? provider.specialization : getProviderTypeLabel(provider.providerType)}</p>
              </div>
            </div>
            {place && <p className="mt-3 flex items-start gap-2 text-sm text-slate-600"><IoLocationOutline className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {place}</p>}
            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-primary-dark"><IoShieldCheckmarkOutline /> Verified provider</p>
            <p className="mt-4 hidden rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500 lg:block">
              There is no appointment or payment here. The provider receives your referral and updates its status when the patient visits.
            </p>
          </Card>
        </aside>

        {/* Form */}
        <div className="space-y-6 lg:order-1 lg:col-span-2">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-base font-bold text-secondary">Who is this referral for?</h2>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1" role="tablist">
              {[{ v: false, label: 'A patient' }, { v: true, label: 'Myself' }].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  role="tab"
                  aria-selected={forSelf === o.v}
                  onClick={() => setForSelf(o.v)}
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
                  <select className={fieldClass} value={form.gender} onChange={set('gender')}>
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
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
                onChange={(e) => setForm((p) => ({ ...p, clinicalNote: e.target.value.slice(0, 2000) }))}
                placeholder="Symptoms, history, investigations, reason for referral…"
              />
            </Field>
            <div className="mt-5"><VoiceRecorder onChange={setVoiceBlob} /></div>
          </Card>

          {/* Desktop actions */}
          <div className="hidden items-center justify-end gap-3 lg:flex">
            <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:border-primary">Cancel</button>
            <button type="submit" disabled={submitting || !provider.canRefer} className="rounded-xl bg-primary px-8 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:opacity-60">
              {submitting ? 'Sending…' : 'Send referral'}
            </button>
          </div>
          {!provider.canRefer && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">{provider.referBlockReason || 'This provider cannot receive referrals right now.'}</p>}
        </div>
      </div>

      {/* Sticky submit bar (mobile) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 pb-[calc(0.75rem+var(--app-safe-bottom))] pt-3 backdrop-blur lg:hidden">
        <button type="submit" disabled={submitting || !provider.canRefer} className="h-12 w-full rounded-xl bg-primary text-base font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:opacity-60">
          {submitting ? 'Sending…' : 'Send referral'}
        </button>
      </div>
    </form>
  )
}

export default PatientReferPage
