import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'
import { getAuthToken } from './utils/apiClient'
import { savePendingReferralCode } from './utils/appReferral'
import { NotificationProvider } from './contexts/NotificationContext'
import PageLoader from './components/PageLoader'
import ProtectedRoute from './components/ProtectedRoute'
import { initializePushNotifications, setupForegroundNotificationHandler } from './services/pushNotificationService'
import { playNotificationSound } from './utils/notificationSound'

import ScrollToTop from './components/ScrollToTop'

// Shared Components
import AppShell from './components/shell/AppShell'
import AdminNavbar from './modules/admin/admin-components/AdminNavbar'
import WebNavbar from './modules/website/web-components/WebNavbar'
import DoctorApprovalPopup from './modules/doctor/doctor-components/DoctorApprovalPopup'
import ApprovalGate from './modules/doctor/doctor-components/ApprovalGate'

// --- Lazy loaded modules ---

// Patient Pages
const PatientDashboard = lazy(() => import('./modules/patient/patient-pages/PatientDashboard'))
const PatientCategories = lazy(() => import('./modules/patient/patient-pages/PatientCategories'))
const PatientSpecialities = lazy(() => import('./modules/patient/patient-pages/PatientSpecialities'))
const PatientReferPage = lazy(() => import('./modules/patient/patient-pages/PatientReferPage'))
const PatientProviderList = lazy(() => import('./modules/patient/patient-pages/PatientProviderList'))
const PatientProviderDetails = lazy(() => import('./modules/patient/patient-pages/PatientProviderDetails'))
const PatientReferrals = lazy(() => import('./modules/patient/patient-pages/PatientReferrals'))
const DoctorReferrals = lazy(() => import('./modules/doctor/doctor-pages/DoctorReferrals'))
const PatientProfile = lazy(() => import('./modules/patient/patient-pages/PatientProfile'))

const PatientAnnouncements = lazy(() => import('./modules/patient/patient-pages/PatientAnnouncements'))

const PatientSupport = lazy(() => import('./modules/patient/patient-pages/PatientSupport'))


// Doctor Pages
const DoctorDashboard = lazy(() => import('./modules/doctor/doctor-pages/DoctorDashboard'))
const DoctorProfile = lazy(() => import('./modules/doctor/doctor-pages/DoctorProfile'))
const DoctorSupport = lazy(() => import('./modules/doctor/doctor-pages/DoctorSupport'))
const PrivacyPolicy = lazy(() => import('./modules/doctor/doctor-pages/PrivacyPolicy'))
const TermsOfService = lazy(() => import('./modules/doctor/doctor-pages/TermsOfService'))
const MedicalGuidelines = lazy(() => import('./modules/doctor/doctor-pages/MedicalGuidelines'))
const DoctorFAQ = lazy(() => import('./modules/doctor/doctor-pages/DoctorFAQ'))
const HIPAACompliance = lazy(() => import('./modules/doctor/doctor-pages/HIPAACompliance'))
const DataProtection = lazy(() => import('./modules/doctor/doctor-pages/DataProtection'))
const DoctorAnnouncements = lazy(() => import('./modules/doctor/doctor-pages/DoctorAnnouncements'))



