import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  IoChevronDownOutline,
  IoHelpCircleOutline,
  IoLogOutOutline,
  IoPersonOutline,
} from 'react-icons/io5'
import { NAV_ITEMS, ROLE_META, isNavActive } from './navConfig'
import { useBranding } from '../../contexts/BrandingContext'
import { useToast } from '../../contexts/ToastContext'
import BrandLogo from '../BrandLogo'
import NotificationBell from '../NotificationBell'
import RoleSwitcher from '../RoleSwitcher'
import { getPatientProfile } from '../../modules/patient/patient-services/patientService'
import { getDoctorProfile } from '../../modules/doctor/doctor-services/doctorService'
import { getFileUrl } from '../../utils/apiClient'
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen'
import { isCentreSpecialization, isCentreType } from '../../utils/providerTypes'

const initials = (name) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'U'

export const Avatar = ({ name = '', src = '', size = 'h-9 w-9', text = 'text-sm' }) => {
  const resolvedSrc = getFileUrl(src)
  const [imgError, setImgError] = useState(false)

  useEffect(() => {
    setImgError(false)
  }, [resolvedSrc])

  return resolvedSrc && !imgError ? (
    <img
      src={resolvedSrc}
      alt={name}
      onError={() => setImgError(true)}
      className={`${size} shrink-0 rounded-full object-cover ring-2 ring-white`}
    />
  ) : (
    <span className={`${size} ${text} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-secondary to-secondary-light font-bold text-white ring-2 ring-white`}>
      {initials(name)}
    </span>
  )
}

