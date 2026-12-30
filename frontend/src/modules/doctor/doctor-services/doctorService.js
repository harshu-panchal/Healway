// Doctor service utilities for API calls
import { ApiClient, storeTokens, clearTokens, getRefreshToken } from '../../../utils/apiClient'

// Create doctor-specific API client
const apiClient = new ApiClient('doctor')

/**
 * Doctor signup
 * @param {object} signupData - Signup data
 * @returns {Promise<object>} Response data with doctor
 */
export const signupDoctor = async (signupData) => {
  try {
    const response = await apiClient.post('/doctors/auth/signup', signupData)
    if (!response.success) {
      throw new Error(response.message || 'Signup failed')
    }
    return response.data
  } catch (error) {
    console.error('Error signing up:', error)
    throw error
  }
}

/**
 * Request login OTP
 * @param {string|object} phoneOrPayload - Phone number or { phone, email }
 * @returns {Promise<object>} Response data
 */
export const requestLoginOtp = async (phoneOrPayload) => {
  try {
    const payload = typeof phoneOrPayload === 'string' ? { phone: phoneOrPayload } : phoneOrPayload
    const response = await apiClient.post('/doctors/auth/login/otp', payload)
    if (!response.success) {
      throw new Error(response.message || 'Failed to request OTP')
    }
    return response;
  } catch (error) {
    console.error('Error requesting OTP:', error)
    throw error
  }
}

/**
 * Verify OTP and login
 * @param {object} credentials - Login credentials (phone, otp)
 * @returns {Promise<object>} Response data with doctor and tokens
 */
export const loginDoctor = async (credentials) => {
  try {
    const response = await apiClient.post('/doctors/auth/login', credentials)
    if (!response.success) {
      throw new Error(response.message || 'Login failed')
    }
    return response.data
  } catch (error) {
    console.error('Error logging in:', error)
    throw error
  }
}


/**
 * Get current doctor's announcements
 * @returns {Promise<object>}
 */
export const getMyAnnouncements = async () => {
  try {
    const response = await apiClient.get('/doctors/announcements')
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch announcements')
    }
    return response.data
  } catch (error) {
    console.error('Error fetching announcements:', error)
    throw error
  }
}



/**
 * Store doctor tokens after login
 * @param {object} tokens - Tokens object (accessToken, refreshToken)
 * @param {boolean} remember - Whether to use localStorage
 */
export const storeDoctorTokens = (tokens, remember = true) => {
  storeTokens('doctor', tokens, remember)
}

/**
 * Clear doctor tokens on logout
 */
export const clearDoctorTokens = () => {
  clearTokens('doctor')
}

/**
 * Get doctor profile
 * @returns {Promise<object>} Doctor profile data
 */
export const getDoctorProfile = async () => {
  try {
    const response = await apiClient.get('/doctors/auth/me')
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch profile')
    }
    return response.data
  } catch (error) {
    console.error('Error fetching doctor profile:', error)
    throw error
  }
}

/**
 * Update doctor profile
 * @param {object} profileData - Profile data to update
 * @returns {Promise<object>} Updated profile data
 */
export const updateDoctorProfile = async (profileData) => {
  try {
    const response = await apiClient.put('/doctors/auth/me', profileData)
    if (!response.success) {
      throw new Error(response.message || 'Failed to update profile')
    }
    return response.data
  } catch (error) {
    console.error('Error updating doctor profile:', error)
    throw error
  }
}

/**
 * Add or change doctor password
 * @param {object} payload - { currentPassword?, newPassword }
 * @returns {Promise<object>}
 */
export const updateDoctorPassword = async (payload) => {
  const response = await apiClient.put('/doctors/auth/password', payload)
  if (!response.success) {
    throw new Error(response.message || 'Failed to update password')
  }
  return response
}

/**
 * Doctor logout
 * @returns {Promise<object>} Response data
 */
export const deleteDoctorAccount = async (reason) => {
  await apiClient.delete('/doctors/auth/me', { reason })
  clearDoctorTokens()
}

