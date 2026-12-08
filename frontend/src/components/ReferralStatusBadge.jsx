import { REFERRAL_STATUS_META } from '../utils/referralStatus'

const ReferralStatusBadge = ({ status }) => {
  const meta = REFERRAL_STATUS_META[status] || { label: status, className: 'bg-slate-50 text-slate-700 border-slate-200' }
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>
      {meta.label}
    </span>
  )
}

export default ReferralStatusBadge
