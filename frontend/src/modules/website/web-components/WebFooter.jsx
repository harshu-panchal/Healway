import { useBranding } from '../../../contexts/BrandingContext'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoLogoFacebook,
  IoLogoYoutube,
  IoLogoInstagram,
  IoLogoTwitter,
  IoLogoLinkedin,
  IoMailOutline,
  IoCallOutline,
  IoLogoWhatsapp,
  IoArrowForwardOutline,
  IoCloseOutline,
  IoPersonOutline,
} from 'react-icons/io5'
import { FaUserMd } from 'react-icons/fa'
import { getPublicFooterSettings } from '../../../services/publicSettingsService'

const defaultFooterSettings = {
  brandImage: '',
  description: 'RefNex - The Future of Doctor Referrals. Connecting general practitioners with consultants and diagnostic centres on one platform.',
  supportPhone: '+91 1234567890',
  supportEmail: 'support@healway.com',
  whatsappNumber: '911234567890',
  facebookUrl: 'https://facebook.com',
  twitterUrl: '',
  linkedinUrl: '',
  instagramUrl: 'https://instagram.com',
  youtubeUrl: 'https://youtube.com',
}

const normalizePhoneForTel = (value) => {
  const cleaned = String(value || '').replace(/[^\d+]/g, '')
  return cleaned || '+911234567890'
}

const normalizeWhatsappNumber = (value) => {
  return String(value || '').replace(/\D/g, '') || '911234567890'
}

