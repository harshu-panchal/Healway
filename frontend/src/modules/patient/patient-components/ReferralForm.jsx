import { useState } from 'react'
import { IoCloseOutline } from 'react-icons/io5'
import { createReferral, uploadVoiceNote } from '../patient-services/patientService'
import VoiceRecorder from './VoiceRecorder'
import { useToast } from '../../../contexts/ToastContext'

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20'

const ReferralForm = ({ provider, providerName, onClose, onSuccess }) => {
  const toast = useToast()
  const [forSelf, setForSelf] = useState(false)
  const [form, setForm] = useState({ name: '', age: '', gender: '', mobile: '', clinicalNote: '' })
  const [voiceBlob, setVoiceBlob] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (field) => (e) => {
    let value = e.target.value
    if (field === 'mobile') value = value.replace(/\D/g, '').slice(0, 10)
    if (field === 'age') value = value.replace(/\D/g, '').slice(0, 3)
    if (field === 'name') value = value.replace(/[^a-zA-Z\s.]/g, '').slice(0, 100)
    setForm((prev) => ({ ...prev, [field]: value }))
  }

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
      onSuccess?.()
    } catch (error) {
      toast.error(error.message || 'Could not send the referral.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-secondary">Refer Patient</h2>
            <p className="text-sm text-slate-500">To {providerName}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-slate-500 hover:bg-slate-100" aria-label="Close">
            <IoCloseOutline className="h-6 w-6" />
          </button>
        </div>

        <p className="mb-2 text-sm font-semibold text-slate-700">Referral for</p>
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          {[
            { value: false, label: 'Patient' },
            { value: true, label: 'Myself' },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => setForSelf(o.value)}
              className={`rounded-lg py-2 text-sm font-semibold transition ${forSelf === o.value ? 'bg-primary text-white shadow' : 'text-slate-600'}`}
            >
              {o.label}
            </button>
          ))}
        </div>

        {!forSelf && (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Full Name <span className="text-red-500">*</span></label>
              <input className={inputClass} value={form.name} onChange={set('name')} placeholder="Patient full name" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Age <span className="text-red-500">*</span></label>
                <input className={inputClass} value={form.age} onChange={set('age')} inputMode="numeric" placeholder="Years" />
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">Gender <span className="text-red-500">*</span></label>
                <select className={inputClass} value={form.gender} onChange={set('gender')}>
                  <option value="">Select</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold text-slate-700">Mobile Number <span className="text-red-500">*</span></label>
              <input className={inputClass} value={form.mobile} onChange={set('mobile')} inputMode="numeric" placeholder="10-digit mobile" />
            </div>
          </div>
        )}

        <div className="mt-3">
          <label className="mb-1 block text-sm font-semibold text-slate-700">Clinical Note</label>
          <textarea
            className={`${inputClass} min-h-[96px] resize-none`}
            value={form.clinicalNote}
            onChange={(e) => setForm((p) => ({ ...p, clinicalNote: e.target.value.slice(0, 2000) }))}
            placeholder="Symptoms, history, reason for referral…"
          />
        </div>

        <div className="mt-3">
          <VoiceRecorder onChange={setVoiceBlob} />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-primary text-base font-semibold text-white shadow-md transition hover:bg-primary-dark disabled:opacity-60"
        >
          {submitting ? 'Sending…' : 'Refer Now'}
        </button>
      </form>
    </div>
  )
}

export default ReferralForm
