import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useKeyboardOpen } from '../../../hooks/useKeyboardOpen'
import {
  IoCallOutline, IoCreateOutline, IoMailOutline, IoSchoolOutline,
  IoBriefcaseOutline, IoSwapHorizontalOutline, IoTimeOutline, IoLanguageOutline,
  IoAddOutline, IoCloseOutline,
} from 'react-icons/io5'
import ImagePicker from '../../../components/ImagePicker'
import { getPatientProfile, updatePatientProfile, updatePatientPassword, uploadProfileImage, logoutPatient, clearPatientTokens, deletePatientAccount } from '../patient-services/patientService'
import { Avatar } from '../../../components/shell/AppShell'
import { confirmDialog } from '../../../utils/dialog'
import AccountActions from '../../../components/AccountActions'
import ChangePasswordCard from '../../../components/ChangePasswordCard'
import RoleSwitcher from '../../../components/RoleSwitcher'
import ShareReferralCard from '../../../components/ShareReferralCard'
import { Card, Field, PageHeader, PrimaryButton, SecondaryButton, fieldClass } from '../../../components/ui'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'
import { REFERRER_TYPE_OPTIONS } from '../../../utils/providerTypes'

const emptyForm = { firstName: '', lastName: '', gender: '', dateOfBirth: '', degree: '', profession: '', experienceYears: '', qualification: '', languages: [], email: '' }

const toForm = (p = {}) => ({
  firstName: p.firstName || '',
  lastName: p.lastName || '',
  gender: p.gender || '',
  dateOfBirth: p.dateOfBirth ? String(p.dateOfBirth).slice(0, 10) : '',
  degree: p.degree || '',
  profession: p.profession || '',
  experienceYears: p.experienceYears !== undefined && p.experienceYears !== null ? String(p.experienceYears) : '',
  qualification: p.qualification || '',
  languages: Array.isArray(p.languages) ? p.languages : [],
  email: p.email || '',
})

const Row = ({ icon: Icon, label, value }) => (
  <div className="flex items-start gap-3 py-3">
    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-dark"><Icon /></span>
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="truncate text-sm font-medium text-slate-800">{value || <span className="text-slate-400">Not added</span>}</p>
    </div>
  </div>
)