const WebFooter = () => {
  const { appName, logoSrc } = useBranding()
  const navigate = useNavigate()
  const [footerSettings, setFooterSettings] = useState(defaultFooterSettings)
  const [legalModalType, setLegalModalType] = useState(null)

  useEffect(() => {
    let isMounted = true

    const loadFooterSettings = async () => {
      try {
        const response = await getPublicFooterSettings()
        if (!isMounted) return

        setFooterSettings((prev) => ({
          ...prev,
          ...(response || {}),
        }))
      } catch (error) {
        console.error('Failed to load footer settings:', error)
      }
    }

    loadFooterSettings()
    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    if (!legalModalType) return undefined
    const handleEsc = (event) => {
      if (event.key === 'Escape') setLegalModalType(null)
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [legalModalType])

  const socialLinks = useMemo(() => {
    return [
      { icon: IoLogoFacebook, label: 'Facebook', href: footerSettings.facebookUrl, color: 'hover:text-blue-500' },
      { icon: IoLogoTwitter, label: 'Twitter', href: footerSettings.twitterUrl, color: 'hover:text-sky-400' },
      { icon: IoLogoLinkedin, label: 'LinkedIn', href: footerSettings.linkedinUrl, color: 'hover:text-blue-600' },
      { icon: IoLogoInstagram, label: 'Instagram', href: footerSettings.instagramUrl, color: 'hover:text-pink-500' },
      { icon: IoLogoYoutube, label: 'YouTube', href: footerSettings.youtubeUrl, color: 'hover:text-red-500' },
    ].filter((item) => item.href)
  }, [footerSettings.facebookUrl, footerSettings.twitterUrl, footerSettings.linkedinUrl, footerSettings.instagramUrl, footerSettings.youtubeUrl])

  const patientLinks = [
    {
      icon: IoPersonOutline,
      label: 'GP Signup',
      action: () => navigate('/onboarding', { state: { initialMode: 'signup', initialRole: 'patient' } }),
    },
  ]

  const doctorLinks = [
    {
      icon: FaUserMd,
      label: 'Consultant Signup',
      action: () => navigate('/onboarding', { state: { initialMode: 'signup', initialRole: 'doctor' } }),
    },
  ]

  const openLegalPage = (type, role) => {
    setLegalModalType(null)

    if (type === 'privacy') {
      navigate(role === 'doctor' ? '/doctor/privacy-policy' : '/privacy')
      return
    }

    navigate(role === 'doctor' ? '/doctor/terms-of-service' : '/terms')
  }

  const supportLinks = [
    { label: 'Contact Us', action: () => navigate('/contact-us') },
    { label: 'FAQ', action: () => navigate('/faq') },
    { label: 'Help Center', action: () => navigate('/help-center') },
    { label: 'Privacy Policy', type: 'privacy' },
    { label: 'Terms of Service', type: 'terms' },
  ]

  const contactInfo = [
    {
      icon: IoCallOutline,
      text: footerSettings.supportPhone || defaultFooterSettings.supportPhone,
      link: `tel:${normalizePhoneForTel(footerSettings.supportPhone)}`,
      color: 'text-blue-400',
    },
    {
      icon: IoMailOutline,
      text: footerSettings.supportEmail || defaultFooterSettings.supportEmail,
      link: `mailto:${footerSettings.supportEmail || defaultFooterSettings.supportEmail}`,
      color: 'text-green-400',
    },
    {
      icon: IoLogoWhatsapp,
      text: 'WhatsApp Support',
      link: `https://wa.me/${normalizeWhatsappNumber(footerSettings.whatsappNumber)}`,
      color: 'text-green-500',
    },
  ]

  return (
    <footer className="relative overflow-hidden bg-gradient-to-b from-secondary via-secondary to-secondary-dark text-white">
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-0 right-0 h-96 w-96 rounded-full bg-primary blur-3xl" />
        <div className="absolute bottom-0 left-0 h-96 w-96 rounded-full bg-primary blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-8 pb-6 sm:px-6 sm:pt-10 lg:px-8">
        <div className="mb-6 grid grid-cols-2 gap-x-5 gap-y-6 lg:mb-8 lg:grid-cols-5 lg:gap-10">
          <div className="col-span-2 space-y-3 lg:col-span-2">
            <div className="mb-2 flex items-center">
              <span className="inline-flex rounded-xl bg-white px-3 py-1.5 shadow-lg">
                <img src={logoSrc} alt={appName} className="h-8 w-auto object-contain sm:h-9" />
              </span>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-slate-300 sm:text-sm">
              {footerSettings.description || defaultFooterSettings.description}
            </p>

            <div className="space-y-1.5 pt-1">
              {contactInfo.map((contact, index) => (
                <a
                  key={index}
                  href={contact.link}
                  target={contact.link.startsWith('http') ? '_blank' : undefined}
                  rel={contact.link.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="group flex items-center gap-2.5 text-xs text-slate-300 transition-colors hover:text-white sm:text-sm"
                >
                  <contact.icon className={`h-4 w-4 shrink-0 sm:h-5 sm:w-5 ${contact.color} transition-transform group-hover:scale-110`} />
                  <span>{contact.text}</span>
                  {contact.link.startsWith('http') && (
                    <IoArrowForwardOutline className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                  )}
                </a>
              ))}
            </div>

            {socialLinks.length > 0 && (
              <div className="pt-2">
                <h4 className="mb-2 text-xs font-semibold text-white sm:text-sm">Follow Us</h4>
                <div className="flex items-center gap-2.5">
                  {socialLinks.map(({ icon: Icon, label, href, color }) => (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/10 backdrop-blur-sm transition-all duration-200 hover:scale-110 hover:border-white/20 hover:bg-white/20 ${color}`}
                      aria-label={label}
                    >
                      <Icon className="h-4 w-4" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-white sm:text-base">
              <span className="h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-blue-400 to-cyan-400"></span>
              For General Practitioners
            </h4>
            <ul className="space-y-2">
              {patientLinks.map((link, index) => (
                <li key={index}>
                  <button
                    onClick={link.action}
                    className="group flex cursor-pointer items-center gap-2 text-xs text-slate-300 transition-all duration-200 hover:text-white sm:text-sm"
                  >
                    {link.icon && <link.icon className="h-4 w-4 shrink-0" />}
                    <span>{link.label}</span>
                    <IoArrowForwardOutline className="h-3 w-3 -translate-x-2 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-white sm:text-base">
              <span className="h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-green-400 to-emerald-400"></span>
              For Consultants
            </h4>
            <ul className="space-y-2">
              {doctorLinks.map((link, index) => (
                <li key={index}>
                  <button
                    onClick={link.action}
                    className="group flex w-full cursor-pointer items-center gap-2 text-left text-xs text-slate-300 transition-all duration-200 hover:text-white sm:text-sm"
                  >
                    {link.icon && <link.icon className="h-4 w-4 shrink-0" />}
                    <span className="flex-1">{link.label}</span>
                    <IoArrowForwardOutline className="h-3 w-3 -translate-x-2 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-2 lg:col-span-1">
            <h4 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-white sm:text-base">
              <span className="h-5 w-1 shrink-0 rounded-full bg-gradient-to-b from-purple-400 to-pink-400"></span>
              Support
            </h4>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 lg:grid-cols-1">
              {supportLinks.map((link, index) => (
                <li key={index}>
                  <button
                    onClick={() => {
                      if (link.type) {
                        setLegalModalType(link.type)
                        return
                      }
                      link.action()
                    }}
                    className="group flex cursor-pointer items-center gap-2 text-xs text-slate-300 transition-all duration-200 hover:text-white sm:text-sm"
                  >
                    <IoArrowForwardOutline className="h-3 w-3 -translate-x-2 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                    <span>{link.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-5 border-t border-slate-800/50 pt-5">
          <div className="flex flex-col items-center justify-between gap-2.5 md:flex-row">
            <p className="text-center text-sm text-slate-400 md:text-left">
              &copy; {new Date().getFullYear()} {appName}. All rights reserved.
            </p>
            <div className="flex items-center gap-6 text-sm text-slate-400">
              <button
                type="button"
                onClick={() => setLegalModalType('privacy')}
                className="transition-colors hover:text-white"
              >
                Privacy Policy
              </button>
              <span className="text-slate-600">•</span>
              <button
                type="button"
                onClick={() => setLegalModalType('terms')}
                className="transition-colors hover:text-white"
              >
                Terms of Service
              </button>
            </div>
          </div>
        </div>
      </div>

      {legalModalType && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onClick={() => setLegalModalType(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={legalModalType === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-2xl bg-white text-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-secondary">
                  {legalModalType === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
                </h3>
                <p className="text-xs text-slate-500">Choose your account type to view</p>
              </div>
              <button
                type="button"
                onClick={() => setLegalModalType(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <IoCloseOutline className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2.5 p-5">
              <button
                type="button"
                onClick={() => openLegalPage(legalModalType, 'patient')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left transition hover:border-primary hover:bg-primary/5"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <IoPersonOutline className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">General Practitioner</span>
                    <span className="block text-xs text-slate-500">Referring doctor policies</span>
                  </span>
                </span>
                <IoArrowForwardOutline className="h-4 w-4 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => openLegalPage(legalModalType, 'doctor')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left transition hover:border-secondary hover:bg-secondary/5"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary/10 text-secondary">
                    <FaUserMd className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">Consultant</span>
                    <span className="block text-xs text-slate-500">Consultant &amp; centre policies</span>
                  </span>
                </span>
                <IoArrowForwardOutline className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  )
}

export default WebFooter
