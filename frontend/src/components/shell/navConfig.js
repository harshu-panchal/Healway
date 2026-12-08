import {
  IoHomeOutline, IoHome,
  IoPeopleOutline, IoPeople,
  IoDocumentTextOutline, IoDocumentText,
  IoMegaphoneOutline, IoMegaphone,
  IoPersonOutline, IoPerson,
  IoRibbonOutline, IoRibbon,
} from 'react-icons/io5'

// Primary navigation per role. The same list drives the desktop header and the mobile bottom tab bar.
export const NAV_ITEMS = {
  patient: [
    { to: '/patient/dashboard', label: 'Home', icon: IoHomeOutline, activeIcon: IoHome },
    { to: '/patient/doctors', label: 'Refer', icon: IoPeopleOutline, activeIcon: IoPeople, match: ['/patient/doctors'] },
    { to: '/patient/referrals', label: 'Referrals', icon: IoDocumentTextOutline, activeIcon: IoDocumentText },
    { to: '/patient/announcements', label: 'Updates', icon: IoMegaphoneOutline, activeIcon: IoMegaphone },
    { to: '/patient/profile', label: 'Profile', icon: IoPersonOutline, activeIcon: IoPerson },
  ],
  doctor: [
    { to: '/doctor/dashboard', label: 'Home', icon: IoHomeOutline, activeIcon: IoHome },
    { to: '/doctor/referrals', label: 'Referrals', icon: IoDocumentTextOutline, activeIcon: IoDocumentText },
    { to: '/doctor/subscription', label: 'Plan', icon: IoRibbonOutline, activeIcon: IoRibbon },
    { to: '/doctor/announcements', label: 'Updates', icon: IoMegaphoneOutline, activeIcon: IoMegaphone },
    { to: '/doctor/profile', label: 'Profile', icon: IoPersonOutline, activeIcon: IoPerson },
  ],
}

export const ROLE_META = {
  patient: { label: 'General Practitioner', home: '/patient/dashboard', support: '/patient/support', privacy: '/privacy', terms: '/terms' },
  doctor: { label: 'Consultant', home: '/doctor/dashboard', support: '/doctor/support', privacy: '/doctor/privacy-policy', terms: '/doctor/terms-of-service' },
}

export const isNavActive = (item, pathname) => {
  const bases = item.match || [item.to]
  return bases.some((b) => pathname === b || pathname.startsWith(`${b}/`))
}