// Admin Pages
const AdminLogin = lazy(() => import('./modules/admin/admin-pages/AdminLogin'))
const AdminDashboard = lazy(() => import('./modules/admin/admin-pages/AdminDashboard'))
const AdminUsers = lazy(() => import('./modules/admin/admin-pages/AdminUsers'))
const AdminSupportingPartners = lazy(() => import('./modules/admin/admin-pages/AdminSupportingPartners'))
const AdminUserForm = lazy(() => import('./modules/admin/admin-pages/AdminUserForm'))
const AdminDoctors = lazy(() => import('./modules/admin/admin-pages/AdminDoctors'))
const AdminDoctorsDirectory = lazy(() => import('./modules/admin/admin-pages/AdminDoctorsDirectory'))
const AdminFeaturedDoctors = lazy(() => import('./modules/admin/admin-pages/AdminFeaturedDoctors'))
const AdminDoctorForm = lazy(() => import('./modules/admin/admin-pages/AdminDoctorForm'))
const AdminReferrals = lazy(() => import('./modules/admin/admin-pages/AdminReferrals'))
const AdminDeletedAccounts = lazy(() => import('./modules/admin/admin-pages/AdminDeletedAccounts'))
const AdminRequests = lazy(() => import('./modules/admin/admin-pages/AdminRequests'))
const AdminProfile = lazy(() => import('./modules/admin/admin-pages/AdminProfile'))
const AdminSettings = lazy(() => import('./modules/admin/admin-pages/AdminSettings'))
const AdminLegalContent = lazy(() => import('./modules/admin/admin-pages/AdminLegalContent'))
const AdminSupport = lazy(() => import('./modules/admin/admin-pages/AdminSupport'))
const AdminVerification = lazy(() => import('./modules/admin/admin-pages/AdminVerification'))
const AdminAnnouncements = lazy(() => import('./modules/admin/admin-pages/AdminAnnouncements'))
const AdminBanners = lazy(() => import('./modules/admin/admin-pages/AdminBanners'))
const AdminBranding = lazy(() => import('./modules/admin/admin-pages/AdminBranding'))
const AdminSubscriptions = lazy(() => import('./modules/admin/admin-pages/AdminSubscriptions'))
const DoctorSubscription = lazy(() => import('./modules/doctor/doctor-pages/DoctorSubscription'))
const AdminSpecialization = lazy(() => import('./modules/admin/admin-pages/AdminSpecialization'))
const AdminDirectorySpecialization = lazy(() => import('./modules/admin/admin-pages/AdminDirectorySpecialization'))
const AdminLocationManagement = lazy(() => import('./modules/admin/admin-pages/AdminLocationManagement'))
const AdminServices = lazy(() => import('./modules/admin/admin-pages/AdminServices.jsx'))
const AdminForgotPassword = lazy(() => import('./modules/admin/admin-pages/AdminForgotPassword'))
const AdminVerifyOTP = lazy(() => import('./modules/admin/admin-pages/AdminVerifyOTP'))
const AdminResetPassword = lazy(() => import('./modules/admin/admin-pages/AdminResetPassword'))

// Shared/Website Pages
const NotificationsPage = lazy(() => import('./modules/shared/NotificationsPage'))
const DoctorsDirectory = lazy(() => import('./modules/shared/DoctorsDirectory'))
const LegalContentPage = lazy(() => import('./modules/shared/LegalContentPage'))
const Home = lazy(() => import('./modules/website/web-pages/Home'))
const Specialization = lazy(() => import('./modules/website/web-pages/Specialization'))
const WebOnBoarding = lazy(() => import('./modules/website/web-pages/WebOnBoarding'))

function PatientRoutes() {
  const location = useLocation()
  const isLoginPage = location.pathname === '/patient/login'
  const token = getAuthToken('patient')

  // If not authenticated and not on login page, redirect to patient login
  if (!token && !isLoginPage) {
    return <Navigate to="/doctor/login" replace />
  }

  return (
    <NotificationProvider module="patient">
      <AppShell role="patient" bare={isLoginPage}>
        <Routes>
          <Route path="/" element={
            token ? <ProtectedRoute module="patient"><Navigate to="/patient/dashboard" replace /></ProtectedRoute> : <Navigate to="/doctor/login" replace />
          } />
          {/* Patient login (uses the shared auth page) */}
          <Route path="/login" element={
            <Navigate to="/doctor/login" replace />
          } />
          <Route path="/dashboard" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientDashboard /></ProtectedRoute></Suspense>
          } />
          {/* Specific route must come before general route */}
          <Route path="/refer/:id" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientReferPage /></ProtectedRoute></Suspense>
          } />
          <Route path="/doctors/list" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientProviderList /></ProtectedRoute></Suspense>
          } />
          <Route path="/doctors/:id" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientProviderDetails /></ProtectedRoute></Suspense>
          } />
          <Route path="/doctors" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientCategories /></ProtectedRoute></Suspense>
          } />
          <Route path="/specialities" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientSpecialities /></ProtectedRoute></Suspense>
          } />

          <Route path="/profile" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientProfile /></ProtectedRoute></Suspense>
          } />
          <Route path="/locations" element={<Navigate to="/patient/doctors" replace />} />
          <Route path="/specialties" element={<Navigate to="/patient/doctors" replace />} />
          <Route path="/followed-doctors" element={<Navigate to="/patient/doctors" replace />} />
          <Route path="/upcoming-schedules" element={<Navigate to="/patient/referrals" replace />} />

          <Route path="/referrals" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientReferrals /></ProtectedRoute></Suspense>
          } />
          <Route path="/referrals/:referralId/edit" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientReferPage /></ProtectedRoute></Suspense>
          } />
          {/* Old booking routes now point to referrals */}
          <Route path="/appointments" element={<Navigate to="/patient/referrals" replace />} />
          <Route path="/announcements" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientAnnouncements /></ProtectedRoute></Suspense>
          } />


          <Route path="/support" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><PatientSupport /></ProtectedRoute></Suspense>
          } />
          <Route path="/notifications" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><NotificationsPage /></ProtectedRoute></Suspense>
          } />
          <Route path="/doctors-directory" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="patient"><DoctorsDirectory backTo="/patient/dashboard" /></ProtectedRoute></Suspense>
          } />
          <Route path="*" element={
            token ? <ProtectedRoute module="patient"><Navigate to="/patient/dashboard" replace /></ProtectedRoute> : <Navigate to="/doctor/login" replace />
          } />
        </Routes>
      </AppShell>
    </NotificationProvider>
  )
}

