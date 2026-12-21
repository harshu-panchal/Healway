import { ApiClient } from './apiClient'

const publicClient = new ApiClient('public')

export const PENDING_REFERRAL_KEY = 'refnex_pending_referral_code'

export const normalizeReferralCode = (code) => String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')

export const savePendingReferralCode = (code) => {
  const normalized = normalizeReferralCode(code)
  if (!normalized || typeof window === 'undefined') return ''
  localStorage.setItem(PENDING_REFERRAL_KEY, normalized)
  return normalized
}

export const getPendingReferralCode = () => {
  if (typeof window === 'undefined') return ''
  return normalizeReferralCode(localStorage.getItem(PENDING_REFERRAL_KEY) || '')
}

export const clearPendingReferralCode = () => {
  if (typeof window === 'undefined') return
  localStorage.removeItem(PENDING_REFERRAL_KEY)
}

export const APP_PLAY_STORE_URL =
  import.meta.env.VITE_APP_SHARE_URL || 'https://play.google.com/store/apps/details?id=com.refnex.user'

export const buildReferralShareUrl = (code) => {
  const normalized = normalizeReferralCode(code)
  const publicWebUrl = (import.meta.env.VITE_PUBLIC_WEB_URL || '').replace(/\/$/, '')
  if (publicWebUrl) {
    return normalized ? `${publicWebUrl}/join/${encodeURIComponent(normalized)}` : publicWebUrl
  }

  if (typeof window !== 'undefined') {
    const { hostname, origin } = window.location
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1'
    if (!isLocal && origin) {
      return normalized ? `${origin}/join/${encodeURIComponent(normalized)}` : origin
    }
  }

  return APP_PLAY_STORE_URL
}

export const validateReferralCode = async (code) => {
  const normalized = normalizeReferralCode(code)
  if (!normalized) return null
  const response = await publicClient.get(`/public/referral/${encodeURIComponent(normalized)}`)
  if (!response?.success) {
    throw new Error(response?.message || 'Invalid referral code.')
  }
  return response.data
}
