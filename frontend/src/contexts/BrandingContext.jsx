import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { getBranding } from '../services/publicSettingsService'
import defaultLogo from '../assets/logo/refnex-logo.png'

export const DEFAULT_BRANDING = {
  appName: 'RefNex',
  tagline: 'The Future of Doctor Referrals',
  logoUrl: '',
}

const STORAGE_KEY = 'appBranding'

const readCached = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? { ...DEFAULT_BRANDING, ...JSON.parse(raw) } : DEFAULT_BRANDING
  } catch {
    return DEFAULT_BRANDING
  }
}

const BrandingContext = createContext({ ...DEFAULT_BRANDING, logoSrc: defaultLogo, refresh: () => {} })

// Keep the browser tab (title, description, favicon) in sync with the branding
const applyToDocument = ({ appName, tagline, logoUrl }) => {
  document.title = tagline ? `${appName} - ${tagline}` : appName
  let meta = document.querySelector('meta[name="description"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'description'
    document.head.appendChild(meta)
  }
  meta.content = tagline ? `${appName} - ${tagline}` : appName

  if (logoUrl) {
    document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((el) => {
      el.setAttribute('href', logoUrl)
      el.removeAttribute('sizes')
      el.setAttribute('type', 'image/png')
    })
  }
}

export const BrandingProvider = ({ children }) => {
  const [branding, setBranding] = useState(readCached)

  const refresh = async () => {
    try {
      const data = await getBranding()
      const next = {
        appName: data.appName || DEFAULT_BRANDING.appName,
        tagline: data.tagline ?? DEFAULT_BRANDING.tagline,
        logoUrl: data.logoUrl || '',
      }
      setBranding(next)
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)) } catch { /* ignore */ }
    } catch {
      /* keep cached/default branding when offline */
    }
  }

  useEffect(() => { refresh() }, [])
  useEffect(() => { applyToDocument(branding) }, [branding])

  const value = useMemo(
    () => ({ ...branding, logoSrc: branding.logoUrl || defaultLogo, refresh }),
    [branding]
  )

  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>
}

export const useBranding = () => useContext(BrandingContext)