function AdminRoutes() {
  const location = useLocation()
  const isPublicAdminPage = [
    '/admin/login',
    '/admin/forgot-password',
    '/admin/verify-otp',
    '/admin/reset-password'
  ].includes(location.pathname)
  const token = getAuthToken('admin')
  const isAuthenticated = !!token && !isPublicAdminPage

  // If not authenticated and not on a public admin page, force redirect to login
  if (!token && !isPublicAdminPage) {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <NotificationProvider module="admin">
      {isAuthenticated && <AdminNavbar />}
      <main className={isPublicAdminPage ? '' : 'px-4 pb-[calc(6rem+var(--app-safe-bottom))] pt-[calc(7rem+var(--app-safe-top))] sm:px-6 lg:ml-64 transition-all duration-300'}>
        <Routes>
          {/* Public route - Login page */}
          <Route path="/login" element={
            <Suspense fallback={<PageLoader />}><AdminLogin /></Suspense>
          } />

          {/* Protected routes - All require authentication */}
          <Route path="/" element={
            token ? <ProtectedRoute module="admin"><Navigate to="/admin/dashboard" replace /></ProtectedRoute> : <Navigate to="/admin/login" replace />
          } />
          <Route path="/dashboard" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminDashboard /></ProtectedRoute></Suspense>
          } />
          <Route path="/users" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminUsers /></ProtectedRoute></Suspense>
          } />
          <Route path="/users/create" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminUserForm /></ProtectedRoute></Suspense>
          } />
          <Route path="/users/edit/:id" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminUserForm /></ProtectedRoute></Suspense>
          } />
          <Route path="/supporting-partners" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminSupportingPartners /></ProtectedRoute></Suspense>
          } />
          <Route path="/supporting-partners/create" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminUserForm /></ProtectedRoute></Suspense>
          } />
          <Route path="/supporting-partners/edit/:id" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminUserForm /></ProtectedRoute></Suspense>
          } />
          <Route path="/doctors" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminDoctors /></ProtectedRoute></Suspense>
          } />
          <Route path="/doctors-directory" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminDoctorsDirectory /></ProtectedRoute></Suspense>
          } />
          <Route path="/featured-doctors" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminFeaturedDoctors /></ProtectedRoute></Suspense>
          } />
          <Route path="/doctors/create" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminDoctorForm /></ProtectedRoute></Suspense>
          } />
          <Route path="/doctors/edit/:id" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminDoctorForm /></ProtectedRoute></Suspense>
          } />
          <Route path="/specialization" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminSpecialization /></ProtectedRoute></Suspense>
          } />
          <Route path="/directory-specialization" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminDirectorySpecialization /></ProtectedRoute></Suspense>
          } />
          <Route path="/locations" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminLocationManagement /></ProtectedRoute></Suspense>
          } />
          <Route path="/services" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminServices /></ProtectedRoute></Suspense>
          } />
          <Route path="/verification" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminVerification /></ProtectedRoute></Suspense>
          } />
          <Route path="/announcements" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminAnnouncements /></ProtectedRoute></Suspense>
          } />
          <Route path="/banners" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminBanners /></ProtectedRoute></Suspense>
          } />
          <Route path="/branding" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminBranding /></ProtectedRoute></Suspense>
          } />
          <Route path="/referrals" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminReferrals /></ProtectedRoute></Suspense>
          } />
          <Route path="/deleted-accounts" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminDeletedAccounts /></ProtectedRoute></Suspense>
          } />
          <Route path="/subscriptions" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminSubscriptions /></ProtectedRoute></Suspense>
          } />
          <Route path="/profile" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminProfile /></ProtectedRoute></Suspense>
          } />
          <Route path="/support" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminSupport /></ProtectedRoute></Suspense>
          } />
          <Route path="/settings" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminSettings /></ProtectedRoute></Suspense>
          } />
          <Route path="/legal-content" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><AdminLegalContent /></ProtectedRoute></Suspense>
          } />
          <Route path="/notifications" element={
            <Suspense fallback={<PageLoader />}><ProtectedRoute module="admin"><NotificationsPage /></ProtectedRoute></Suspense>
          } />

          {/* Public Password Reset Routes */}
          <Route path="/forgot-password" element={
            <Suspense fallback={<PageLoader />}><AdminForgotPassword /></Suspense>
          } />
          <Route path="/verify-otp" element={
            <Suspense fallback={<PageLoader />}><AdminVerifyOTP /></Suspense>
          } />
          <Route path="/reset-password" element={
            <Suspense fallback={<PageLoader />}><AdminResetPassword /></Suspense>
          } />

          {/* Catch-all - redirect to login if not authenticated */}
          <Route path="*" element={
            token ? <ProtectedRoute module="admin"><Navigate to="/admin/dashboard" replace /></ProtectedRoute> : <Navigate to="/admin/login" replace />
          } />
        </Routes>
      </main>
    </NotificationProvider>
  )
}

