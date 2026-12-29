import apiClient, { storeTokens, clearTokens } from '../../../utils/apiClient'

// Cache for admin settings to reduce redundant API calls
let settingsCache = null

/**
 * Admin login
 * @param {object} credentials - Login credentials (email, password)
 * @returns {Promise<object>} Response data with admin and tokens
 */
export const loginAdmin = async (credentials) => {
  try {
    const response = await apiClient.post('/admin/auth/login', credentials)
    return response
  } catch (error) {
    console.error('Error logging in:', error)
    throw error
  }
}

/**
 * Get all announcements for admin
 * @returns {Promise<object>}
 */
export const getAllAnnouncements = async () => {
  try {
    const response = await apiClient.get('/admin/announcements')
    return response;
  } catch (error) {
    console.error('Error fetching announcements:', error)
    throw error
  }
}

/**
 * Create a global admin announcement
 * @param {object} announcementData
 * @returns {Promise<object>}
 */
export const createAdminAnnouncement = async (announcementData) => {
  try {
    const response = await apiClient.post('/admin/announcements', announcementData)
    return response.data
  } catch (error) {
    console.error('Error creating announcement:', error)
    throw error
  }
}

/**
 * Update any announcement
 * @param {string} id
 * @param {object} announcementData
 * @returns {Promise<object>}
 */
export const updateAdminAnnouncement = async (id, announcementData) => {
  try {
    const response = await apiClient.patch(`/admin/announcements/${id}`, announcementData)
    return response.data
  } catch (error) {
    console.error('Error updating announcement:', error)
    throw error
  }
}


/**
 * Delete any announcement
 * @param {string} id
 * @returns {Promise<object>}
 */
export const deleteAdminAnnouncement = async (id) => {
  try {
    const response = await apiClient.delete(`/admin/announcements/${id}`)
    return response.data
  } catch (error) {
    console.error('Error deleting announcement:', error)
    throw error
  }
}

/**
 * Get announcement metrics
 * @returns {Promise<object>}
 */
export const getAnnouncementMetrics = async () => {
  try {
    const response = await apiClient.get('/admin/announcements/metrics')
    return response
  } catch (error) {
    console.error('Error fetching announcement metrics:', error)
    throw error
  }
}

/**
 * Reorder announcements
 * @param {Array} orders - Array of { id: string, sortOrder: number }
 */
export const reorderAnnouncements = async (orders) => {
  try {
    const response = await apiClient.patch('/admin/announcements/reorder', { orders })
    return response
  } catch (error) {
    console.error('Error reordering announcements:', error)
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

    const response = await apiClient.upload('/admin/upload/announcement-image', formData)
    return response;
  } catch (error) {
    console.error('Error uploading announcement image:', error)
    throw error
  }
}

export const uploadBrandingLogo = async (file) => {
  const formData = new FormData()
  formData.append('image', file)
  const response = await apiClient.upload('/admin/upload/branding-logo', formData)
  if (!response?.success) throw new Error(response?.message || 'Failed to upload logo')
  return response.data
}

export const uploadFooterImage = async (file) => {
  try {
    const formData = new FormData()
    formData.append('image', file)

    const response = await apiClient.upload('/admin/upload/footer-image', formData)
    return response
  } catch (error) {
    console.error('Error uploading footer image:', error)
    throw error
  }
}

/**
 * Store admin tokens after login/signup
 * @param {object} tokens - Tokens object (accessToken, refreshToken)
 * @param {boolean} remember - Whether to use localStorage
 */
export const storeAdminTokens = (tokens, remember = true) => {
  storeTokens('admin', tokens, remember)
}

/**
 * Clear admin tokens on logout
 */
export const clearAdminTokens = () => {
  clearTokens('admin')
}

/**
 * Get admin dashboard statistics
 */
export const getDashboardStats = async () => {
  try {
    const response = await apiClient.get('/admin/dashboard/stats')
    return response
  } catch (error) {
    console.error('Error fetching dashboard stats:', error)
    throw error
  }
}

/**
 * Get chart data for dashboard (revenue, user growth, consultations)
 */
export const getDashboardChartData = async () => {
  try {
    const response = await apiClient.get('/admin/dashboard/charts')
    return response
  } catch (error) {
    console.error('Error fetching dashboard chart data:', error)
    throw error
  }
}

