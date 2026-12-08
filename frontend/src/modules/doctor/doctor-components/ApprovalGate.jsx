import { useEffect, useState } from 'react'
import { getDoctorProfile } from '../doctor-services/doctorService'
import PageLoader from '../../../components/PageLoader'
import DoctorPendingApproval from './DoctorPendingApproval'

/**
 * Pages wrapped in this are available only after admin approval. A pending
 * consultant sees the verification screen; Profile, Plan and Support stay open
 * so the application can be completed.
 */
const ApprovalGate = ({ children }) => {
  const [state, setState] = useState({ loading: true, doctor: null })

  useEffect(() => {
    let active = true
    getDoctorProfile()
      .then((res) => active && setState({ loading: false, doctor: res?.doctor || res }))
      .catch(() => active && setState({ loading: false, doctor: null }))
    return () => { active = false }
  }, [])

  if (state.loading) return <PageLoader />
  if (state.doctor?.status === 'pending') return <DoctorPendingApproval doctor={state.doctor} />
  return children
}

export default ApprovalGate