function DoctorRoutes() {
  const location = useLocation()
  const forceLogin = new URLSearchParams(location.search).get('force') === '1'
  const isPublicDoctorPage = [
    '/doctor/login',
    '/doctor/signup',
    '/doctor/terms-of-service',
    '/doctor/privacy-policy',
  ].includes(location.pathname)
  const doctorToken = getAuthToken('doctor')
  const patientToken = getAuthToken('patient')

  // If already authenticated and on login page, redirect to the right dashboard
  if (!forceLogin && location.pathname === '/doctor/login') {
    if (doctorToken) return <Navigate to="/doctor/dashboard" replace />
    if (patientToken) return <Navigate to="/patient/dashboard" replace />
  }

  // If already authenticated as a doctor and on signup page, redirect to dashboard
  if (!forceLogin && location.pathname === '/doctor/signup' && doctorToken) {
    return <Navigate to="/doctor/dashboard" replace />
  }

  return (
    <NotificationProvider module="doctor">
      {/* Approval Popup */}
      {!isPublicDoctorPage && <DoctorApprovalPopup />}

      <AppShell role="doctor" bare={isPublicDoctorPage}>
        <div className="w-full">
          <Routes>
            <Route
              path="/"
              element={
                doctorToken ? (
                  <ProtectedRoute module="doctor">
                    <Navigate to="/doctor/dashboard" replace />
                  </ProtectedRoute>
                ) : (
                  <Navigate to="/doctor/login" replace />
                )
              }
            />
            <Route path="/login" element={
              <Suspense fallback={<PageLoader />}><WebOnBoarding mode="login" /></Suspense>
            } />
            <Route path="/signup" element={
              <Suspense fallback={<PageLoader />}><WebOnBoarding mode="signup" role="doctor" /></Suspense>
            } />
            <Route
              path="/dashboard"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <ApprovalGate><DoctorDashboard /></ApprovalGate>
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/referrals"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <ApprovalGate><DoctorReferrals /></ApprovalGate>
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/subscription"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <DoctorSubscription />
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route path="/appointments" element={<Navigate to="/doctor/referrals" replace />} />
            <Route path="/consultations" element={<Navigate to="/doctor/referrals" replace />} />
            <Route path="/consultations/*" element={<Navigate to="/doctor/referrals" replace />} />
            <Route path="/patients" element={<Navigate to="/doctor/referrals" replace />} />
            <Route path="/patients/*" element={<Navigate to="/doctor/referrals" replace />} />
            <Route
              path="/profile"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <DoctorProfile />
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/support"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <DoctorSupport />
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/announcements"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <ApprovalGate><DoctorAnnouncements /></ApprovalGate>
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/notifications"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <NotificationsPage />
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/doctors-directory"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <DoctorsDirectory backTo="/doctor/dashboard" />
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/faq"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <DoctorFAQ />
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/privacy-policy"
              element={
                <Suspense fallback={<PageLoader />}>
                  <PrivacyPolicy role="doctor" />
                </Suspense>
              }
            />
            <Route
              path="/terms-of-service"
              element={
                <Suspense fallback={<PageLoader />}>
                  <TermsOfService role="doctor" />
                </Suspense>
              }
            />
            <Route
              path="/medical-guidelines"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <MedicalGuidelines />
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/hipaa-compliance"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <HIPAACompliance />
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="/data-protection"
              element={
                <Suspense fallback={<PageLoader />}>
                  <ProtectedRoute module="doctor">
                    <DataProtection />
                  </ProtectedRoute>
                </Suspense>
              }
            />
            <Route
              path="*"
              element={
                <Navigate to={doctorToken ? "/doctor/dashboard" : "/doctor/login"} replace />
              }
            />
          </Routes>
        </div>
      </AppShell>
    </NotificationProvider>
  )
}