/**
 * Get all users with filters
 */
export const getUsers = async (filters = {}) => {
  try {
    const response = await apiClient.get('/admin/users', filters)
    return response
  } catch (error) {
    console.error('Error fetching users:', error)
    throw error
  }
}

/**
 * Create patient from admin panel
 */
export const createUser = async (userData) => {
  try {
    const response = await apiClient.post('/admin/users', userData)
    return response
  } catch (error) {
    console.error('Error creating user:', error)
    throw error
  }
}

/**
 * Get user by ID
 */
export const getUserById = async (userId) => {
  try {
    const response = await apiClient.get(`/admin/users/${userId}`)
    return response
  } catch (error) {
    console.error('Error fetching user:', error)
    throw error
  }
}

/**
 * Update user from admin panel
 */
export const updateUser = async (userId, userData) => {
  try {
    const response = await apiClient.patch(`/admin/users/${userId}`, userData)
    return response
  } catch (error) {
    console.error('Error updating user:', error)
    throw error
  }
}

/**
 * Update user status
 */
export const updateUserStatus = async (userId, status) => {
  try {
    const response = await apiClient.patch(`/admin/users/${userId}/status`, { status })
    return response
  } catch (error) {
    console.error('Error updating user status:', error)
    throw error
  }
}

/**
 * Delete user
 */
export const deleteUser = async (userId) => {
  try {
    const response = await apiClient.delete(`/admin/users/${userId}`)
    return response.data
  } catch (error) {
    console.error('Error deleting user:', error)
    throw error
  }
}

/**
 * Get all doctors with filters
 */
export const getDoctors = async (filters = {}) => {
  try {
    const response = await apiClient.get('/admin/doctors', filters)
    return response
  } catch (error) {
    console.error('Error fetching doctors:', error)
    throw error
  }
}

/**
 * Create doctor from admin panel
 */
export const createDoctor = async (doctorData) => {
  try {
    const response = await apiClient.post('/admin/doctors', doctorData)
    return response
  } catch (error) {
    console.error('Error creating doctor:', error)
    throw error
  }
}

/**
 * Update doctor from admin panel
 */
export const updateDoctor = async (doctorId, doctorData) => {
  try {
    const response = await apiClient.patch(`/admin/doctors/${doctorId}`, doctorData)
    return response
  } catch (error) {
    console.error('Error updating doctor:', error)
    throw error
  }
}

/**
 * Delete doctor
 */
export const deleteDoctor = async (doctorId) => {
  try {
    const response = await apiClient.delete(`/admin/doctors/${doctorId}`)
    return response
  } catch (error) {
    console.error('Error deleting doctor:', error)
    throw error
  }
}

/**
 * Toggle doctor active status
 */
export const toggleDoctorStatus = async (doctorId, accessMode) => {
  try {
    const response = await apiClient.patch(`/admin/doctors/${doctorId}/toggle-status`, accessMode ? { accessMode } : {})
    return response
  } catch (error) {
    console.error('Error toggling doctor status:', error)
    throw error
  }
}

/**
 * Get doctor by ID
 */
export const getDoctorById = async (doctorId) => {
  try {
    const response = await apiClient.get(`/admin/doctors/${doctorId}`)
    return response;
  } catch (error) {
    console.error('Error fetching doctor:', error)
    throw error
  }
}

/**
 * Get doctor statistics (patients and appointments count)
 * @param {string} doctorId - Doctor ID
 * @param {string} filter - 'all' or 'today'
 * @returns {Promise<object>} Doctor stats data
 */
export const getDoctorStats = async (doctorId, filter = 'all') => {
  try {
    const response = await apiClient.get(`/admin/doctors/${doctorId}/stats`, { filter })
    return response;
  } catch (error) {
    console.error('Error fetching doctor stats:', error)
    throw error
  }
}

/**
 * Update doctor follower and view counts
 * @param {string} doctorId - Doctor ID
 * @param {object} counts - Object with followerCount and/or viewCount
 * @returns {Promise<object>} Updated counts
 */
export const updateDoctorCounts = async (doctorId, counts = {}) => {
  try {
    const response = await apiClient.patch(`/admin/doctors/${doctorId}/update-counts`, counts)
    return response;
  } catch (error) {
    console.error('Error updating doctor counts:', error)
    throw error
  }
}