const PatientProfile = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const keyboardOpen = useKeyboardOpen()
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [languageInput, setLanguageInput] = useState('')

  const apply = (p) => { setProfile(p); setForm(toForm(p)) }

  useEffect(() => {
    getPatientProfile()
      .then((res) => apply(res?.data?.patient || res?.data || {}))
      .catch((e) => toast.error(e.message || 'Failed to load profile'))
      .finally(() => setLoading(false))
  }, [toast])

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  const isDoctor = (profile?.registeringAs || 'doctor') === 'doctor'
  const roleLabel = isDoctor ? 'Referring Doctor' : REFERRER_TYPE_OPTIONS.find((o) => o.value === profile.registeringAs)?.label

  const addLanguage = () => {
    const val = languageInput.trim()
    if (!val) return
    if (!form.languages.some((l) => l.toLowerCase() === val.toLowerCase())) {
      setForm((f) => ({ ...f, languages: [...f.languages, val] }))
    }
    setLanguageInput('')
  }

  const removeLanguage = (lang) => {
    setForm((f) => ({ ...f, languages: f.languages.filter((l) => l !== lang) }))
  }

  const save = async (e) => {
    e.preventDefault()
    if (form.firstName.trim().length < 2) return toast.error('First name must be at least 2 characters.')
    if (isDoctor && (!form.degree.trim() || !form.profession.trim())) return toast.error('Degree and profession are required.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) return toast.error('Enter a valid email address.')
    if (form.experienceYears !== '' && Number(form.experienceYears) < 0) return toast.error('Experience years cannot be negative.')

    let finalLanguages = form.languages
    if (languageInput.trim() && !finalLanguages.some((l) => l.toLowerCase() === languageInput.trim().toLowerCase())) {
      finalLanguages = [...finalLanguages, languageInput.trim()]
      setLanguageInput('')
    }

    setSaving(true)
    try {
      const res = await updatePatientProfile({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        gender: form.gender,
        dateOfBirth: form.dateOfBirth || undefined,
        degree: form.degree.trim(),
        profession: form.profession.trim(),
        experienceYears: form.experienceYears !== '' ? Number(form.experienceYears) : undefined,
        qualification: form.qualification.trim(),
        languages: finalLanguages,
        email: form.email.trim(),
      })
      apply(res?.data?.patient || res?.data || { ...profile, ...form })
      setEditing(false)
      toast.success('Profile updated')
    } catch (error) {
      toast.error(error.message || 'Could not update profile')
    } finally {
      setSaving(false)
    }
  }

  const onPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const up = await uploadProfileImage(file)
      const url = up?.data?.url
      if (!url) throw new Error('Upload failed')
      const res = await updatePatientProfile({ profileImage: url })
      const updated = res?.data?.patient || res?.data || { ...profile, profileImage: url }
      apply(updated)
      window.dispatchEvent(new CustomEvent('refnex:profile-updated', { detail: { role: 'patient', profile: updated } }))
      toast.success('Photo updated')
    } catch (error) {
      toast.error(error.message || 'Could not upload photo')
    } finally {
      setUploading(false)
    }
  }

  const signOut = async () => {
    if (!(await confirmDialog({ title: 'Sign out', message: 'Do you want to log out?', confirmText: 'Yes, log out', danger: true }))) return
    try { await logoutPatient() } catch { clearPatientTokens() }
    navigate('/doctor/login?force=1', { replace: true })
  }

  if (loading) return <PageLoader />

  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ')

  return (
    <form onSubmit={save} className="pb-24 lg:pb-0">
      <PageHeader title="My profile" subtitle="Your details are shown to consultants and centres you refer to." />

      <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
        {/* Identity card */}
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="h-24 bg-gradient-to-r from-secondary-dark via-secondary to-primary" />
            <div className="px-5 pb-6 text-center">
              <div className="relative z-10 mx-auto -mt-12 flex h-24 w-24 items-center justify-center rounded-full bg-white p-1 shadow-md">
                <Avatar name={fullName} src={profile?.profileImage} size="h-full w-full" text="text-3xl" />
              </div>
              <ImagePicker onChange={onPhoto} loading={uploading} className="mt-4" />
              <h2 className="mt-3 text-xl font-bold text-secondary">{fullName ? `${isDoctor ? 'Dr. ' : ''}${fullName}` : 'Your name'}</h2>
              <p className="text-sm text-slate-500">{[profile?.degree, profile?.profession].filter(Boolean).join(' · ') || roleLabel}</p>
              <span className="mt-3 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary-dark">{roleLabel}</span>
            </div>
          </Card>

          {isDoctor && (
            <Card className="p-5">
              <h3 className="mb-1 text-sm font-bold uppercase tracking-wide text-slate-400">Account</h3>
              <div className="space-y-2.5 pt-2">
                <RoleSwitcher currentRole="patient" className="w-full justify-center py-2.5 text-sm" />
              </div>
            </Card>
          )}

          <ShareReferralCard
            referralCode={profile?.referralCode}
            referralCount={profile?.referralCount || 0}
          />
        </div>

        {/* Details */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5 sm:p-6">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-base font-bold text-secondary">Personal &amp; professional details</h2>
              {!editing && (
                <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:border-primary hover:text-primary">
                  <IoCreateOutline className="h-4 w-4" /> Edit
                </button>
              )}
            </div>

            {!editing ? (
              <div className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:gap-x-8 sm:divide-y-0">
                <Row icon={IoSchoolOutline} label="Degree" value={profile?.degree} />
                <Row icon={IoBriefcaseOutline} label="Profession" value={profile?.profession} />
                <Row icon={IoSchoolOutline} label="Qualification" value={profile?.qualification} />
                <Row icon={IoTimeOutline} label="Experience" value={profile?.experienceYears !== undefined && profile?.experienceYears !== null && profile?.experienceYears !== '' ? `${profile.experienceYears} years` : ''} />
                <Row icon={IoLanguageOutline} label="Languages" value={Array.isArray(profile?.languages) && profile.languages.length > 0 ? profile.languages.join(', ') : ''} />
                <Row icon={IoMailOutline} label="Email" value={profile?.email} />
                <Row icon={IoCallOutline} label="Mobile" value={profile?.phone} />
                <Row icon={IoSwapHorizontalOutline} label="Gender" value={profile?.gender ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1) : ''} />
                <Row icon={IoCreateOutline} label="Date of birth" value={profile?.dateOfBirth ? new Date(profile.dateOfBirth).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''} />
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="First name" required><input className={fieldClass} value={form.firstName} onChange={set('firstName')} maxLength={50} /></Field>
                <Field label="Last name"><input className={fieldClass} value={form.lastName} onChange={set('lastName')} maxLength={50} /></Field>
                <Field label="Degree" required={isDoctor}><input className={fieldClass} value={form.degree} onChange={set('degree')} placeholder="e.g. MBBS, BAMS" maxLength={100} /></Field>
                <Field label="Profession" required={isDoctor}><input className={fieldClass} value={form.profession} onChange={set('profession')} placeholder="e.g. General Practitioner" maxLength={100} /></Field>
                <Field label="Qualification (Optional)"><input className={fieldClass} value={form.qualification} onChange={set('qualification')} placeholder="e.g. MD, DNB, Fellowship" maxLength={120} /></Field>
                <Field label="Experience in Years (Optional)"><input type="number" min="0" max="80" className={fieldClass} value={form.experienceYears} onChange={(e) => setForm((f) => ({ ...f, experienceYears: e.target.value.replace(/\D/g, '').slice(0, 2) }))} placeholder="e.g. 5" /></Field>
                <Field label="Languages (Optional)" className="sm:col-span-2">
                  <div className="space-y-2">
                    {form.languages.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {form.languages.map((lang) => (
                          <span key={lang} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary-dark">
                            {lang}
                            <button type="button" onClick={() => removeLanguage(lang)} aria-label={`Remove ${lang}`} className="hover:text-red-600">
                              <IoCloseOutline className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        className={fieldClass}
                        value={languageInput}
                        onChange={(e) => setLanguageInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            addLanguage()
                          }
                        }}
                        placeholder="e.g. English, Hindi (press Enter or Add)"
                      />
                      <button
                        type="button"
                        onClick={addLanguage}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-primary px-3.5 text-xs font-semibold text-white hover:bg-primary-dark"
                      >
                        <IoAddOutline className="h-4 w-4" /> Add
                      </button>
                    </div>
                  </div>
                </Field>
                <Field label="Email" required><input type="email" className={fieldClass} value={form.email} onChange={set('email')} /></Field>
                <Field label="Mobile" hint="Used to sign in, so it can’t be changed here."><input className={fieldClass} value={profile?.phone || ''} disabled /></Field>
                <Field label="Gender">
                  <select className={fieldClass} value={form.gender} onChange={set('gender')}>
                    <option value="">Prefer not to say</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </Field>
                <Field label="Date of birth"><input type="date" className={fieldClass} value={form.dateOfBirth} onChange={set('dateOfBirth')} max={new Date().toISOString().slice(0, 10)} /></Field>
              </div>
            )}
          </Card>

          <ChangePasswordCard
            hasPassword={Boolean(profile?.hasPassword)}
            onSave={updatePatientPassword}
            onSuccess={() => setProfile((p) => (p ? { ...p, hasPassword: true } : p))}
          />
        </div>
      </div>

      {!editing && <AccountActions className="mt-8" onSignOut={signOut} onDelete={deletePatientAccount} />}

      {editing && (
        <div className={`${keyboardOpen ? 'static mt-6 border-t border-slate-200 bg-white pt-4' : 'fixed inset-x-0 bottom-[calc(3.8rem+var(--app-safe-bottom))] z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:bottom-0'} flex gap-3 lg:static lg:mt-6 lg:justify-end lg:border-0 lg:bg-transparent lg:p-0`}>
          <SecondaryButton type="button" onClick={() => { setForm(toForm(profile)); setEditing(false) }} className="flex-1 lg:flex-none lg:px-8">Cancel</SecondaryButton>
          <PrimaryButton type="submit" disabled={saving} className="flex-1 lg:flex-none lg:px-8">{saving ? 'Saving…' : 'Save changes'}</PrimaryButton>
        </div>
      )}
    </form>
  )
}

export default PatientProfile