export const logoutDoctor = async () => {
  try {
    // Get refresh token before clearing
    const refreshToken = getRefreshToken('doctor')

    // Call backend logout API to blacklist tokens
    await apiClient.post('/doctors/auth/logout', {
      refreshToken: refreshToken || null
    }).catch((error) => {
      // Even if backend call fails, we still clear tokens on frontend
      console.error('Error calling logout API:', error)
    })

    // Clear all tokens from storage
    clearDoctorTokens()

    return { success: true, message: 'Logout successful' }
  } catch (error) {
    console.error('Error logging out:', error)
    // Clear tokens even if there's an error
    clearDoctorTokens()
    throw error
  }
}
























/**
 * Create support ticket
 * @param {object} ticketData - Support ticket data (subject, message, priority)
 * @returns {Promise<object>} Created ticket data
 */
export const createSupportTicket = async (ticketData) => {
  try {
    const response = await apiClient.post('/doctors/support', ticketData)
    if (!response.success) {
      throw new Error(response.message || 'Failed to create support ticket')
    }
    return response.data
  } catch (error) {
    console.error('Error creating support ticket:', error)
    throw error
  }
}

/**
 * Get support tickets
 * @param {object} filters - Optional filters (status, page, limit)
 * @returns {Promise<object>} Support tickets data
 */
export const getSupportTickets = async (filters = {}) => {
  try {
    const response = await apiClient.get('/doctors/support', filters)
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch support tickets')
    }
    return response.data
  } catch (error) {
    console.error('Error fetching support tickets:', error)
    throw error
  }
}

/**
 * Get support history
 * @param {object} filters - Optional filters (page, limit)
 * @returns {Promise<object>} Support history data
 */
export const getSupportHistory = async (filters = {}) => {
  try {
    const response = await apiClient.get('/doctors/support/history', filters)
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch support history')
    }
    return response.data
  } catch (error) {
    console.error('Error fetching support history:', error)
    throw error
  }
}

/**
 * Upload profile image
 * @param {File} file - Image file
 * @returns {Promise<object>} Response data with URL
 */
export const uploadProfileImage = async (file) => {
  try {
    const formData = new FormData()
    formData.append('image', file)

    const response = await apiClient.upload('/doctors/upload/profile-image', formData)
    if (!response.success) {
      throw new Error(response.message || 'Failed to upload profile image')
    }
    return response.data
  } catch (error) {
    console.error('Error uploading profile image:', error)
    throw error
  }
}

/**
 * Upload announcement image
 * @param {File} file - Image file
 * @returns {Promise<object>} Response data with URL
 */
export const uploadAnnouncementImage = async (file) => {
  try {
    const formData = new FormData()
    formData.append('image', file)

    const response = await apiClient.upload('/doctors/upload/announcement-image', formData)
    if (!response.success) {
      throw new Error(response.message || 'Failed to upload announcement image')
    }
    return response;
  } catch (error) {
    console.error('Error uploading announcement image:', error)
    throw error
  }
}

/**
 * Upload digital signature
 * @param {File} file - Image file
 * @returns {Promise<object>} Response data with URL
 */
export const uploadSignature = async (file) => {
  try {
    const formData = new FormData()
    formData.append('image', file)

    const response = await apiClient.upload('/doctors/upload/signature', formData)
    if (!response.success) {
      throw new Error(response.message || 'Failed to upload signature')
    }
    return response.data
  } catch (error) {
    console.error('Error uploading signature:', error)
    throw error
  }
}






/**
 * Get all active specialties
 * @returns {Promise<object>}
 */
export const getSpecialties = async () => {
  try {
    const response = await apiClient.get('/specialties')
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch specialties')
    }
    return response.data
  } catch (error) {
    console.error('Error fetching specialties:', error)
    throw error
  }
}

/**
 * Get all active services
 * @returns {Promise<object>}
 */
export const getServices = async () => {
  try {
    const response = await apiClient.get('/services')
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch services')
    }
    return response.data
  } catch (error) {
    console.error('Error fetching services:', error)
    throw error
  }
}

// ============== SLOT MANAGEMENT ==============











// ============== PATIENT AUTH (Unified Login) ==============

// Create a separate patient API client for patient auth calls
const patientApiClient = new ApiClient('patient')

/**
 * Patient signup (called from unified login page)
 * @param {object} signupData - Patient signup data
 * @returns {Promise<object>} Response data with patient
 */