/**
 * Get followers list for a doctor
 */
export const getDoctorFollowers = async (doctorId) => {
  try {
    const response = await apiClient.get(`/admin/doctors/${doctorId}/followers`)
    return response
  } catch (error) {
    console.error('Error fetching doctor followers:', error)
    throw error
  }
}

/**
 * Search referring users who are not yet following this doctor
 */
export const getDoctorFollowerCandidates = async (doctorId, search = '') => {
  try {
    const response = await apiClient.get(
      `/admin/doctors/${doctorId}/followers/candidates`,
      search ? { search } : {}
    )
    return response
  } catch (error) {
    console.error('Error fetching follower candidates:', error)
    throw error
  }
}

/**
 * Add a follower to a doctor
 */
export const addDoctorFollower = async (doctorId, patientId) => {
  try {
    const response = await apiClient.post(`/admin/doctors/${doctorId}/followers`, { patientId })
    return response
  } catch (error) {
    console.error('Error adding doctor follower:', error)
    throw error
  }
}

/**
 * Remove a follower from a doctor
 */
export const removeDoctorFollower = async (doctorId, patientId) => {
  try {
    const response = await apiClient.delete(`/admin/doctors/${doctorId}/followers/${patientId}`)
    return response
  } catch (error) {
    console.error('Error removing doctor follower:', error)
    throw error
  }
}

/**
 * Verify doctor
 */
export const verifyDoctor = async (doctorId, verificationData = {}) => {
  try {
    const response = await apiClient.patch(`/admin/doctors/${doctorId}/verify`, verificationData)
    return response
  } catch (error) {
    console.error('Error verifying doctor:', error)
    throw error
  }
}

/**
 * Reject doctor verification
 */
export const rejectDoctor = async (doctorId, reason) => {
  try {
    const response = await apiClient.patch(`/admin/doctors/${doctorId}/reject`, { reason })
    return response
  } catch (error) {
    console.error('Error rejecting doctor:', error)
    throw error
  }
}

// Toggle doctor featured status
export const toggleDoctorFeatured = async (doctorId, isFeatured) => {
  try {
    const response = await apiClient.patch(`/admin/doctors/${doctorId}/toggle-featured`, { isFeatured })
    return response
  } catch (error) {
    console.error('Error toggling doctor featured status:', error)
    throw error
  }
}

/**
 * Get all featured doctors ordered by featuredOrder
 */
export const getFeaturedDoctorsAdmin = async () => {
  try {
    const response = await apiClient.get('/admin/doctors/featured')
    return response
  } catch (error) {
    console.error('Error fetching featured doctors:', error)
    throw error
  }
}

/**
 * Reorder featured doctors
 * @param {Array} orders - Array of { id: string, featuredOrder: number }
 */
export const reorderFeaturedDoctors = async (orders) => {
  try {
    const response = await apiClient.patch('/admin/doctors/featured/reorder', { orders })
    return response
  } catch (error) {
    console.error('Error reordering featured doctors:', error)
    throw error
  }
}

/**
 * Reorder doctors
 * @param {Array} orders - Array of { id: string, sortOrder: number }
 */
export const reorderDoctors = async (orders) => {
  try {
    const response = await apiClient.patch('/admin/doctors/reorder', { orders })
    return response
  } catch (error) {
    console.error('Error reordering doctors:', error)
    throw error
  }
}

/**
 * Get recent activities
 */
export const getRecentActivities = async (limit = 10) => {
  try {
    const params = limit ? { limit } : {}
    const response = await apiClient.get('/admin/dashboard/activities', params)
    return response
  } catch (error) {
    console.error('Error fetching recent activities:', error)
    throw error
  }
}


/**
 * Get admin profile
 */
export const getAdminProfile = async () => {
  try {
    const response = await apiClient.get('/admin/auth/me')
    return response
  } catch (error) {
    console.error('Error fetching admin profile:', error)
    throw error
  }
}

/**
 * Update admin profile
 */
export const updateAdminProfile = async (profileData) => {
  try {
    const response = await apiClient.put('/admin/auth/me', profileData)
    return response
  } catch (error) {
    console.error('Error updating admin profile:', error)
    throw error
  }
}

/**
 * Update admin password
 */