function WebsiteRoutes() {
  return (
    <>
      <WebNavbar />
      <main>
        <Routes>
          <Route path="/" element={
            <Suspense fallback={<PageLoader />}><Home /></Suspense>
          } />
        </Routes>
      </main>
    </>
  )
}

function DefaultRedirect() {
  const patientToken = getAuthToken('patient')
  const doctorToken = getAuthToken('doctor')

  const adminToken = getAuthToken('admin')

  // If authenticated, redirect to respective dashboard
  if (patientToken) {
    return <Navigate to="/patient/dashboard" replace />
  }
  if (doctorToken) {
    return <Navigate to="/doctor/dashboard" replace />
  }

  if (adminToken) {
    return <Navigate to="/admin/dashboard" replace />
  }

  const isStandaloneApp =
    typeof window !== 'undefined' &&
    (
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator.standalone === true
    )

  // On installed/mobile app launches, default to patient login.
  // Keep the public website landing page unchanged for browser visits.
  if (isStandaloneApp) {
    return <Navigate to="/doctor/login" replace />
  }

  // Default to landing page for unauthenticated browser users
  return (
    <>
      <WebNavbar />
      <main>
        <Suspense fallback={<PageLoader />}>
          <Home />
        </Suspense>
      </main>
    </>
  )
}

function ReferralQueryCapture() {
  const location = useLocation()
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const ref = params.get('ref') || params.get('referral')
    if (ref) {
      savePendingReferralCode(ref)
    }
  }, [location.search])
  return null
}

function ReferralJoinRedirect() {
  const { code } = useParams()
  useEffect(() => {
    if (code) savePendingReferralCode(code)
  }, [code])
  return <Navigate to={`/onboarding?ref=${encodeURIComponent(code || '')}`} replace />
}

function App() {
  useEffect(() => {
    // Initialize push notifications: register service worker on app load
    initializePushNotifications()

    // Handle foreground push notifications (app is open)
    setupForegroundNotificationHandler(() => {
      playNotificationSound()
    })
  }, [])

  return (
      <Router>
        <ReferralQueryCapture />
        <ScrollToTop />
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <Routes>
            {/* Patient Routes */}
            <Route path="/patient/*" element={<PatientRoutes />} />

            {/* Doctor Routes */}
            <Route path="/doctor/*" element={<DoctorRoutes />} />






            {/* Admin Routes */}
            <Route path="/admin/*" element={<AdminRoutes />} />

            {/* Website Routes - Landing Page */}
            <Route path="/website/*" element={<WebsiteRoutes />} />

            {/* Onboarding Route - No Navbar */}
            <Route path="/specializations" element={
              <Suspense fallback={<PageLoader />}><Specialization /></Suspense>
            } />
            <Route path="/onboarding" element={
              <Suspense fallback={<PageLoader />}><WebOnBoarding /></Suspense>
            } />
            <Route path="/doctors-directory" element={
              <>
                <WebNavbar />
                <main className="px-4 pt-24 pb-12 sm:px-6 lg:px-8">
                  <Suspense fallback={<PageLoader />}><DoctorsDirectory backTo="/" /></Suspense>
                </main>
              </>
            } />
            <Route path="/join/:code" element={<ReferralJoinRedirect />} />
            <Route path="/r/:code" element={<ReferralJoinRedirect />} />

          {/* Public legal pages used by signup flows */}
          <Route path="/terms" element={
            <Suspense fallback={<PageLoader />}><TermsOfService role="patient" /></Suspense>
          } />
          <Route path="/privacy" element={
            <Suspense fallback={<PageLoader />}><PrivacyPolicy role="patient" /></Suspense>
          } />
          <Route path="/contact-us" element={
            <Suspense fallback={<PageLoader />}><LegalContentPage type="contact-us" /></Suspense>
          } />
          <Route path="/faq" element={
            <Suspense fallback={<PageLoader />}><LegalContentPage type="faq" /></Suspense>
          } />
          <Route path="/help-center" element={
            <Suspense fallback={<PageLoader />}><LegalContentPage type="help-center" /></Suspense>
          } />
          <Route path="/login" element={<Navigate to="/doctor/login" replace />} />

          {/* Default route - show landing page or redirect if authenticated */}
          <Route path="/" element={<DefaultRedirect />} />
        </Routes>
        </div>
        <ToastContainer
          position="top-right"
          autoClose={3000}
          hideProgressBar={false}
          newestOnTop={true}
          closeOnClick
          rtl={false}
          pauseOnFocusLoss
          draggable
          pauseOnHover
          theme="light"
          limit={1}
        />
      </Router>
  )
}

export default App


