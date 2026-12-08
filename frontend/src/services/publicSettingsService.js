import apiClient from '../utils/apiClient'

export const getPublicFooterSettings = async () => {
  const response = await apiClient.get('/public/settings/footer')
  return response?.data || {}
}

/** App name, tagline and logo URL (admin managed) */
export const getBranding = async () => {
  const response = await apiClient.get('/public/settings/branding')
  return response?.data || {}
}

export default {
  getPublicFooterSettings,
  getBranding,
}