export const updateAdminPassword = async (passwordData) => {
  try {
    const response = await apiClient.patch('/admin/auth/me/password', passwordData)
    return response
  } catch (error) {
    console.error('Error updating password:', error)
    throw error
  }
}

/**
 * Get admin settings
 */
export const getAdminSettings = async () => {
  const now = Date.now()

  try {
    // Add timestamp to bust any browser-level caching for settings
    const response = await apiClient.get(`/admin/settings?t=${now}`)
    settingsCache = response
    return settingsCache
  } catch (error) {
    console.error('Error fetching admin settings:', error)
    throw error
  }
}

/**
 * Update admin settings (generic)
 */
export const updateAdminSettings = async (settings) => {
  try {
    const response = await apiClient.patch('/admin/settings', settings)
    // Invalidate cache on update
    settingsCache = null
    return response
  } catch (error) {
    console.error('Error updating admin settings:', error)
    throw error
  }
}


/**
 * Logout admin
 */
export const logoutAdmin = async () => {
  try {
    await apiClient.post('/admin/auth/logout')
    // Clear tokens from storage
    clearAdminTokens()
    return { success: true, message: 'Logout successful' }
  } catch (error) {
    console.error('Error logging out:', error)
    // Clear tokens even if API call fails
    clearAdminTokens()
    throw error
  }
}

/**
 * Forgot password - Request OTP
 * @param {string} email - Email address
 * @returns {Promise<object>} Response data
 */
export const forgotPassword = async (email) => {
  try {
    const response = await apiClient.post('/admin/auth/forgot-password', { email })
    return response
  } catch (error) {
    console.error('Error requesting password reset:', error)
    throw error
  }
}

/**
 * Verify password reset OTP
 * @param {object} data - { email, otp }
 * @returns {Promise<object>} Response data
 */
export const verifyPasswordOtp = async (data) => {
  try {
    const response = await apiClient.post('/admin/auth/verify-otp', data)
    return response
  } catch (error) {
    console.error('Error verifying OTP:', error)
    throw error
  }
}

/**
 * Reset password
 * @param {object} data - { email, otp, newPassword }
 * @returns {Promise<object>} Response data
 */
export const resetPassword = async (data) => {
  try {
    const response = await apiClient.post('/admin/auth/reset-password', data)
    return response
  } catch (error) {
    console.error('Error resetting password:', error)
    throw error
  }
}













/**
 * Get support tickets
 * @param {object} filters - Filter options (status, priority, userType, page, limit)
 * @returns {Promise<object>} Support tickets data
 */
export const getSupportTickets = async (filters = {}) => {
  try {
    const response = await apiClient.get('/admin/support', filters)
    return response
  } catch (error) {
    console.error('Error fetching support tickets:', error)
    throw error
  }
}



/**
 * Update support ticket status
 * @param {string} ticketId - Ticket ID
 * @param {string} status - New status (open, in_progress, resolved, closed)
 * @param {string} adminNote - Optional admin note
 * @returns {Promise<object>} Response data
 */
export const updateSupportTicketStatus = async (ticketId, status, adminNote = '') => {
  try {
    const response = await apiClient.patch(`/admin/support/${ticketId}/status`, { status, adminNote })
    return response
  } catch (error) {
    console.error('Error updating support ticket status:', error)
    throw error
  }
}

export const getAllBanners = async () => {
  try {
    const response = await apiClient.get('/admin/banners')
    return response
  } catch (error) {
    console.error('Error fetching banners:', error)
    throw error
  }
}

export const createBanner = async (bannerData) => {
  try {
    const response = await apiClient.post('/admin/banners', bannerData)
    return response
  } catch (error) {
    console.error('Error creating banner:', error)
    throw error
  }
}

export const updateBanner = async (id, bannerData) => {
  try {
    const response = await apiClient.patch(`/admin/banners/${id}`, bannerData)
    return response
  } catch (error) {
    console.error('Error updating banner:', error)
    throw error
  }
}

export const deleteBanner = async (id) => {
  try {
    const response = await apiClient.delete(`/admin/banners/${id}`)
    return response
  } catch (error) {
    console.error('Error deleting banner:', error)
    throw error
  }
}

