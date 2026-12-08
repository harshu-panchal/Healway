import { useEffect, useState } from 'react'
import { IoAlertCircleOutline, IoCheckmarkCircleOutline, IoTimeOutline } from 'react-icons/io5'
import apiClient from '../doctor-services/doctorApprovalService'
import { useToast } from '../../../contexts/ToastContext'

// Missing field -> [label, profile section id]
const FIELDS = {
  firstName: ['First name', 'personal'],
  lastName: ['Last name', 'personal'],
  email: ['Email', 'personal'],
  phone: ['Phone', 'personal'],
  gender: ['Gender', 'personal'],
  specialization: ['Specialization', 'professional'],
  licenseNumber: ['License number', 'professional'],
  experienceYears: ['Experience', 'professional'],
  qualification: ['Qualification', 'professional'],
  bio: ['Bio', 'professional'],
  consultationFee: ['Consultation fee', 'professional'],
  languages: ['Languages', 'professional'],
  services: ['Services', 'professional'],
  consultationModes: ['Consultation mode (save your profile once)', 'professional'],
  education: ['Education (institution, degree and year)', 'professional'],
  clinicName: ['Clinic name', 'clinic'],
  'clinicAddress.line1': ['Clinic address line 1', 'clinic'],
  'clinicAddress.city': ['City', 'clinic'],
  'clinicAddress.state': ['State', 'clinic'],
  'clinicAddress.postalCode': ['Postal code', 'clinic'],
  'clinicAddress.country': ['Country', 'clinic'],
  clinicImages: ['Clinic images', 'clinic'],
  documents: ['Verification documents', 'documents'],
}

/**
 * Lets a doctor send a finished profile to the admin. Saving alone does not.
 * refreshKey changes whenever saved profile data changes.
 */
const ApprovalSubmission = ({ refreshKey, isEditing, onOpenSection }) => {
  const toast = useToast()
  const [info, setInfo] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    apiClient
      .getApprovalStatus()
      .then((data) => active && setInfo(data))
      .catch((error) => console.error('Could not load approval status:', error))
    return () => { active = false }
  }, [refreshKey])

  if (!info || info.status === 'approved') return null

  const submit = async () => {
    setSubmitting(true)
    try {
      setInfo(await apiClient.submitForApproval())
      toast.success('Profile submitted for approval')
    } catch (error) {
      toast.error(error.message || 'Could not submit your profile')
    } finally {
      setSubmitting(false)
    }
  }

  if (info.status === 'pending' && info.submittedAt) {
    return (
      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <IoTimeOutline className="h-6 w-6 shrink-0 text-amber-600" />
        <div>
          <p className="text-sm font-bold text-amber-900">Submitted for approval</p>
          <p className="text-xs text-amber-800">Our team is reviewing your profile.</p>
        </div>
      </div>
    )
  }

  const missing = info.missingFields || []
  const ready = missing.length === 0

  return (
    <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {ready ? (
            <IoCheckmarkCircleOutline className="h-6 w-6 shrink-0 text-primary" />
          ) : (
            <IoAlertCircleOutline className="h-6 w-6 shrink-0 text-amber-500" />
          )}
          <div>
            <p className="text-sm font-bold text-slate-900">
              {info.status === 'rejected'
                ? 'Your application was rejected'
                : ready ? 'Your profile is complete' : `Complete your profile (${missing.length} left)`}
            </p>
            <p className="text-xs text-slate-500">
              {info.rejectionReason || (isEditing ? 'Save your changes, then submit.' : 'It is sent to the admin only when you submit it.')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={submit}
          disabled={!ready || isEditing || submitting}
          className="shrink-0 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Submitting...' : 'Submit for Approval'}
        </button>
      </div>
      {!ready && (
        <div className="mt-3 flex flex-wrap gap-2">
          {missing.map((key) => {
            const [label, section] = FIELDS[key] || [key, 'personal']
            return (
              <button
                key={key}
                type="button"
                onClick={() => onOpenSection(section)}
                className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 hover:border-amber-400"
              >
                {label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default ApprovalSubmission