export const signupPatientFromDoctor = async (signupData) => {
  try {
    const response = await patientApiClient.post('/patients/auth/signup', signupData)
    if (!response.success) {
      throw new Error(response.message || 'Signup failed')
    }
    return response.data
  } catch (error) {
    console.error('Error signing up patient:', error)
    throw error
  }
}

/**
 * Request patient login OTP (called from unified login page)
 * @param {string|object} phoneOrPayload - Phone number or { phone, email }
 * @returns {Promise<object>} Response data
 */
export const requestPatientLoginOtp = async (phoneOrPayload) => {
  try {
    const payload = typeof phoneOrPayload === 'string' ? { phone: phoneOrPayload } : phoneOrPayload
    const response = await patientApiClient.post('/patients/auth/login/otp', payload)
    if (!response.success) {
      throw new Error(response.message || 'Failed to request OTP')
    }
    return response
  } catch (error) {
    console.error('Error requesting patient OTP:', error)
    throw error
  }
}

/**
 * Verify patient OTP and login (called from unified login page)
 * @param {object} credentials - Login credentials (phone, otp)
 * @returns {Promise<object>} Response data with patient and tokens
 */
export const loginPatientFromDoctor = async (credentials) => {
  try {
    const response = await patientApiClient.post('/patients/auth/login', credentials)
    if (!response.success) {
      throw new Error(response.message || 'Login failed')
    }
    return response.data
  } catch (error) {
    console.error('Error logging in patient:', error)
    throw error
  }
}

/**
 * Store patient tokens after login (called from unified login page)
 * @param {object} tokens - Tokens object (accessToken, refreshToken)
 * @param {boolean} remember - Whether to use localStorage
 */
export const storePatientTokensFromDoctor = (tokens, remember = true) => {
  storeTokens('patient', tokens, remember)
}

/**
 * Get states list
 * @returns {Promise<Array>}
 */
export const getStates = async () => {
  try {
    const response = await apiClient.get('/location/state')
    return response.data
  } catch (error) {
    console.error('Error fetching states:', error)
    throw error
  }
}

/**
 * Get cities by state
 * @param {string} stateId
 * @returns {Promise<object>}
 */
export const getCitiesByState = async (stateId) => {
  try {
    const response = await apiClient.get(`/location/city/${stateId}`)
    return response.data
  } catch (error) {
    console.error('Error fetching cities:', error)
    throw error
  }
}

/**
 * Test doctor push notifications
 * @returns {Promise<object>}
 */
export const testPushNotification = async () => {
  try {
    const response = await apiClient.post('/doctors/fcm-tokens/test')
    return response
  } catch (error) {
    console.error('Error testing push notification:', error)
    throw error
  }
}


// ---------------------------------------------------------------------------
// Referrals (Consultant / centre side)
// ---------------------------------------------------------------------------

/** Incoming referrals: { items, counts, pagination } */
export const getDoctorReferrals = async (filters = {}) => {
  const response = await apiClient.get('/doctors/referrals', filters)
  if (!response.success) throw new Error(response.message || 'Failed to fetch referrals')
  return response.data
}

/** Move a referral forward (accepted / visited / completed / cancelled) */
export const updateReferralStatus = async (referralId, status, note = '') => {
  const response = await apiClient.patch(`/doctors/referrals/${referralId}/status`, { status, note })
  if (!response.success) throw new Error(response.message || 'Failed to update status')
  return response.data
}

// ---------------------------------------------------------------------------
// Subscription (plans required to receive referrals)
// ---------------------------------------------------------------------------

/** Plans, durations, GST, current status and history */
export const getSubscriptionOverview = async () => {
  const response = await apiClient.get('/doctors/subscription')
  if (!response.success) throw new Error(response.message || 'Failed to load plans')
  return response.data
}

/** Create a payment order for a plan + duration */
export const createSubscriptionCheckout = async (planId, durationKey) => {
  const response = await apiClient.post('/doctors/subscription/checkout', { planId, durationKey })
  if (!response.success) throw new Error(response.message || 'Could not start payment')
  return response.data
}

export const verifySubscriptionPayment = async (payload) => {
  const response = await apiClient.post('/doctors/subscription/verify', payload)
  if (!response.success) throw new Error(response.message || 'Payment verification failed')
  return response.data
}