export default {
  loginAdmin,
  storeAdminTokens,
  clearAdminTokens,
  getDashboardStats,
  getDashboardChartData,
  getUsers,
  getUserById,
  updateUserStatus,
  deleteUser,
  getDoctors,
  getDoctorById,
  getDoctorStats,
  updateDoctorCounts,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  toggleDoctorStatus,
  verifyDoctor,
  rejectDoctor,
  toggleDoctorFeatured,
  getRecentActivities,
  getAdminProfile,
  updateAdminProfile,
  updateAdminPassword,
  getAdminSettings,
  updateAdminSettings,
  logoutAdmin,
  uploadFooterImage,
  forgotPassword,
  verifyPasswordOtp,
  resetPassword,
  getSupportTickets,
  updateSupportTicketStatus,
  getAllBanners,
  createBanner,
  updateBanner,
  deleteBanner,
  // Location Management
  getStates: async () => {
    try {
      const response = await apiClient.get('/location/state')
      return response
    } catch (error) {
      console.error('Error fetching states:', error)
      throw error
    }
  },
  createState: async (stateData) => {
    try {
      const response = await apiClient.post('/location/state', stateData)
      return response
    } catch (error) {
      console.error('Error creating state:', error)
      throw error
    }
  },
  getCitiesByState: async (stateId) => {
    try {
      const response = await apiClient.get(`/location/city/${stateId}`)
      return response
    } catch (error) {
      console.error('Error fetching cities:', error)
      throw error
    }
  },
  createCity: async (cityData) => {
    try {
      const response = await apiClient.post('/location/city', cityData)
      return response
    } catch (error) {
      console.error('Error creating city:', error)
      throw error
    }
  },
  updateState: (stateId, name) => apiClient.patch(`/location/state/${stateId}`, { name }),
  updateCity: (cityId, name) => apiClient.patch(`/location/city/${cityId}`, { name }),
  deleteState: async (stateId) => {
    try {
      const response = await apiClient.delete(`/location/state/${stateId}`)
      return response
    } catch (error) {
      console.error('Error deleting state:', error)
      throw error
    }
  },
  deleteCity: async (cityId) => {
    try {
      const response = await apiClient.delete(`/location/city/${cityId}`)
      return response
    } catch (error) {
      console.error('Error deleting city:', error)
      throw error
    }
  },
  getAllSpecialties: async () => {
    try {
      const response = await apiClient.get('/admin/specialties')
      return response
    } catch (error) {
      console.error('Error fetching specialties:', error)
      throw error
    }
  },
  getDirectorySpecializations: async () => {
    try {
      const response = await apiClient.get('/admin/directory-specializations')
      return response
    } catch (error) {
      console.error('Error fetching directory specializations:', error)
      throw error
    }
  },
  createDirectorySpecialization: async (payload) => {
    try {
      const response = await apiClient.post('/admin/directory-specializations', payload)
      return response
    } catch (error) {
      console.error('Error creating directory specialization:', error)
      throw error
    }
  },
  updateDirectorySpecialization: async (id, payload) => {
    try {
      const response = await apiClient.put(`/admin/directory-specializations/${id}`, payload)
      return response
    } catch (error) {
      console.error('Error updating directory specialization:', error)
      throw error
    }
  },
  deleteDirectorySpecialization: async (id) => {
    try {
      const response = await apiClient.delete(`/admin/directory-specializations/${id}`)
      return response
    } catch (error) {
      console.error('Error deleting directory specialization:', error)
      throw error
    }
  },
  getPublicDirectoryDoctors: async () => {
    try {
      const response = await apiClient.get('/public/doctors-directory')
      return response
    } catch (error) {
      console.error('Error fetching public directory doctors:', error)
      throw error
    }
  },
  addDirectoryDoctor: async (formData) => {
    try {
      const response = await apiClient.post('/public/doctors-directory', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      return response
    } catch (error) {
      console.error('Error adding directory doctor:', error)
      throw error
    }
  },
  getSpecialtyStats: async () => {
    try {
      const response = await apiClient.get('/admin/specialties/stats')
      return response
    } catch (error) {
      console.error('Error fetching specialty stats:', error)
      throw error
    }
  },
  updateSpecialtySearchCount: async (specialtyId, searchCount) => {
    try {
      const response = await apiClient.patch(`/admin/specialties/${specialtyId}/search-count`, { searchCount })
      return response
    } catch (error) {
      console.error('Error updating specialty search count:', error)
      throw error
    }
  },
  createSpecialty: async (formData) => {
    try {
      const response = await apiClient.post('/admin/specialties', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      return response
    } catch (error) {
      console.error('Error creating specialty:', error)
      throw error
    }
  },
  updateSpecialty: async (id, formData) => {
    try {
      const response = await apiClient.put(`/admin/specialties/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      return response
    } catch (error) {
      console.error('Error updating specialty:', error)
      throw error
    }
  },
  deleteSpecialty: async (id) => {
    try {
      const response = await apiClient.delete(`/admin/specialties/${id}`)
      return response
    } catch (error) {
      console.error('Error deleting specialty:', error)
      throw error
    }
  },
  toggleSpecialtyStatus: async (id) => {
    try {
      const response = await apiClient.patch(`/admin/specialties/${id}/toggle`)
      return response
    } catch (error) {
      console.error('Error toggling specialty status:', error)
      throw error
    }
  },
  reorderSpecialties: async (orders) => {
    try {
      const response = await apiClient.patch('/admin/specialties/reorder', { orders })
      return response
    } catch (error) {
      console.error('Error reordering specialties:', error)
      throw error
    }
  },
  getAllServices: async () => {
    try {
      const response = await apiClient.get('/admin/services')
      return response
    } catch (error) {
      console.error('Error fetching services:', error)
      throw error
    }
  },
  createService: async (serviceData) => {
    try {
      const response = await apiClient.post('/admin/services', serviceData)
      return response
    } catch (error) {
      console.error('Error creating service:', error)
      throw error
    }
  },
  updateService: async (id, serviceData) => {
    try {
      const response = await apiClient.put(`/admin/services/${id}`, serviceData)
      return response
    } catch (error) {
      console.error('Error updating service:', error)
      throw error
    }
  },
  deleteService: async (id) => {
    try {
      const response = await apiClient.delete(`/admin/services/${id}`)
      return response
    } catch (error) {
      console.error('Error deleting service:', error)
      throw error
    }
  },
  toggleServiceStatus: async (id) => {
    try {
      const response = await apiClient.patch(`/admin/services/${id}/toggle`)
      return response
    } catch (error) {
      console.error('Error toggling service status:', error)
      throw error
    }
  }
}


// ---------------------------------------------------------------------------
// Subscriptions
// ---------------------------------------------------------------------------

export const getSubscriptionPlans = async () => {
  const response = await apiClient.get('/admin/subscriptions/plans')
  if (!response.success) throw new Error(response.message || 'Failed to load plans')
  return response.data
}

export const saveSubscriptionPlan = async (plan) => {
  const response = plan._id
    ? await apiClient.patch(`/admin/subscriptions/plans/${plan._id}`, plan)
    : await apiClient.post('/admin/subscriptions/plans', plan)
  if (!response.success) throw new Error(response.message || 'Failed to save plan')
  return response.data
}

export const updateSubscriptionConfig = async (config) => {
  const response = await apiClient.put('/admin/subscriptions/config', config)
  if (!response.success) throw new Error(response.message || 'Failed to save settings')
  return response.data
}

export const getAdminSubscriptions = async (filters = {}) => {
  const response = await apiClient.get('/admin/subscriptions', filters)
  if (!response.success) throw new Error(response.message || 'Failed to load subscriptions')
  return response.data
}

export const activateSubscriptionManually = async (payload) => {
  const response = await apiClient.post('/admin/subscriptions/activate', payload)
  if (!response.success) throw new Error(response.message || 'Failed to activate plan')
  return response.data
}

export const cancelAdminSubscription = async (id) => {
  const response = await apiClient.patch(`/admin/subscriptions/${id}/cancel`)
  if (!response.success) throw new Error(response.message || 'Failed to cancel subscription')
  return response.data
}

// Referrals and deleted accounts
export const getAdminReferrals = async (filters = {}) => {
  const response = await apiClient.get('/admin/referrals', filters)
  if (!response.success) throw new Error(response.message || 'Failed to load referrals')
  return response.data
}

export const getDeletedAccounts = async (filters = {}) => {
  const response = await apiClient.get('/admin/deleted-accounts', filters)
  if (!response.success) throw new Error(response.message || 'Failed to load deleted accounts')
  return response.data
}

export const deleteDirectoryDoctor = async (id) => {
  const response = await apiClient.delete(`/public/doctors-directory/${id}`)
  return response
}
