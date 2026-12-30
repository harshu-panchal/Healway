// Patient service utilities for API calls
import { ApiClient, storeTokens, clearTokens } from '../../../utils/apiClient'

// Create patient-specific API client
const apiClient = new ApiClient('patient')

/**
 * Patient signup
 * @param {object} signupData - Signup data
 * @returns {Promise<object>} Response data with patient and tokens
 */
export const signupPatient = async (signupData) => {
  try {
    const response = await apiClient.post('/patients/auth/signup', signupData)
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
 * @param {string} phone - Phone number
 * @returns {Promise<object>} Response data
 */
export const requestLoginOtp = async (phone) => {
  try {
    const response = await apiClient.post('/patients/auth/login/otp', { phone })
    if (!response.success) {
      throw new Error(response.message || 'Failed to request OTP')
    }
    return response.data
  } catch (error) {
    console.error('Error requesting OTP:', error)
    throw error
  }
}

/**
 * Verify OTP and login
 * @param {object} credentials - Login credentials (phone, otp)
 * @returns {Promise<object>} Response data with patient and tokens
 */
export const loginPatient = async (credentials) => {
  try {
    const response = await apiClient.post('/patients/auth/login', credentials)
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
 * Get relevant announcements for the patient
 * @returns {Promise<object>}
 */
export const getAnnouncements = async () => {
  try {
    const response = await apiClient.get('/patients/announcements')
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
 * Store patient tokens after login/signup
 * @param {object} tokens - Tokens object (accessToken, refreshToken)
 * @param {boolean} remember - Whether to use localStorage
 */
export const storePatientTokens = (tokens, remember = true) => {
  storeTokens('patient', tokens, remember)
}

/**
 * Clear patient tokens on logout
 */
export const clearPatientTokens = () => {
  clearTokens('patient')
}

/**
 * Get patient profile
 * @returns {Promise<object>} Patient profile data
 */
export const getPatientProfile = async () => {
  try {
    const response = await apiClient.get('/patients/auth/me')
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch patient profile')
    }
    return response // Return full response for proper success/data handling in component
  } catch (error) {
    console.error('Error fetching patient profile:', error)
    throw error
  }
}

/**
 * Update patient profile
 * @param {object} profileData - Profile data to update
 * @returns {Promise<object>} Updated profile data
 */
export const updatePatientProfile = async (profileData) => {
  try {
    const response = await apiClient.put('/patients/auth/me', profileData)
    if (!response.success) {
      throw new Error(response.message || 'Failed to update patient profile')
    }
    return response // Return full response for proper success/data handling in component
  } catch (error) {
    console.error('Error updating patient profile:', error)
    throw error
  }
}

/**
 * Add or change referring doctor / supporting partner password
 * @param {object} payload - { currentPassword?, newPassword }
 * @returns {Promise<object>}
 */
export const updatePatientPassword = async (payload) => {
  const response = await apiClient.put('/patients/auth/password', payload)
  if (!response.success) {
    throw new Error(response.message || 'Failed to update password')
  }
  return response
}

/**
 * Patient logout
 * @returns {Promise<object>} Response data
 */
export const deletePatientAccount = async (reason) => {
  await apiClient.delete('/patients/auth/me', { reason })
  clearPatientTokens()
}

export const logoutPatient = async () => {
  try {
    // Call backend logout API to blacklist tokens
    await apiClient.post('/patients/auth/logout').catch((error) => {
      // Even if backend call fails, we still clear tokens on frontend
      console.error('Error calling logout API:', error)
    })

    // Clear all tokens from storage
    clearPatientTokens()

    return { success: true, message: 'Logout successful' }
  } catch (error) {
    console.error('Error logging out:', error)
    // Clear tokens even if there's an error
    clearPatientTokens()
    throw error
  }
}













/**
 * Get doctors for discovery
 * @param {object} filters - Filter options (search, specialty, city, state, etc.)
 * @returns {Promise<object>} Doctors data
 */
export const getDiscoveryDoctors = async (filters = {}) => {
  try {
    const response = await apiClient.get('/patients/doctors', filters)
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch doctors')
    }
    return response.data
  } catch (error) {
    console.error('Error fetching doctors:', error)
    throw error
  }
}

/**
 * Get doctors (alias for getDiscoveryDoctors for backward compatibility)
 * @param {object} filters - Filter options (search, specialty, city, state, etc.)
 * @returns {Promise<object>} Doctors data
 */
export const getDoctors = getDiscoveryDoctors


/**
 * Get doctor by ID
 * @param {string} doctorId - Doctor ID
 * @returns {Promise<object>} Doctor data
 */
export const getDoctorById = async (doctorId) => {
  try {
    const response = await apiClient.get(`/patients/doctors/${doctorId}`)
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch doctor details')
    }
    return response.data
  } catch (error) {
    console.error('Error fetching doctor details:', error)
    throw error
  }
}


/**
 * Get specialties
 * @returns {Promise<object>} Specialties data
 */
export const getSpecialties = async () => {
  try {
    const response = await apiClient.get('/patients/doctors/specialties')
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
 * Create support ticket
 * @param {object} ticketData - Support ticket data (subject, message, priority)
 * @returns {Promise<object>} Created ticket data
 */
export const createSupportTicket = async (ticketData) => {
  try {
    const response = await apiClient.post('/patients/support', ticketData)
    return response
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
    const response = await apiClient.get('/patients/support', filters)
    return response
  } catch (error) {
    console.error('Error fetching support tickets:', error)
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

    const response = await apiClient.upload('/patients/upload/profile-image', formData)
    if (!response.success) {
      throw new Error(response.message || 'Failed to upload profile image')
    }
    return response // Return full response for proper success/data handling in component
  } catch (error) {
    console.error('Error uploading profile image:', error)
    throw error
  }
}








/**
 * Get active banners for patient dashboard
 * @returns {Promise<Array>} List of active banners
 */
export const getActiveBanners = async () => {
  try {
    const response = await apiClient.get('/patients/banners')
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch banners')
    }
    return response.data || []
  } catch (error) {
    console.error('Error fetching active banners:', error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// Referrals (General Practitioner side)
// ---------------------------------------------------------------------------

/** Create a referral to a consultant / centre */
export const createReferral = async (referralData) => {
  const response = await apiClient.post('/patients/referrals', referralData)
  if (!response.success) throw new Error(response.message || 'Failed to send referral')
  return response.data
}

/** List referrals made by the logged-in GP: { items, counts, pagination } */
export const getReferrals = async (filters = {}) => {
  const response = await apiClient.get('/patients/referrals', filters)
  if (!response.success) throw new Error(response.message || 'Failed to fetch referrals')
  return response.data
}


export const getReferralById = async (referralId) => {
  const response = await apiClient.get(`/patients/referrals/${referralId}`)
  if (!response.success) throw new Error(response.message || 'Failed to fetch referral')
  return response.data.referral
}

/** Modify a still-pending referral */
export const updateReferral = async (referralId, changes) => {
  const response = await apiClient.patch(`/patients/referrals/${referralId}`, changes)
  if (!response.success) throw new Error(response.message || 'Failed to update referral')
  return response.data
}

/** Cancel a still-pending referral */
export const cancelReferral = async (referralId, reason = '') => {
  const response = await apiClient.patch(`/patients/referrals/${referralId}/cancel`, { reason })
  if (!response.success) throw new Error(response.message || 'Failed to cancel referral')
  return response.data
}

/** Upload a recorded voice note; resolves to its URL */
export const uploadVoiceNote = async (blob) => {
  const ext = (blob.type || '').includes('mp4') ? 'm4a' : (blob.type || '').includes('ogg') ? 'ogg' : 'webm'
  const formData = new FormData()
  formData.append('audio', blob, `voice-note.${ext}`)
  const response = await apiClient.upload('/patients/upload/voice-note', formData)
  if (!response?.success) throw new Error(response?.message || 'Failed to upload voice note')
  return response.data.url
}

/** Upload referral photos; resolves to array of URLs */
export const uploadReferralPhotos = async (files = []) => {
  if (!files.length) return []
  const formData = new FormData()
  files.forEach((file) => formData.append('images', file, file.name || `photo-${Date.now()}.jpg`))
  const response = await apiClient.upload('/patients/upload/referral-photos', formData)
  if (!response?.success) throw new Error(response?.message || 'Failed to upload referral photos')
  return response.data.urls || []
}

// Follow a provider
export const getFollowStatus = async (doctorId) => {
  const response = await apiClient.get(`/patients/doctors/${doctorId}/follow`)
  if (!response.success) throw new Error(response.message || 'Failed to load follow status')
  return response.data
}

export const toggleFollowDoctor = async (doctorId) => {
  const response = await apiClient.post(`/patients/doctors/${doctorId}/follow`)
  if (!response.success) throw new Error(response.message || 'Could not update follow')
  return response.data
}

// Doctors marked as featured by the admin
export const getFeaturedDoctors = async () => {
  const response = await apiClient.get('/patients/doctors/featured')
  if (!response.success) throw new Error(response.message || 'Failed to load featured doctors')
  return response.data
}