const AppShell = ({ role, children, bare = false }) => {
  const { appName, tagline } = useBranding()
  const toast = useToast()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [profile, setProfile] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const items = NAV_ITEMS[role]
  const meta = ROLE_META[role]

  useEffect(() => {
    if (bare) return
    let active = true
    const loadProfile = () => {
      const load = role === 'patient' ? getPatientProfile() : getDoctorProfile()
      load
        .then((res) => {
          if (!active) return
          const p = role === 'patient' ? res?.data?.patient || res?.data : res?.doctor || res
          setProfile(p || null)
        })
        .catch(() => {})
    }
    loadProfile()
    const onProfileUpdated = (e) => {
      if (e?.detail?.profile && (!e.detail.role || e.detail.role === role)) {
        setProfile(e.detail.profile)
      } else {
        loadProfile()
      }
    }
    window.addEventListener('refnex:profile-updated', onProfileUpdated)
    return () => {
      active = false
      window.removeEventListener('refnex:profile-updated', onProfileUpdated)
    }
  }, [role, bare])

  useEffect(() => { setMenuOpen(false) }, [pathname])

  useEffect(() => {
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const keyboardOpen = useKeyboardOpen()

  if (bare) return children

  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ')
  const isCentreProfile =
    role === 'doctor' &&
    (isCentreType(profile?.providerType) || isCentreSpecialization(profile?.specialization))
  const centreName = (profile?.clinicDetails?.name || '').trim()
  const displayName =
    isCentreProfile && centreName
      ? centreName
      : role === 'doctor' && (!profile?.providerType || profile.providerType === 'consultant_doctor') && fullName
        ? `Dr. ${fullName}`
        : role === 'patient' && fullName
          ? `Dr. ${fullName}`
          : fullName

  const canSwitchRole =
    role === 'doctor' ||
    (role === 'patient' && Boolean(profile) && (profile.registeringAs || 'doctor') === 'doctor')

  const handleLogout = async () => {
    try {
      if (role === 'patient') {
        const { logoutPatient } = await import('../../modules/patient/patient-services/patientService')
        await logoutPatient()
      } else {
        const { logoutDoctor } = await import('../../modules/doctor/doctor-services/doctorService')
        await logoutDoctor()
      }
    } catch {
      if (role === 'patient') (await import('../../modules/patient/patient-services/patientService')).clearPatientTokens()
      else (await import('../../modules/doctor/doctor-services/doctorService')).clearDoctorTokens()
    }
    toast.success('Signed out')
    setTimeout(() => navigate('/doctor/login?force=1', { replace: true }), 300)
  }

  const hideTabBar = false
  const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Header */}
      <header className={`sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/80 ${isAndroid ? 'pt-0' : 'pt-[env(safe-area-inset-top,0px)]'}`}>
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:h-16 sm:px-6 lg:px-8">
          <Link to={meta.home} className="flex shrink-0 items-center gap-2" aria-label={`${appName} home`}>
            <BrandLogo className="h-8 w-8 object-contain sm:h-9 sm:w-9" />
            <span className="text-base font-bold tracking-tight text-secondary sm:text-lg">{appName}</span>
          </Link>

          <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Primary">
            {items.map((item) => {
              const active = isNavActive(item, pathname)
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`relative rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${active ? 'text-primary-dark' : 'text-slate-600 hover:bg-slate-100 hover:text-secondary'}`}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                  {active && <span className="absolute inset-x-3.5 -bottom-[17px] h-0.5 rounded-full bg-primary" />}
                </NavLink>
              )
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {canSwitchRole && <RoleSwitcher currentRole={role} />}
            <NotificationBell />
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2 transition hover:border-primary sm:pr-3"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <Avatar name={fullName || 'User'} src={profile?.profileImage} />
                <span className="hidden max-w-[130px] truncate text-sm font-semibold text-slate-700 sm:block">{displayName || meta.label}</span>
                <IoChevronDownOutline className="hidden h-4 w-4 text-slate-400 sm:block" />
              </button>

              {menuOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="border-b border-slate-100 bg-slate-50 px-4 py-3">
                    <p className="truncate text-sm font-bold text-secondary">{displayName || meta.label}</p>
                    <p className="truncate text-xs text-slate-500">{profile?.email || meta.label}</p>
                  </div>
                  <div className="p-1.5 text-sm">
                    <Link role="menuitem" to={`/${role}/profile`} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 font-medium text-slate-700 hover:bg-slate-50"><IoPersonOutline className="h-4 w-4" /> My profile</Link>
                    <Link role="menuitem" to={meta.support} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 font-medium text-slate-700 hover:bg-slate-50"><IoHelpCircleOutline className="h-4 w-4" /> Help &amp; support</Link>
                    {canSwitchRole && (
                      <div className="px-1.5 py-1.5 md:hidden"><RoleSwitcher currentRole={role} className="w-full justify-center py-2.5 text-sm" /></div>
                    )}
                    <button role="menuitem" onClick={handleLogout} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 font-medium text-red-600 hover:bg-red-50"><IoLogOutOutline className="h-4 w-4" /> Sign out</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Page */}
      <main className={`mx-auto w-full max-w-6xl flex-1 px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 ${hideTabBar ? 'pb-10' : isAndroid ? 'pb-[4.5rem] md:pb-10' : 'pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-10'}`}>
        {children}
      </main>

      {/* Footer (desktop / tablet) */}
      {!keyboardOpen && (
        <footer className="hidden border-t border-slate-200 bg-white md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-slate-500 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-8 w-8 object-contain" />
            <div>
              <p className="font-semibold text-secondary">{appName}</p>
              <p className="text-xs">{tagline}</p>
            </div>
          </div>
          <nav className="flex items-center gap-5" aria-label="Footer">
            <Link to={meta.support} className="hover:text-primary">Help &amp; support</Link>
            <Link to={meta.privacy} className="hover:text-primary">Privacy policy</Link>
            <Link to={meta.terms} className="hover:text-primary">Terms of service</Link>
          </nav>
          <p className="text-xs">&copy; {new Date().getFullYear()} {appName}. All rights reserved.</p>
        </div>
      </footer>
      )}

      {/* Bottom tab bar (mobile) */}
      {!hideTabBar && !keyboardOpen && (
        <nav className={`fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur md:hidden ${isAndroid ? 'pb-0' : 'pb-[env(safe-area-inset-bottom,0px)]'}`} aria-label="Primary">
          <ul className="mx-auto grid max-w-md grid-cols-5">
            {items.map((item) => {
              const active = isNavActive(item, pathname)
              const Icon = active ? item.activeIcon : item.icon
              return (
                <li key={item.to}>
                  <NavLink to={item.to} className="relative flex flex-col items-center gap-0.5 px-1 py-1.5" aria-current={active ? 'page' : undefined}>
                    {active && <span className="absolute inset-x-6 top-0 h-0.5 rounded-b-full bg-primary" />}
                    <Icon className={`h-5 w-5 ${active ? 'text-primary' : 'text-slate-400'}`} aria-hidden="true" />
                    <span className={`text-[11px] font-semibold leading-tight ${active ? 'text-primary-dark' : 'text-slate-500'}`}>{item.label}</span>
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>
      )}
    </div>
  )
}

export default AppShell
