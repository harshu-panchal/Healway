import { ApiClient } from '../../../utils/apiClient'

const client = new ApiClient('doctor')

const unwrap = (response) => {
  if (!response.success) throw new Error(response.message || 'Request failed')
  return response.data
}

export default {
  getApprovalStatus: async () => unwrap(await client.get('/doctors/auth/me/approval')),
  submitForApproval: async () => unwrap(await client.post('/doctors/auth/me/approval', {})),
}
