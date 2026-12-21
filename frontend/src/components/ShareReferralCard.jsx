import { useState } from 'react'
import {
  IoCheckmarkOutline,
  IoCopyOutline,
  IoGiftOutline,
  IoLinkOutline,
  IoPeopleOutline,
  IoShareSocialOutline,
} from 'react-icons/io5'
import { useBranding } from '../contexts/BrandingContext'
import { useToast } from '../contexts/ToastContext'
import { buildReferralShareUrl } from '../utils/appReferral'

const copyToClipboard = async (text) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const el = document.createElement('textarea')
  el.value = text
  el.setAttribute('readonly', '')
  el.style.position = 'absolute'
  el.style.left = '-9999px'
  document.body.appendChild(el)
  el.select()
  document.execCommand('copy')
  document.body.removeChild(el)
}

const ShareReferralCard = ({ referralCode = '', referralCount = 0, compact = false, className = '' }) => {
  const { appName } = useBranding()
  const toast = useToast()
  const [copiedField, setCopiedField] = useState('')

  if (!referralCode) return null

  const shareUrl = buildReferralShareUrl(referralCode)
  const shareText = `Join me on ${appName} for seamless doctor referrals! Register using my referral code ${referralCode}:`

  const handleCopy = async (value, field, label) => {
    try {
      await copyToClipboard(value)
      setCopiedField(field)
      toast.success(`${label} copied!`)
      setTimeout(() => setCopiedField(''), 2000)
    } catch {
      toast.error('Could not copy to clipboard')
    }
  }

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${appName}`,
          text: shareText,
          url: shareUrl,
        })
        return
      } catch (err) {
        if (err?.name === 'AbortError') return
      }
    }
    await handleCopy(`${shareText} ${shareUrl}`, 'share', 'Invite message & link')
  }

  if (compact) {
    return (
      <div className={`relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/70 p-4 shadow-sm sm:p-5 ${className}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <IoGiftOutline className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-secondary sm:text-base">Refer {appName} &amp; Invite Doctors</h3>
                {referralCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary-dark">
                    <IoPeopleOutline className="h-3.5 w-3.5" />
                    {referralCount} joined
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Share your referral code <span className="font-bold tracking-wider text-secondary">{referralCode}</span> or invite link so colleagues can register directly.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy(referralCode, 'code', 'Referral code')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-primary hover:text-primary"
            >
              {copiedField === 'code' ? <IoCheckmarkOutline className="h-4 w-4 text-emerald-600" /> : <IoCopyOutline className="h-4 w-4" />}
              {referralCode}
            </button>
            <button
              type="button"
              onClick={() => handleCopy(shareUrl, 'link', 'Invite link')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-primary hover:text-primary"
            >
              {copiedField === 'link' ? <IoCheckmarkOutline className="h-4 w-4 text-emerald-600" /> : <IoLinkOutline className="h-4 w-4" />}
              Copy link
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-dark"
            >
              <IoShareSocialOutline className="h-4 w-4" />
              Share
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-dark">
            <IoGiftOutline className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700">Refer {appName}</h3>
            <p className="text-xs text-slate-500">Invite doctors &amp; partners to register</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          <IoPeopleOutline className="h-3.5 w-3.5" />
          {referralCount} joined
        </span>
      </div>

      <div className="mt-4 space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-primary/40 bg-emerald-50/50 px-3.5 py-2.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Your Referral Code</p>
            <p className="text-base font-extrabold tracking-widest text-secondary">{referralCode}</p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(referralCode, 'code', 'Referral code')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs ring-1 ring-slate-200 transition hover:text-primary"
          >
            {copiedField === 'code' ? <IoCheckmarkOutline className="h-4 w-4 text-emerald-600" /> : <IoCopyOutline className="h-4 w-4" />}
            Copy
          </button>
        </div>

        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Shareable Registration Link</p>
          <p className="mt-0.5 truncate text-xs font-medium text-slate-600">{shareUrl}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleCopy(shareUrl, 'link', 'Invite link')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-primary hover:text-primary"
          >
            {copiedField === 'link' ? <IoCheckmarkOutline className="h-4 w-4 text-emerald-600" /> : <IoLinkOutline className="h-4 w-4" />}
            Copy Link
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-dark"
          >
            <IoShareSocialOutline className="h-4 w-4" />
            Share App
          </button>
        </div>
      </div>
    </div>
  )
}

export default ShareReferralCard
