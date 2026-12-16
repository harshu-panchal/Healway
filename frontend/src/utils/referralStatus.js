export const REFERRAL_STATUSES = ['pending', 'accepted', 'consultation_pending', 'visited', 'completed', 'cancelled']

export const REFERRAL_STATUS_META = {
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  accepted: { label: 'Accepted', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  consultation_pending: { label: 'Consultation Pending', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  visited: { label: 'Patient Visited', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  completed: { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cancelled: { label: 'Cancelled', className: 'bg-red-50 text-red-700 border-red-200' },
}

// Which statuses a consultant can move a referral to, from the current one
export const REFERRAL_NEXT_ACTIONS = {
  pending: [
    { status: 'visited', label: 'Patient Visited', primary: true },
    { status: 'consultation_pending', label: 'Consultation Pending', warning: true },
    { status: 'cancelled', label: 'Cancel', danger: true },
  ],
  accepted: [
    { status: 'visited', label: 'Patient Visited', primary: true },
    { status: 'consultation_pending', label: 'Consultation Pending', warning: true },
    { status: 'cancelled', label: 'Cancel', danger: true },
  ],
  consultation_pending: [
    { status: 'visited', label: 'Patient Visited', primary: true },
    { status: 'cancelled', label: 'Cancel', danger: true },
  ],
  visited: [{ status: 'completed', label: 'Mark Completed', primary: true }],
  completed: [],
  cancelled: [],
}

export const formatReferralDate = (value) => {
  if (!value) return ''
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}
