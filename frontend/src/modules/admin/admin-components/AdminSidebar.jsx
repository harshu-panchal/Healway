import { useCallback, useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { IoLogOutOutline, IoBarChartOutline, IoCloseOutline, IoImageOutline } from 'react-icons/io5'
import {
  IoPeopleOutline,
  IoBriefcaseOutline,
  IoShieldCheckmarkOutline,
  IoHelpCircleOutline,
  IoMegaphoneOutline,
  IoDocumentTextOutline,
  IoLocationOutline,
  IoStarOutline,
} from 'react-icons/io5'
import { TbStethoscope } from 'react-icons/tb'
import BrandLogo from '../../../components/BrandLogo'
import { getSupportTickets } from '../admin-services/adminService'
import { initSocket } from '../../../utils/socketClient'

const sidebarNavItems = [
  { id: 'overview', label: 'Overview', to: '/admin/dashboard', Icon: IoBarChartOutline },
  { id: 'verification', label: 'Verification', to: '/admin/verification', Icon: IoShieldCheckmarkOutline },
  { id: 'doctors-directory', label: 'All Doctors Directory', to: '/admin/doctors-directory', Icon: IoPeopleOutline },
  { id: 'doctors', label: 'Consultant Doctors', to: '/admin/doctors', Icon: TbStethoscope },
  { id: 'featured-doctors', label: 'Featured Doctors', to: '/admin/featured-doctors', Icon: IoStarOutline },
  { id: 'patients', label: 'Referring Doctors', to: '/admin/users', Icon: IoPeopleOutline },
  { id: 'supporting-partners', label: 'Supporting Partners', to: '/admin/supporting-partners', Icon: IoBriefcaseOutline },
  { id: 'referrals', label: 'Referrals', to: '/admin/referrals', Icon: IoDocumentTextOutline },
  { id: 'specialization', label: 'Specialization', to: '/admin/specialization', Icon: IoPeopleOutline },
  { id: 'directory-specialization', label: 'Directory Specialization', to: '/admin/directory-specialization', Icon: IoDocumentTextOutline },
  { id: 'locations', label: 'Location Management', to: '/admin/locations', Icon: IoLocationOutline },
  { id: 'service', label: 'Services', to: '/admin/services', Icon: IoMegaphoneOutline },
  { id: 'announcements', label: 'Announcements', to: '/admin/announcements', Icon: IoMegaphoneOutline },
  { id: 'branding', label: 'Branding', to: '/admin/branding', Icon: IoImageOutline },
  { id: 'subscriptions', label: 'Subscriptions', to: '/admin/subscriptions', Icon: IoDocumentTextOutline },
  { id: 'banners', label: 'Banners', to: '/admin/banners', Icon: IoImageOutline },
  { id: 'legal-content', label: 'Legal Content', to: '/admin/legal-content', Icon: IoDocumentTextOutline },
  { id: 'support', label: 'Support', to: '/admin/support', Icon: IoHelpCircleOutline },
  { id: 'deleted-accounts', label: 'Deleted Accounts', to: '/admin/deleted-accounts', Icon: IoPeopleOutline },
]

const AdminSidebar = ({ isOpen, onClose, onLogout }) => {
  const location = useLocation()
  const isLoginPage = location.pathname === '/admin/login'
  const [openSupportCount, setOpenSupportCount] = useState(0)

  const refreshSupportCount = useCallback(async () => {
    if (isLoginPage) return
    try {
      const response = await getSupportTickets({ status: 'open', page: 1, limit: 1 })
      if (response?.success) {
        setOpenSupportCount(response?.data?.pagination?.total || 0)
      }
    } catch {
      // Ignore transient errors when polling/refreshing badge count
    }
  }, [isLoginPage])

  useEffect(() => {
    if (isLoginPage) return
    refreshSupportCount()

    const onSupportUpdated = () => refreshSupportCount()
    window.addEventListener('refnex:support-updated', onSupportUpdated)

    let socket = null
    try {
      socket = initSocket('admin')
      if (socket) {
        socket.on('support:ticket:created', onSupportUpdated)
        socket.on('support:ticket:status:updated', onSupportUpdated)
        socket.on('support:ticket:responded', onSupportUpdated)
      }
    } catch {
      // Ignore socket initialization errors
    }

    return () => {
      window.removeEventListener('refnex:support-updated', onSupportUpdated)
      if (socket) {
        socket.off('support:ticket:created', onSupportUpdated)
        socket.off('support:ticket:status:updated', onSupportUpdated)
        socket.off('support:ticket:responded', onSupportUpdated)
      }
    }
  }, [isLoginPage, refreshSupportCount])

  if (isLoginPage) {
    return null
  }

  // Overlay for mobile
  const overlayClasses = `fixed inset-0 z-40 bg-slate-900/50 transition-opacity duration-300 lg:hidden ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
    }`

  // Sidebar classes - hidden on mobile by default, visible on lg screens
  const sidebarClasses = `fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-secondary text-white transition-transform duration-300 ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
    }`

  return (
    <>
      {/* Overlay for mobile */}
      <div
        className={overlayClasses}
        onClick={onClose}
        aria-hidden={!isOpen}
        role="presentation"
      />

      {/* Sidebar */}
      <aside
        className={sidebarClasses}
        aria-hidden={isLoginPage}
      >
        {/* Header - Fixed at top */}
        <div className="flex-shrink-0 flex items-center justify-between px-6 py-6 border-b border-white/20">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1.5">
              <BrandLogo alt="RefNex logo" className="h-full w-full object-contain" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-white">RefNex</h1>
              <p className="text-sm text-white/70">Admin Dashboard</p>
            </div>
          </div>
          {/* Close button for mobile */}
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
            aria-label="Close menu"
          >
            <IoCloseOutline className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation - Scrollable */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden space-y-1 px-3 py-4 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent hover:scrollbar-thumb-white/30">
          {sidebarNavItems.map(({ id, label, to, Icon }) => {
            const isActive = location.pathname === to || (id === 'overview' && location.pathname === '/admin/dashboard')
            return (
              <NavLink
                key={id}
                to={to}
                onClick={onClose}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors ${isActive
                  ? 'bg-primary text-white shadow'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
              >
                {Icon && <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />}
                <span className="flex-1">{label}</span>
                {id === 'support' && openSupportCount > 0 && (
                  <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                    {openSupportCount > 99 ? '99+' : openSupportCount}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Logout - Fixed at bottom */}
        <div className="flex-shrink-0 border-t border-white/20 px-3 py-4">
          <button
            type="button"
            onClick={() => {
              onClose?.()
              onLogout?.()
            }}
            className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <IoLogOutOutline className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default AdminSidebar
