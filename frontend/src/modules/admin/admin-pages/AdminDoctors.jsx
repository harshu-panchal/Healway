import { confirmDialog } from '../../../utils/dialog'
import ReferralStatusBadge from '../../../components/ReferralStatusBadge'
import { isCentreProvider, PROVIDER_TYPE_OPTIONS, REFERRER_TYPE_OPTIONS } from '../../../utils/providerTypes'
import { useState, useEffect } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { IoSearchOutline, IoMedicalOutline, IoMailOutline, IoCallOutline, IoLocationOutline, IoCheckmarkCircleOutline, IoTimeOutline, IoCloseCircleOutline, IoAddOutline, IoCloseOutline, IoEyeOutline, IoDownloadOutline, IoDocumentTextOutline, IoStarOutline, IoStar, IoMenuOutline, IoPeopleOutline, IoCalendarOutline, IoStatsChartOutline, IoChevronDownOutline, IoChevronUpOutline, IoPencilOutline, IoTrashOutline, IoToggleOutline, IoToggle, IoPersonOutline } from 'react-icons/io5'
import StatCard from '../admin-components/StatCard'
import OpdSchedule from '../admin-components/OpdSchedule'
import { openFileViewer } from '../../../utils/fileViewer'
import { getFileUrl } from '../../../utils/apiClient'
import { TbStethoscope } from 'react-icons/tb'
import { Reorder, useDragControls } from 'framer-motion'
import { useToast } from '../../../contexts/ToastContext'
import {
  getDoctors,
  getDoctorById,
  getDoctorStats,
  verifyDoctor,
  rejectDoctor,
  toggleDoctorFeatured,
  getFeaturedDoctorsAdmin,
  reorderFeaturedDoctors,
  reorderDoctors,
  deleteDoctor,
  toggleDoctorStatus,
  updateDoctorCounts,
  getDoctorFollowers,
  getDoctorFollowerCandidates,
  addDoctorFollower,
  removeDoctorFollower,
} from '../admin-services/adminService'
import Pagination from '../../../components/Pagination'

const PlanBadge = ({ subscription }) => {
  const expires = subscription?.expiresAt ? new Date(subscription.expiresAt) : null
  const active = expires && expires > new Date()
  const date = expires?.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <span className={`rounded-full px-2.5 py-0.5 font-semibold ${active ? 'bg-primary/10 text-primary-dark' : 'bg-amber-100 text-amber-700'}`}>
      {active ? `${subscription.planCode} plan · till ${date}` : expires ? `Plan expired ${date}` : 'No plan'}
    </span>
  )
}

const AdminDoctors = () => {
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState(null)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [statusModalDoctor, setStatusModalDoctor] = useState(null)
  const [rejectingDoctorId, setRejectingDoctorId] = useState(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [viewingDoctor, setViewingDoctor] = useState(null)
  const [loadingDoctorDetails, setLoadingDoctorDetails] = useState(false)
  
  const [doctorSummary, setDoctorSummary] = useState({ total: 0, verified: 0, pending: 0, rejected: 0, featured: 0 })
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const itemsPerPage = 10

  // Statistics Modal State
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [statsFilter, setStatsFilter] = useState('all')
  const [doctorStats, setDoctorStats] = useState(null)
  const [loadingStats, setLoadingStats] = useState(false)
  const [selectedPatient, setSelectedPatient] = useState(null)
  const [showCountsModal, setShowCountsModal] = useState(false)
  const [countsForm, setCountsForm] = useState({ followerCount: 0, viewCount: 0 })
  const [updatingCounts, setUpdatingCounts] = useState(false)

  // Featured Doctors Position Manager State
  const [showFeaturedModal, setShowFeaturedModal] = useState(false)
  const [featuredDoctorsList, setFeaturedDoctorsList] = useState([])
  const [loadingFeatured, setLoadingFeatured] = useState(false)
  const [savingFeaturedOrder, setSavingFeaturedOrder] = useState(false)
  const [featuredPositionDrafts, setFeaturedPositionDrafts] = useState({})

  useEffect(() => {
    setCurrentPage(1)
  }, [statusFilter, searchTerm, typeFilter])

  useEffect(() => {
    loadDoctors()
  }, [statusFilter, searchTerm, currentPage, typeFilter])

  const loadDoctors = async () => {
    try {
      setLoading(true)

      // Load paginated/filtered doctors
      const filters = {}
      if (statusFilter !== 'all') {
        filters.status = statusFilter === 'verified' ? 'approved' : statusFilter
      }
      if (searchTerm && searchTerm.trim()) {
        filters.search = searchTerm.trim()
      }
      if (typeFilter !== 'all') {
        filters.providerType = typeFilter
      }
      filters.page = currentPage
      filters.limit = itemsPerPage

      const response = await getDoctors(filters)
      if (response && response.success && response.data) {
        const doctorsData = response.data.items || []
        const pagination = response.data.pagination || {}
        if (response.data.summary) {
          setDoctorSummary(response.data.summary)
        }

        const formatFullAddress = (clinicDetails) => {
          if (!clinicDetails) return ''
          const parts = []
          if (clinicDetails.address) {
            const addr = clinicDetails.address
            if (addr.line1) parts.push(addr.line1)
            if (addr.line2) parts.push(addr.line2)
            if (addr.city) parts.push(addr.city)
            if (addr.state) parts.push(addr.state)
            if (addr.postalCode) parts.push(addr.postalCode)
            if (addr.country) parts.push(addr.country)
          }
          return parts.length > 0 ? parts.join(', ') : ''
        }

        const transformedDoctors = doctorsData.map(doctor => {
          const isCentre = isCentreProvider(doctor)
          const personName = `${doctor.firstName || ''} ${doctor.lastName || ''}`.trim()
          const clinicName = doctor.clinicDetails?.name || ''
          return {
            id: doctor._id || doctor.id,
            isCentre,
            doctorName: personName,
            name: isCentre ? (clinicName || personName || 'N/A') : (personName || 'N/A'),
            email: doctor.email || '',
            phone: doctor.phone || '',
            specialty: doctor.specialization || '',
            clinic: clinicName,
            location: formatFullAddress(doctor.clinicDetails),
            totalConsultations: 0,
            status: doctor.status === 'approved' ? 'verified' : doctor.status || 'pending',
            isFeatured: !!doctor.isFeatured,
            featuredOrder: doctor.featuredOrder || 0,
            sortOrder: doctor.sortOrder ?? 0,
            isActive: doctor.isActive !== false,
            accessMode: doctor.accessMode || (doctor.isActive === false ? 'hidden' : 'active'),
            registeredAt: doctor.createdAt || new Date().toISOString(),
            rejectionReason: doctor.rejectionReason || '',
            referenceName: doctor.referenceName || '',
            followersCount: doctor.followerCount || 0,
            profileViews: doctor.viewCount || 0,
            subscription: doctor.subscription,
          }
        })
        setDoctors(transformedDoctors)
        setTotalPages(pagination.totalPages || 1)
        setTotalItems(pagination.total || 0)
      }
    } catch (error) {
      console.error('Error loading doctors:', error)
      toast.error(error.message || 'Failed to load doctors')
    } finally {
      setLoading(false)
    }
  }

  const handleApprove = async (doctorId) => {
    try {
      setProcessingId(doctorId)
      await verifyDoctor(doctorId)
      toast.success('Doctor approved successfully')
      await loadDoctors()
    } catch (error) {
      console.error('Error approving doctor:', error)
      toast.error(error.message || 'Failed to approve doctor')
    } finally {
      setProcessingId(null)
    }
  }

  const handleToggleFeatured = async (doctorId, currentFeatured) => {
    try {
      setProcessingId(doctorId)
      const newFeatured = !currentFeatured
      const response = await toggleDoctorFeatured(doctorId, newFeatured)
      const updatedFeaturedOrder = response?.data?.featuredOrder ?? (newFeatured ? 0 : 0)
      toast.success(newFeatured ? 'Doctor marked as featured' : 'Doctor removed from featured')
      const applyUpdate = (d) =>
        d.id === doctorId ? { ...d, isFeatured: newFeatured, featuredOrder: updatedFeaturedOrder } : d
      setDoctors(prev => prev.map(applyUpdate))
      setDoctorSummary(prev => ({ ...prev, featured: Math.max(0, prev.featured + (newFeatured ? 1 : -1)) }))
    } catch (error) {
      console.error('Error toggling featured status:', error)
      toast.error(error.message || 'Failed to update featured status')
    } finally {
      setProcessingId(null)
    }
  }

  const syncFeaturedPositionDrafts = (list) => {
    const drafts = {}
    list.forEach((doc, idx) => {
      drafts[doc._id || doc.id] = String(idx + 1)
    })
    setFeaturedPositionDrafts(drafts)
  }

  const openFeaturedModal = async () => {
    setShowFeaturedModal(true)
    setLoadingFeatured(true)
    try {
      const res = await getFeaturedDoctorsAdmin()
      if (res?.success && Array.isArray(res.data)) {
        setFeaturedDoctorsList(res.data)
        syncFeaturedPositionDrafts(res.data)
      } else {
        setFeaturedDoctorsList([])
        setFeaturedPositionDrafts({})
      }
    } catch (error) {
      console.error('Error loading featured doctors:', error)
      toast.error(error.message || 'Failed to load featured doctors')
    } finally {
      setLoadingFeatured(false)
    }
  }

  const closeFeaturedModal = () => {
    setShowFeaturedModal(false)
    if (new URLSearchParams(location.search).get('featured') === '1') {
      navigate('/admin/doctors', { replace: true })
    }
  }

  useEffect(() => {
    if (new URLSearchParams(location.search).get('featured') === '1') {
      openFeaturedModal()
    }
  }, [location.search])

  const handleFeaturedReorder = (newOrder) => {
    setFeaturedDoctorsList(newOrder)
    syncFeaturedPositionDrafts(newOrder)
  }

  const moveFeaturedDoctor = (index, direction) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= featuredDoctorsList.length) return
    const updated = [...featuredDoctorsList]
    const [moved] = updated.splice(index, 1)
    updated.splice(targetIndex, 0, moved)
    setFeaturedDoctorsList(updated)
    syncFeaturedPositionDrafts(updated)
  }

  const setFeaturedDoctorPosition = (index, rawValue) => {
    const total = featuredDoctorsList.length
    if (total === 0) return
    const parsed = parseInt(rawValue, 10)
    if (Number.isNaN(parsed)) {
      syncFeaturedPositionDrafts(featuredDoctorsList)
      return
    }
    const targetIndex = Math.min(Math.max(1, parsed), total) - 1
    if (targetIndex === index) {
      syncFeaturedPositionDrafts(featuredDoctorsList)
      return
    }
    const updated = [...featuredDoctorsList]
    const [moved] = updated.splice(index, 1)
    updated.splice(targetIndex, 0, moved)
    setFeaturedDoctorsList(updated)
    syncFeaturedPositionDrafts(updated)
  }

  const handleRemoveFeaturedFromModal = async (doctorId) => {
    try {
      setProcessingId(doctorId)
      await toggleDoctorFeatured(doctorId, false)
      const remaining = featuredDoctorsList.filter((d) => (d._id || d.id) !== doctorId)
      setFeaturedDoctorsList(remaining)
      syncFeaturedPositionDrafts(remaining)
      const applyRemoval = (d) => (d.id === doctorId ? { ...d, isFeatured: false, featuredOrder: 0 } : d)
      setDoctors((prev) => prev.map(applyRemoval))
      setAllDoctors((prev) => prev.map(applyRemoval))
      toast.success('Doctor removed from featured')
    } catch (error) {
      console.error('Error removing featured doctor:', error)
      toast.error(error.message || 'Failed to remove from featured')
    } finally {
      setProcessingId(null)
    }
  }

  const handleSaveFeaturedOrder = async () => {
    try {
      setSavingFeaturedOrder(true)
      const orders = featuredDoctorsList.map((doc, idx) => ({
        id: doc._id || doc.id,
        featuredOrder: idx + 1,
      }))
      await reorderFeaturedDoctors(orders)
      const orderMap = Object.fromEntries(orders.map((o) => [o.id, o.featuredOrder]))
      const applyOrder = (d) =>
        orderMap[d.id] !== undefined ? { ...d, featuredOrder: orderMap[d.id] } : d
      setDoctors((prev) => prev.map(applyOrder))
      setAllDoctors((prev) => prev.map(applyOrder))
      toast.success('Featured doctors positions updated')
      closeFeaturedModal()
    } catch (error) {
      console.error('Error saving featured order:', error)
      toast.error(error.message || 'Failed to save featured positions')
    } finally {
      setSavingFeaturedOrder(false)
    }
  }

  const handleToggleStatus = async (doctorId, accessMode) => {
    try {
      setProcessingId(doctorId)
      const response = await toggleDoctorStatus(doctorId, accessMode)
      const nextMode = response?.data?.accessMode || accessMode
      const nextActive = response?.data?.isActive ?? (nextMode !== 'hidden')
      const successMessage = {
        active: 'Doctor activated successfully',
        hidden: 'Doctor hidden from patients and login blocked',
        visible_unbookable: 'Doctor visible to patients but booking disabled',
      }[nextMode] || 'Doctor access updated successfully'

      toast.success(successMessage)
      setDoctors(prev => prev.map(d => d.id === doctorId ? { ...d, isActive: nextActive, accessMode: nextMode } : d))
      setAllDoctors(prev => prev.map(d => d.id === doctorId ? { ...d, isActive: nextActive, accessMode: nextMode } : d))
      setStatusModalDoctor(null)
    } catch (error) {
      console.error('Error toggling doctor status:', error)
      toast.error(error.message || 'Failed to update status')
    } finally {
      setProcessingId(null)
    }
  }

  const handleDeleteDoctor = async (doctorId) => {
    if (!(await confirmDialog({ title: 'Delete doctor', message: 'Are you sure you want to delete this doctor? This action cannot be undone.', confirmText: 'Delete', danger: true }))) {
      return
    }

    try {
      setProcessingId(doctorId)
      await deleteDoctor(doctorId)
      toast.success('Doctor deleted successfully')
      await loadDoctors()
    } catch (error) {
      console.error('Error deleting doctor:', error)
      toast.error(error.message || 'Failed to delete doctor')
    } finally {
      setProcessingId(null)
    }
  }

  const [countsDoctor, setCountsDoctor] = useState(null)
  const [followersTab, setFollowersTab] = useState('followers')
  const [followersList, setFollowersList] = useState([])
  const [loadingFollowers, setLoadingFollowers] = useState(false)
  const [followerSearch, setFollowerSearch] = useState('')
  const [candidateFollowers, setCandidateFollowers] = useState([])
  const [loadingCandidates, setLoadingCandidates] = useState(false)
  const [followerActionId, setFollowerActionId] = useState(null)

  const syncDoctorCountsState = (doctorId, { followerCount, viewCount }) => {
    const applyCounts = (d) => {
      if (d._id !== doctorId && d.id !== doctorId) return d
      const nextFollower = followerCount !== undefined ? followerCount : (d.followersCount ?? d.followerCount ?? 0)
      const nextView = viewCount !== undefined ? viewCount : (d.profileViews ?? d.viewCount ?? 0)
      return {
        ...d,
        followersCount: nextFollower,
        followerCount: nextFollower,
        profileViews: nextView,
        viewCount: nextView,
      }
    }
    setDoctors((prev) => prev.map(applyCounts))
    setAllDoctors((prev) => prev.map(applyCounts))
  }

  const loadDoctorFollowersData = async (doctorId) => {
    try {
      setLoadingFollowers(true)
      const res = await getDoctorFollowers(doctorId)
      if (res?.success && res?.data) {
        setFollowersList(res.data.followers || [])
        if (res.data.doctor) {
          setCountsForm((prev) => ({
            ...prev,
            followerCount: res.data.doctor.followerCount ?? prev.followerCount,
            viewCount: res.data.doctor.viewCount ?? prev.viewCount,
          }))
        }
      }
    } catch (error) {
      console.error('Error loading doctor followers:', error)
      toast.error(error.message || 'Failed to load followers')
    } finally {
      setLoadingFollowers(false)
    }
  }

  const loadCandidateFollowersData = async (doctorId, search = '') => {
    try {
      setLoadingCandidates(true)
      const res = await getDoctorFollowerCandidates(doctorId, search)
      if (res?.success && res?.data) {
        setCandidateFollowers(res.data.candidates || [])
      }
    } catch (error) {
      console.error('Error loading follower candidates:', error)
    } finally {
      setLoadingCandidates(false)
    }
  }

  useEffect(() => {
    if (!showCountsModal || !countsDoctor || followersTab !== 'followers') return
    const doctorId = countsDoctor._id || countsDoctor.id
    if (!doctorId) return
    const timer = setTimeout(() => {
      loadCandidateFollowersData(doctorId, followerSearch)
    }, 250)
    return () => clearTimeout(timer)
  }, [followerSearch, showCountsModal, countsDoctor, followersTab])

  const openCountsModal = (doctor) => {
    const doctorId = doctor._id || doctor.id
    setCountsDoctor(doctor)
    setCountsForm({
      followerCount: doctor.followersCount || doctor.followerCount || 0,
      viewCount: doctor.profileViews || doctor.viewCount || 0
    })
    setFollowersTab('followers')
    setFollowerSearch('')
    setFollowersList([])
    setCandidateFollowers([])
    setShowCountsModal(true)
    if (doctorId) {
      loadDoctorFollowersData(doctorId)
      loadCandidateFollowersData(doctorId, '')
    }
  }

  const handleAddFollower = async (candidate) => {
    if (!countsDoctor) return
    const doctorId = countsDoctor._id || countsDoctor.id
    const patientId = candidate._id || candidate.id
    if (!doctorId || !patientId) return

    try {
      setFollowerActionId(patientId)
      const res = await addDoctorFollower(doctorId, patientId)
      if (res?.success) {
        toast.success(res.message || 'Follower added')
        const nextCount = res.data?.followerCount
        if (nextCount !== undefined) {
          setCountsForm((prev) => ({ ...prev, followerCount: nextCount }))
          syncDoctorCountsState(doctorId, { followerCount: nextCount })
        }
        if (res.data?.follower) {
          setFollowersList((prev) => [res.data.follower, ...prev.filter((f) => f._id !== patientId)])
        } else {
          loadDoctorFollowersData(doctorId)
        }
        setCandidateFollowers((prev) => prev.filter((c) => (c._id || c.id) !== patientId))
      }
    } catch (error) {
      console.error('Error adding follower:', error)
      toast.error(error.message || 'Failed to add follower')
    } finally {
      setFollowerActionId(null)
    }
  }

  const handleRemoveFollower = async (follower) => {
    if (!countsDoctor) return
    const doctorId = countsDoctor._id || countsDoctor.id
    const patientId = follower._id || follower.id
    if (!doctorId || !patientId) return

    try {
      setFollowerActionId(patientId)
      const res = await removeDoctorFollower(doctorId, patientId)
      if (res?.success) {
        toast.success(res.message || 'Follower removed')
        const nextCount = res.data?.followerCount
        if (nextCount !== undefined) {
          setCountsForm((prev) => ({ ...prev, followerCount: nextCount }))
          syncDoctorCountsState(doctorId, { followerCount: nextCount })
        }
        setFollowersList((prev) => prev.filter((f) => (f._id || f.id) !== patientId))
        loadCandidateFollowersData(doctorId, followerSearch)
      }
    } catch (error) {
      console.error('Error removing follower:', error)
      toast.error(error.message || 'Failed to remove follower')
    } finally {
      setFollowerActionId(null)
    }
  }

  const handleUpdateCounts = async () => {
    if (!countsDoctor) return
    const doctorId = countsDoctor._id || countsDoctor.id
    if (!doctorId) {
      toast.error('Doctor ID not found')
      return
    }
    try {
      setUpdatingCounts(true)
      const res = await updateDoctorCounts(doctorId, countsForm)
      if (res.success) {
        toast.success('Counts updated successfully')
        setShowCountsModal(false)
        syncDoctorCountsState(doctorId, {
          followerCount: countsForm.followerCount,
          viewCount: countsForm.viewCount,
        })
      }
    } catch (error) {
      console.error('Error updating counts:', error)
      toast.error(error.message || 'Failed to update counts')
    } finally {
      setUpdatingCounts(false)
    }
  }

  const handleRejectClick = (doctorId) => {
    setRejectingDoctorId(doctorId)
    setRejectionReason('')
    setShowRejectModal(true)
  }

  const handleReject = async () => {
    if (!rejectingDoctorId) return
    if (!rejectionReason.trim()) {
      toast.warning('Please provide a reason for rejection.')
      return
    }

    try {
      setProcessingId(rejectingDoctorId)
      await rejectDoctor(rejectingDoctorId, rejectionReason.trim())
      toast.success('Doctor rejected successfully')
      await loadDoctors()
      setShowRejectModal(false)
      setRejectingDoctorId(null)
      setRejectionReason('')
    } catch (error) {
      console.error('Error rejecting doctor:', error)
      toast.error(error.message || 'Failed to reject doctor')
    } finally {
      setProcessingId(null)
    }
  }

  const handleReorder = async (newOrder) => {
    setDoctors(newOrder)
    try {
      const baseOrder = (currentPage - 1) * itemsPerPage
      const orders = newOrder.map((doc, index) => ({
        id: doc.id,
        sortOrder: baseOrder + index + 1,
      }))
      await reorderDoctors(orders)
      toast.success('Order updated')
    } catch (error) {
      console.error('Error reordering doctors:', error)
      toast.error(error.message || 'Failed to save order')
      loadDoctors()
    }
  }

  const handlePositionUpdate = async (doctorId, rawValue) => {
    const parsed = parseInt(rawValue, 10)
    if (Number.isNaN(parsed) || parsed < 0) return
    const current = doctors.find((d) => d.id === doctorId)
    if (current && (current.sortOrder ?? 0) === parsed) return
    try {
      setProcessingId(doctorId)
      await reorderDoctors([{ id: doctorId, sortOrder: parsed }])
      toast.success('Doctor position updated')
      await loadDoctors()
    } catch (error) {
      console.error('Error updating doctor position:', error)
      toast.error(error.message || 'Failed to update position')
    } finally {
      setProcessingId(null)
    }
  }

  const handleViewDoctor = async (doctorId) => {
    try {
      setLoadingDoctorDetails(true)
      const response = await getDoctorById(doctorId)
      if (response && response.success && response.data) {
        setViewingDoctor(response.data)
      } else {
        toast.error('Failed to load doctor details')
      }
    } catch (error) {
      console.error('Error fetching doctor details:', error)
      toast.error(error.message || 'Failed to load doctor details')
    } finally {
      setLoadingDoctorDetails(false)
    }
  }

  const fetchDoctorStats = async (doctorId, filter = 'all') => {
    setLoadingStats(true)
    try {
      const response = await getDoctorStats(doctorId, filter)
      if (response && response.success && response.data) {
        setDoctorStats(response.data)
      } else {
        toast.error('Failed to load statistics')
      }
    } catch (error) {
      console.error('Error fetching doctor stats:', error)
      toast.error(error.message || 'Failed to load statistics')
    } finally {
      setLoadingStats(false)
    }
  }

  const handleDoctorStatsClick = async (doctor) => {
    setSelectedDoctor(doctor)
    setStatsFilter('all')
    setDoctorStats(null)
    await fetchDoctorStats(doctor.id, 'all')
  }

  const handleStatsFilterChange = async (newFilter) => {
    if (!selectedDoctor) return
    setStatsFilter(newFilter)
    await fetchDoctorStats(selectedDoctor.id, newFilter)
  }

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (currentPage === 1) {
        loadDoctors()
      } else {
        setCurrentPage(1)
      }
    }, 500)
    return () => clearTimeout(timeoutId)
  }, [searchTerm])

    useEffect(() => {
        const isAnyModalOpen = !!(viewingDoctor || selectedDoctor || showRejectModal || showCountsModal || statusModalDoctor || showFeaturedModal)
        
        if (isAnyModalOpen) {
            document.body.style.overflow = 'hidden'
            document.documentElement.style.overflow = 'hidden'
        } else {
            document.body.style.overflow = ''
            document.documentElement.style.overflow = ''
        }
        
        return () => {
            document.body.style.overflow = ''
            document.documentElement.style.overflow = ''
        }
    }, [viewingDoctor, selectedDoctor, showRejectModal, showCountsModal, statusModalDoctor, showFeaturedModal])

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const getAccessModeBadge = (doctor) => {
    const mode = doctor.accessMode || (doctor.isActive ? 'active' : 'hidden')

    if (mode === 'visible_unbookable') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">
          Booking Off
        </span>
      )
    }

    if (mode === 'hidden') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
          Hidden
        </span>
      )
    }

    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
        Active
      </span>
    )
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'verified':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary-surface px-2 py-1 text-[10px] font-semibold text-primary">
            <IoCheckmarkCircleOutline className="h-3 w-3" />
            Verified
          </span>
        )
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700">
            <IoTimeOutline className="h-3 w-3" />
            Pending
          </span>
        )
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-700">
            <IoCloseCircleOutline className="h-3 w-3" />
            Rejected
          </span>
        )
      default:
        return null
    }
  }

  return (
    <section className="flex flex-col gap-2 pb-20 pt-0 px-3 sm:px-0">
      {/* Header */}
      <header className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-2.5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Consultant Doctors</h1>
          <p className="mt-0.5 text-sm text-slate-600">Manage all registered consultant doctors</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/admin/featured-doctors')}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 shadow-sm transition hover:bg-amber-100 active:scale-[0.98]"
          >
            <IoStar className="h-4 w-4 text-amber-500" />
            Featured Positions ({doctorSummary.featured})
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin/doctors/create')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark active:scale-[0.98]"
          >
            <IoAddOutline className="h-4 w-4" />
            Add Consultant Doctor
          </button>
        </div>
      </header>

      {/* Search */}
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
          <IoSearchOutline className="h-5 w-5 text-slate-400" aria-hidden="true" />
        </div>
        <input
          type="text"
          placeholder="Search consultant doctors..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value.trimStart())}
          className="block w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 py-2.5 text-sm placeholder-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <select
        value={typeFilter}
        onChange={(e) => setTypeFilter(e.target.value)}
        className="block w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
        aria-label="Filter by provider type"
      >
        <option value="all">All provider types</option>
        {PROVIDER_TYPE_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      {/* Stats Summary - Clickable Filters */}
      <div className="grid gap-x-5 gap-y-9 pt-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total" value={doctorSummary.total} icon={IoPeopleOutline} hint="All consultant doctors" hintIcon={IoStatsChartOutline} tone="navy" selected={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
        <StatCard label="Verified" value={doctorSummary.verified} icon={IoCheckmarkCircleOutline} hint="Approved profiles" hintIcon={IoCheckmarkCircleOutline} tone="green" selected={statusFilter === 'verified'} onClick={() => setStatusFilter('verified')} />
        <StatCard label="Pending" value={doctorSummary.pending} icon={IoTimeOutline} hint="Waiting for review" hintIcon={IoTimeOutline} tone="orange" selected={statusFilter === 'pending'} onClick={() => setStatusFilter('pending')} />
        <StatCard label="Rejected" value={doctorSummary.rejected} icon={IoCloseCircleOutline} hint="Not approved" hintIcon={IoCloseCircleOutline} tone="red" selected={statusFilter === 'rejected'} onClick={() => setStatusFilter('rejected')} />
      </div>

      {/* Doctors List */}
      <div className="space-y-2">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-slate-600">Loading consultant doctors...</p>
          </div>
        ) : doctors.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-slate-600">No consultant doctors found</p>
          </div>
        ) : (
          <Reorder.Group axis="y" values={doctors} onReorder={handleReorder} className="space-y-2">
            {doctors.map((doctor) => (
              <DoctorItem
                key={doctor.id}
                doctor={doctor}
                getStatusBadge={getStatusBadge}
                handleToggleFeatured={handleToggleFeatured}
                openFeaturedModal={openFeaturedModal}
                getAccessModeBadge={getAccessModeBadge}
                setStatusModalDoctor={setStatusModalDoctor}
                handleDeleteDoctor={handleDeleteDoctor}
                openCountsModal={openCountsModal}
                processingId={processingId}
                handleViewDoctor={handleViewDoctor}
                handleDoctorStatsClick={handleDoctorStatsClick}
                loadingDoctorDetails={loadingDoctorDetails}
                handleApprove={handleApprove}
                handleRejectClick={handleRejectClick}
                formatDate={formatDate}
                navigate={navigate}
                handlePositionUpdate={handlePositionUpdate}
              />
            ))}
          </Reorder.Group>
        )}
      </div>

      {!loading && doctors.length > 0 && (
        <div className="mt-4">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            loading={loading}
          />
        </div>
      )}

      {/* Reject Doctor Modal */}
      {showRejectModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => {
            setShowRejectModal(false)
            setRejectingDoctorId(null)
            setRejectionReason('')
          }}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="text-lg font-semibold text-slate-900">Reject Doctor</h2>
              <button
                onClick={() => {
                  setShowRejectModal(false)
                  setRejectingDoctorId(null)
                  setRejectionReason('')
                }}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <IoCloseOutline className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <p className="text-sm text-slate-600 mb-3">
                  Please provide a reason for rejecting this doctor. This reason will be visible to the doctor.
                </p>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Rejection Reason *
                </label>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Enter the reason for rejection..."
                  rows={4}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20 resize-none"
                />
                {!rejectionReason.trim() && (
                  <p className="mt-1 text-xs text-red-600">Reason is required</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3">
              <button
                onClick={() => {
                  setShowRejectModal(false)
                  setRejectingDoctorId(null)
                  setRejectionReason('')
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={!rejectionReason.trim() || processingId === rejectingDoctorId}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:bg-red-300 disabled:cursor-not-allowed"
              >
                {processingId === rejectingDoctorId ? 'Processing...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Followers & Views Modal */}
      {showCountsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowCountsModal(false)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Manage Followers & Views</h2>
                {countsDoctor && (
                  <p className="text-xs text-slate-500">
                    {countsDoctor.name} · Total Followers: <span className="font-semibold text-primary">{countsForm.followerCount}</span>
                  </p>
                )}
              </div>
              <button
                onClick={() => setShowCountsModal(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <IoCloseOutline className="h-4 w-4" />
              </button>
            </div>

            <div className="flex border-b border-slate-200 px-4 pt-2 gap-4">
              <button
                type="button"
                onClick={() => setFollowersTab('followers')}
                className={`border-b-2 pb-2 text-xs font-semibold transition ${
                  followersTab === 'followers'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Followers ({followersList.length})
              </button>
              <button
                type="button"
                onClick={() => setFollowersTab('counts')}
                className={`border-b-2 pb-2 text-xs font-semibold transition ${
                  followersTab === 'counts'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Counts & Views
              </button>
            </div>

            {followersTab === 'followers' ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Add Follower (Referring User)
                  </label>
                  <div className="relative">
                    <IoSearchOutline className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={followerSearch}
                      onChange={(e) => setFollowerSearch(e.target.value)}
                      placeholder="Search by name, email, or phone..."
                      className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {loadingCandidates ? (
                      <p className="py-2 text-center text-xs text-slate-500">Searching users...</p>
                    ) : candidateFollowers.length === 0 ? (
                      <p className="py-2 text-center text-xs text-slate-400">
                        {followerSearch ? 'No matching users found.' : 'No more users available to add.'}
                      </p>
                    ) : (
                      candidateFollowers.map((candidate) => {
                        const cid = candidate._id || candidate.id
                        const roleLabel = REFERRER_TYPE_OPTIONS.find((o) => o.value === candidate.registeringAs)?.label || 'Doctor'
                        const fullName = `${(candidate.registeringAs || 'doctor') === 'doctor' ? 'Dr. ' : ''}${candidate.firstName || ''} ${candidate.lastName || ''}`.trim()
                        return (
                          <div
                            key={cid}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-800">{fullName}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                {roleLabel} · {candidate.phone || candidate.email}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleAddFollower(candidate)}
                              disabled={followerActionId === cid}
                              className="shrink-0 flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-primary-dark disabled:opacity-50"
                            >
                              <IoAddOutline className="h-3.5 w-3.5" />
                              {followerActionId === cid ? 'Adding...' : 'Add'}
                            </button>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Current Followers ({followersList.length})
                  </h3>
                  {loadingFollowers ? (
                    <p className="py-6 text-center text-xs text-slate-500">Loading followers...</p>
                  ) : followersList.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                      No followers recorded yet for this doctor.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {followersList.map((follower) => {
                        const fid = follower._id || follower.id
                        const roleLabel = REFERRER_TYPE_OPTIONS.find((o) => o.value === follower.registeringAs)?.label || 'Doctor'
                        const fullName = `${(follower.registeringAs || 'doctor') === 'doctor' ? 'Dr. ' : ''}${follower.firstName || ''} ${follower.lastName || ''}`.trim()
                        return (
                          <div
                            key={fid}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="truncate text-xs font-semibold text-slate-900">{fullName}</p>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                  {roleLabel}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-slate-500">
                                {[follower.phone, follower.email].filter(Boolean).join(' · ')}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveFollower(follower)}
                              disabled={followerActionId === fid}
                              className="shrink-0 flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-100 disabled:opacity-50"
                            >
                              <IoTrashOutline className="h-3.5 w-3.5" />
                              {followerActionId === fid ? 'Removing...' : 'Remove'}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="p-4 space-y-4">
                  <p className="text-sm text-slate-600">
                    Manually update follower count and profile view count for this doctor.
                  </p>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Follower Count
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={countsForm.followerCount}
                      onChange={(e) => setCountsForm({ ...countsForm, followerCount: parseInt(e.target.value, 10) || 0 })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Profile Views
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={countsForm.viewCount}
                      onChange={(e) => setCountsForm({ ...countsForm, viewCount: parseInt(e.target.value, 10) || 0 })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3">
                  <button
                    onClick={() => setShowCountsModal(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleUpdateCounts}
                    disabled={updatingCounts}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark disabled:bg-primary/50 disabled:cursor-not-allowed"
                  >
                    {updatingCounts ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {statusModalDoctor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setStatusModalDoctor(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Doctor Access</h2>
                <p className="text-xs text-slate-500 mt-1">{statusModalDoctor.name}</p>
              </div>
              <button
                onClick={() => setStatusModalDoctor(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <IoCloseOutline className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <button
                type="button"
                onClick={() => handleToggleStatus(statusModalDoctor.id, 'active')}
                disabled={processingId === statusModalDoctor.id}
                className="w-full rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-left hover:bg-emerald-100 disabled:opacity-60"
              >
                <p className="text-sm font-semibold text-emerald-800">Active</p>
                <p className="text-xs text-emerald-700 mt-1">Doctor can log in, referring doctors can view the profile, and booking remains enabled.</p>
              </button>

              <button
                type="button"
                onClick={() => handleToggleStatus(statusModalDoctor.id, 'hidden')}
                disabled={processingId === statusModalDoctor.id}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left hover:bg-slate-100 disabled:opacity-60"
              >
                <p className="text-sm font-semibold text-slate-800">Hide From Referring Doctors</p>
                <p className="text-xs text-slate-600 mt-1">Doctor cannot log in, and the profile will be hidden from referring doctors.</p>
              </button>

              <button
                type="button"
                onClick={() => handleToggleStatus(statusModalDoctor.id, 'visible_unbookable')}
                disabled={processingId === statusModalDoctor.id}
                className="w-full rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left hover:bg-amber-100 disabled:opacity-60"
              >
                <p className="text-sm font-semibold text-amber-800">Show But Disable Booking</p>
                <p className="text-xs text-amber-700 mt-1">Doctor cannot log in, card stays visible in listings, but booking and full profile view remain disabled.</p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Doctor Details Modal */}
      {viewingDoctor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setViewingDoctor(null)}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="text-lg font-semibold text-slate-900">Doctor Details</h2>
              <button
                onClick={() => setViewingDoctor(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <IoCloseOutline className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              {loadingDoctorDetails ? (
                <div className="flex items-center justify-center py-8">
                  <p className="text-slate-600">Loading doctor details...</p>
                </div>
              ) : (
                <>
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Basic Information</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-slate-500">Full Name</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {`${viewingDoctor.firstName || ''} ${viewingDoctor.lastName || ''}`.trim() || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Email</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{viewingDoctor.email || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Phone</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{viewingDoctor.phone || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Specialization</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{viewingDoctor.specialization || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Registration Number</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{viewingDoctor.licenseNumber || viewingDoctor.registrationNumber || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Status</p>
                        <div className="mt-1">{getStatusBadge(viewingDoctor.status === 'approved' ? 'verified' : viewingDoctor.status || 'pending')}</div>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Reference Name</p>
                        <p className="mt-1 text-sm font-semibold text-amber-700">
                          {viewingDoctor.referenceName || 'No Reference'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {viewingDoctor.clinicDetails && (
                    <div>
                      <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Clinic Details</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {viewingDoctor.clinicDetails.name && (
                          <div>
                            <p className="text-xs text-slate-500">Clinic Name</p>
                            <p className="mt-1 text-sm font-semibold text-slate-900">{viewingDoctor.clinicDetails.name}</p>
                          </div>
                        )}
                        {viewingDoctor.clinicDetails.address && (
                          <div className="sm:col-span-2">
                            <p className="text-xs text-slate-500">Address</p>
                            <div className="bg-slate-50 rounded-lg p-3 mt-1">
                              <p className="text-sm text-slate-900">
                                {viewingDoctor.clinicDetails.address.line1 || ''}
                                {viewingDoctor.clinicDetails.address.line2 && `, ${viewingDoctor.clinicDetails.address.line2}`}
                                {viewingDoctor.clinicDetails.address.city && `, ${viewingDoctor.clinicDetails.address.city}`}
                                {viewingDoctor.clinicDetails.address.state && `, ${viewingDoctor.clinicDetails.address.state}`}
                                {viewingDoctor.clinicDetails.address.postalCode && ` - ${viewingDoctor.clinicDetails.address.postalCode}`}
                                {viewingDoctor.clinicDetails.address.country && `, ${viewingDoctor.clinicDetails.address.country}`}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Professional Details */}
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Professional Details</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-slate-500">Qualification</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">{viewingDoctor.qualification || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Experience</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {viewingDoctor.experienceYears !== undefined && viewingDoctor.experienceYears !== null
                            ? `${viewingDoctor.experienceYears} years`
                            : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Consultation Fee</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {(viewingDoctor.fees?.inPerson?.final ?? viewingDoctor.consultationFee) > 0
                            ? `₹${viewingDoctor.fees?.inPerson?.final ?? viewingDoctor.consultationFee}`
                            : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Languages</p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {Array.isArray(viewingDoctor.languages) && viewingDoctor.languages.length > 0
                            ? viewingDoctor.languages.join(', ')
                            : 'N/A'}
                        </p>
                      </div>
                      {Array.isArray(viewingDoctor.services) && viewingDoctor.services.length > 0 && (
                        <div className="sm:col-span-2">
                          <p className="text-xs text-slate-500">Services</p>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {viewingDoctor.services.map((service, idx) => (
                              <span key={idx} className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                                {service}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {Array.isArray(viewingDoctor.education) && viewingDoctor.education.some((e) => e?.institution || e?.degree || e?.year) && (
                        <div className="sm:col-span-2">
                          <p className="text-xs text-slate-500">Education</p>
                          <ul className="mt-1 space-y-1">
                            {viewingDoctor.education
                              .filter((e) => e?.institution || e?.degree || e?.year)
                              .map((edu, idx) => (
                                <li key={idx} className="text-sm font-medium text-slate-800">
                                  {[edu.degree, edu.institution, edu.year ? `(${edu.year})` : ''].filter(Boolean).join(' · ')}
                                </li>
                              ))}
                          </ul>
                        </div>
                      )}
                      {viewingDoctor.bio && (
                        <div className="sm:col-span-2">
                          <p className="text-xs text-slate-500">Bio</p>
                          <p className="mt-1 text-sm text-slate-700 bg-slate-50 rounded-lg p-3">{viewingDoctor.bio}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* OPD Timings */}
                  {viewingDoctor.availabilitySlots && (
                    <div>
                      <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">OPD Timings</h3>
                      <OpdSchedule availability={viewingDoctor.availabilitySlots} />
                    </div>
                  )}

                  {/* Clinic / Hospital Images */}
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Clinic / Hospital Images</h3>
                    {Array.isArray(viewingDoctor.clinicDetails?.images) && viewingDoctor.clinicDetails.images.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {viewingDoctor.clinicDetails.images.map((img, idx) => {
                          const src = getFileUrl(img?.url || img)
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => openFileViewer(src, `Clinic Image ${idx + 1}`)}
                              className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                            >
                              <img src={src} alt={`Clinic ${idx + 1}`} className="h-24 w-full object-cover" />
                            </button>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 italic">No clinic images uploaded</p>
                    )}
                  </div>

                  {/* Digital Signature */}
                  {viewingDoctor.digitalSignature?.imageUrl && (
                    <div>
                      <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Digital Signature</h3>
                      <button
                        type="button"
                        onClick={() => openFileViewer(getFileUrl(viewingDoctor.digitalSignature.imageUrl), 'Digital Signature')}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2"
                      >
                        <img
                          src={getFileUrl(viewingDoctor.digitalSignature.imageUrl)}
                          alt="Digital Signature"
                          className="h-20 max-w-xs object-contain"
                        />
                      </button>
                    </div>
                  )}

                  {/* Uploaded Documents */}
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Uploaded Documents</h3>
                    {Array.isArray(viewingDoctor.documents) && viewingDoctor.documents.length > 0 ? (
                      <div className="space-y-2">
                        {viewingDoctor.documents.map((doc, idx) => {
                          const fileUrl = getFileUrl(doc.fileUrl || doc.url || doc.data)
                          return (
                            <div
                              key={idx}
                              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <IoDocumentTextOutline className="h-5 w-5 shrink-0 text-primary" />
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-slate-800">{doc.name || `Document ${idx + 1}`}</p>
                                  {doc.uploadedAt && (
                                    <p className="text-[11px] text-slate-500">
                                      {new Date(doc.uploadedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                                    </p>
                                  )}
                                </div>
                              </div>
                              {fileUrl && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openFileViewer(fileUrl, doc.name || `Document ${idx + 1}`)}
                                    className="rounded-lg bg-blue-50 p-1.5 text-blue-600 hover:bg-blue-100"
                                    title="View Document"
                                  >
                                    <IoEyeOutline className="h-4 w-4" />
                                  </button>
                                  <a
                                    href={fileUrl}
                                    download={doc.name || `document-${idx + 1}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600 hover:bg-emerald-100"
                                    title="Download Document"
                                  >
                                    <IoDownloadOutline className="h-4 w-4" />
                                  </a>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 italic">No documents uploaded</p>
                    )}
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Additional Information</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {viewingDoctor.createdAt && (
                        <div>
                          <p className="text-xs text-slate-500">Registered Date</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {new Date(viewingDoctor.createdAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </p>
                        </div>
                      )}
                      {viewingDoctor.approvedAt && (
                        <div>
                          <p className="text-xs text-slate-500">Approved Date</p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {new Date(viewingDoctor.approvedAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </p>
                        </div>
                      )}
                      {viewingDoctor.rejectionReason && (
                        <div className="sm:col-span-2">
                          <p className="text-xs text-slate-500">Rejection Reason</p>
                          <p className="mt-1 text-sm text-red-600 bg-red-50 p-2 rounded-lg">{viewingDoctor.rejectionReason}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3">
              <button
                onClick={() => setViewingDoctor(null)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Doctor Statistics Modal */}
      {selectedDoctor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => {
            setSelectedDoctor(null)
            setDoctorStats(null)
            setStatsFilter('all')
          }}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-gradient-to-r from-primary/5 to-primary/10">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                  <IoStatsChartOutline className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Doctor Statistics</h2>
                  <p className="text-xs text-slate-600">{selectedDoctor.name}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedDoctor(null)
                  setDoctorStats(null)
                  setStatsFilter('all')
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              >
                <IoCloseOutline className="h-5 w-5" />
              </button>
            </div>

            {/* Filter Buttons */}
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex gap-2">
                <button
                  onClick={() => handleStatsFilterChange('all')}
                  className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${statsFilter === 'all'
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-primary/30 hover:bg-primary/5'
                    }`}
                >
                  <div className="flex items-center justify-center gap-2">
                    <IoCalendarOutline className="h-4 w-4" />
                    All Time
                  </div>
                </button>
                <button
                  onClick={() => handleStatsFilterChange('today')}
                  className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${statsFilter === 'today'
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200 hover:border-primary/30 hover:bg-primary/5'
                    }`}
                >
                  <div className="flex items-center justify-center gap-2">
                    <IoTimeOutline className="h-4 w-4" />
                    Today
                  </div>
                </button>
              </div>
            </div>

            {/* Statistics Content */}
            <div className="p-6 overflow-y-auto flex-1">
              {loadingStats ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-r-transparent"></div>
                  <p className="mt-4 text-sm text-slate-600">Loading statistics...</p>
                </div>
              ) : doctorStats ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-gradient-to-br from-blue-50 to-blue-100/50 p-5 rounded-xl border border-blue-200/50 shadow-sm">
                      <p className="text-sm font-medium text-blue-700 mb-1">Referring Doctors</p>
                      <p className="text-3xl font-black text-blue-900">{doctorStats.stats.totalReferrers}</p>
                      <p className="text-xs text-blue-600 mt-2">{statsFilter === 'today' ? 'Today' : 'All time'}</p>
                    </div>
                    <div className="bg-gradient-to-br from-green-50 to-green-100/50 p-5 rounded-xl border border-green-200/50 shadow-sm">
                      <p className="text-sm font-medium text-green-700 mb-1">Total Referrals</p>
                      <p className="text-3xl font-black text-green-900">{doctorStats.stats.totalReferrals}</p>
                      <p className="text-xs text-green-600 mt-2">{statsFilter === 'today' ? 'Today' : 'All time'}</p>
                    </div>
                  </div>

                  {Object.keys(doctorStats.stats.statusBreakdown || {}).length > 0 && (
                    <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
                      <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                        <IoStatsChartOutline className="h-4 w-4 text-slate-600" />
                        Referral Status Breakdown
                      </h3>
                      <div className="space-y-2">
                        {Object.entries(doctorStats.stats.statusBreakdown).map(([status, count]) => (
                          <div key={status} className="flex items-center justify-between p-3 bg-white rounded-lg border border-slate-200">
                            <ReferralStatusBadge status={status} />
                            <span className="text-lg font-bold text-slate-800">{count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {doctorStats.referrers?.length > 0 && (
                    <div className="bg-white p-5 rounded-xl border border-slate-200">
                      <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                        <IoPeopleOutline className="h-4 w-4 text-slate-600" />
                        Referring Doctors ({doctorStats.referrers.length})
                      </h3>
                      <div className="space-y-3 max-h-96 overflow-y-auto">
                        {doctorStats.referrers.map((gp, index) => (
                          <div key={gp.referrerId} className="border border-slate-200 rounded-lg overflow-hidden">
                            <div
                              className="p-4 bg-slate-50 cursor-pointer hover:bg-slate-100 transition flex items-center justify-between"
                              onClick={() => setSelectedPatient(selectedPatient === gp.referrerId ? null : gp.referrerId)}
                            >
                              <div className="flex items-center gap-2">
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                                  <span className="text-xs font-bold text-primary">{index + 1}</span>
                                </div>
                                <div>
                                  <h4 className="text-sm font-bold text-slate-900">Dr. {gp.name}{gp.degree ? ` (${gp.degree})` : ''}</h4>
                                  <p className="text-xs text-slate-500">{gp.totalReferrals} referral{gp.totalReferrals !== 1 ? 's' : ''}{gp.phone ? ` · ${gp.phone}` : ''}</p>
                                </div>
                              </div>
                              {selectedPatient === gp.referrerId ? <IoChevronUpOutline className="h-5 w-5 text-slate-400" /> : <IoChevronDownOutline className="h-5 w-5 text-slate-400" />}
                            </div>
                            {selectedPatient === gp.referrerId && (
                              <div className="p-4 bg-white border-t border-slate-200 space-y-2">
                                {gp.referrals.map((r) => (
                                  <div key={r.referralId} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
                                    <div>
                                      <p className="text-xs font-bold text-slate-900">{r.patientName}</p>
                                      <p className="text-[10px] text-slate-500 mt-0.5">{new Date(r.createdAt).toLocaleDateString()}</p>
                                    </div>
                                    <ReferralStatusBadge status={r.status} />
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-sm text-slate-600">Failed to load statistics</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4 bg-slate-50/50">
              <button
                onClick={() => {
                  setSelectedDoctor(null)
                  setDoctorStats(null)
                  setStatsFilter('all')
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Featured Doctors Position Manager Modal */}
      {showFeaturedModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => !savingFeaturedOrder && closeFeaturedModal()}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                  <IoStar className="h-5 w-5 text-amber-500" />
                  Manage Featured Doctors Position
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Drag rows, use arrows, or enter a position number (1 = first on Home screen).
                </p>
              </div>
              <button
                type="button"
                disabled={savingFeaturedOrder}
                onClick={closeFeaturedModal}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
              >
                <IoCloseOutline className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loadingFeatured ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Loading featured doctors...
                </div>
              ) : featuredDoctorsList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center">
                  <IoStarOutline className="mx-auto h-10 w-10 text-slate-300" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">No featured doctors yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Click the star icon on any verified doctor card to add them to Featured Doctors.
                  </p>
                </div>
              ) : (
                <Reorder.Group
                  axis="y"
                  values={featuredDoctorsList}
                  onReorder={handleFeaturedReorder}
                  className="space-y-2.5"
                >
                  {featuredDoctorsList.map((doc, index) => (
                    <FeaturedDoctorReorderItem
                      key={doc._id || doc.id}
                      doc={doc}
                      index={index}
                      total={featuredDoctorsList.length}
                      draftValue={featuredPositionDrafts[doc._id || doc.id] ?? String(index + 1)}
                      onDraftChange={(val) =>
                        setFeaturedPositionDrafts((prev) => ({
                          ...prev,
                          [doc._id || doc.id]: val,
                        }))
                      }
                      onCommitPosition={(val) => setFeaturedDoctorPosition(index, val)}
                      onMoveUp={() => moveFeaturedDoctor(index, -1)}
                      onMoveDown={() => moveFeaturedDoctor(index, 1)}
                      onRemove={() => handleRemoveFeaturedFromModal(doc._id || doc.id)}
                      disabled={savingFeaturedOrder || processingId === (doc._id || doc.id)}
                    />
                  ))}
                </Reorder.Group>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-5 py-3.5">
              <span className="text-xs text-slate-500">
                {featuredDoctorsList.length} featured {featuredDoctorsList.length === 1 ? 'doctor' : 'doctors'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingFeaturedOrder}
                  onClick={closeFeaturedModal}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                {featuredDoctorsList.length > 0 && (
                  <button
                    type="button"
                    disabled={savingFeaturedOrder || loadingFeatured}
                    onClick={handleSaveFeaturedOrder}
                    className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-dark disabled:bg-primary/40 disabled:cursor-not-allowed"
                  >
                    {savingFeaturedOrder ? 'Saving...' : 'Save Positions'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default AdminDoctors

const DoctorItem = ({
  doctor,
  getStatusBadge,
  getAccessModeBadge,
  handleToggleFeatured,
  openFeaturedModal,
  setStatusModalDoctor,
  handleDeleteDoctor,
  processingId,
  handleViewDoctor,
  handleDoctorStatsClick,
  loadingDoctorDetails,
  handleApprove,
  handleRejectClick,
  formatDate,
  navigate,
  openCountsModal,
  handlePositionUpdate
}) => {
  const dragControls = useDragControls()
  const [positionDraft, setPositionDraft] = useState(String(doctor.sortOrder ?? 0))

  useEffect(() => {
    setPositionDraft(String(doctor.sortOrder ?? 0))
  }, [doctor.sortOrder])

  const commitPosition = () => {
    const parsed = parseInt(positionDraft, 10)
    if (Number.isNaN(parsed) || parsed < 0) {
      setPositionDraft(String(doctor.sortOrder ?? 0))
      return
    }
    if (parsed !== (doctor.sortOrder ?? 0)) {
      handlePositionUpdate(doctor.id, parsed)
    }
  }

  return (
    <Reorder.Item
      value={doctor}
      dragListener={false}
      dragControls={dragControls}
      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm hover:shadow-md cursor-default select-none relative z-0"
    >
      <div className="flex items-start gap-4">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-surface cursor-grab active:cursor-grabbing touch-none"
          onPointerDown={(e) => dragControls.start(e)}
        >
          <IoMenuOutline className="h-6 w-6 text-primary" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-semibold text-slate-900">{doctor.name}</h3>
              {doctor.isCentre && doctor.doctorName && (
                <p className="mt-0.5 text-xs font-semibold text-secondary">Doctor: Dr. {doctor.doctorName}</p>
              )}
              <p className="mt-0.5 text-sm font-medium text-primary">{doctor.specialty}</p>
              <div className="mt-1.5 space-y-1 text-sm text-slate-600">
                <div className="flex items-start gap-2">
                  <IoLocationOutline className="h-4 w-4 shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    {doctor.clinic && (
                      <p className="font-semibold text-slate-900">{doctor.clinic}</p>
                    )}
                    {doctor.location && (
                      <p className="text-slate-600 text-sm">{doctor.location}</p>
                    )}
                    {!doctor.clinic && !doctor.location && (
                      <span className="text-slate-400 text-sm">No address available</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <IoMailOutline className="h-4 w-4 shrink-0" />
                  <span className="truncate">{doctor.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <IoCallOutline className="h-4 w-4 shrink-0" />
                  <span>{doctor.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <IoPersonOutline className="h-4 w-4 shrink-0 text-amber-600" />
                  <span className="font-medium text-amber-700 text-xs">Reference: <span className={doctor.referenceName ? "text-slate-900" : "text-slate-400 italic"}>{doctor.referenceName || 'No Reference'}</span></span>
                </div>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                  title="Consultant doctor position number (lower appears first)"
                >
                  <span className="text-slate-500">Position #</span>
                  <input
                    type="number"
                    min={0}
                    value={positionDraft}
                    disabled={processingId === doctor.id}
                    onChange={(e) => setPositionDraft(e.target.value)}
                    onBlur={commitPosition}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        commitPosition()
                        e.currentTarget.blur()
                      }
                    }}
                    aria-label={`Position number for ${doctor.name}`}
                    className="w-11 rounded border border-slate-200 bg-white px-1 py-0.5 text-center text-[11px] font-bold text-slate-900 focus:border-primary focus:outline-none disabled:opacity-60"
                  />
                </div>
                {getStatusBadge(doctor.status)}
                {doctor.status === 'verified' && getAccessModeBadge(doctor)}
                {doctor.status === 'verified' && (
                  <div className="flex items-center gap-1.5">
                    {doctor.isFeatured && (
                      <button
                        type="button"
                        onClick={() => navigate('/admin/featured-doctors')}
                        className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-100 transition"
                        title="Manage featured position"
                      >
                        Pos #{doctor.featuredOrder > 0 ? doctor.featuredOrder : 'Auto'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleFeatured(doctor.id, doctor.isFeatured)}
                      disabled={processingId === doctor.id}
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${doctor.isFeatured
                        ? 'bg-amber-100 text-amber-500 hover:bg-amber-200'
                        : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                        }`}
                      title={doctor.isFeatured ? 'Featured Doctor (click to remove)' : 'Set as Featured'}
                    >
                      {doctor.isFeatured ? (
                        <IoStar className="h-5 w-5" />
                      ) : (
                        <IoStarOutline className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                )}
                {doctor.status === 'verified' && (
                   <button
                   type="button"
                   onClick={() => setStatusModalDoctor(doctor)}
                   disabled={processingId === doctor.id}
                   className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${doctor.accessMode === 'active'
                     ? 'bg-green-100 text-green-600 hover:bg-green-200'
                     : doctor.accessMode === 'visible_unbookable'
                       ? 'bg-amber-100 text-amber-600 hover:bg-amber-200'
                       : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                     }`}
                   title="Manage Doctor Access"
                 >
                   {doctor.accessMode === 'active' ? (
                     <IoToggle className="h-5 w-5" />
                   ) : (
                     <IoToggleOutline className="h-5 w-5" />
                   )}
                 </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 sm:gap-2 md:mt-2 md:justify-end">
                <button
                  type="button"
                  onClick={() => handleViewDoctor(doctor.id)}
                  disabled={loadingDoctorDetails}
                  className="flex items-center gap-1 rounded-lg bg-slate-600 px-2 sm:px-3 py-1 text-xs font-semibold text-white hover:bg-slate-700 disabled:bg-slate-300 disabled:cursor-not-allowed"
                >
                  <IoEyeOutline className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">View</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDoctorStatsClick(doctor)}
                  className="flex items-center gap-1 rounded-lg bg-primary px-2 sm:px-3 py-1 text-xs font-semibold text-white hover:bg-primary-dark transition"
                >
                  <IoStatsChartOutline className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Stats</span>
                </button>

                {doctor.status === 'verified' && (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/doctors/edit/${doctor.id}`)}
                      className="flex items-center gap-1 rounded-lg bg-blue-600 px-2 sm:px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <IoPencilOutline className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openCountsModal(doctor)}
                      className="flex items-center gap-1 rounded-lg bg-purple-600 px-2 sm:px-3 py-1 text-xs font-semibold text-white hover:bg-purple-700"
                    >
                      <IoPeopleOutline className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Followers</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoctor(doctor.id)}
                      disabled={processingId === doctor.id}
                      className="flex items-center gap-1 rounded-lg bg-red-600 px-2 sm:px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:bg-red-300"
                    >
                      <IoTrashOutline className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Delete</span>
                    </button>
                  </>
                )}

                {doctor.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleApprove(doctor.id)}
                      disabled={processingId === doctor.id}
                      className="rounded-lg bg-primary px-2 sm:px-3 py-1 text-xs font-semibold text-white hover:bg-primary-dark disabled:bg-primary/30 disabled:cursor-not-allowed"
                    >
                      {processingId === doctor.id ? 'Processing...' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectClick(doctor.id)}
                      disabled={processingId === doctor.id}
                      className="rounded-lg bg-red-600 px-2 sm:px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:bg-red-300 disabled:cursor-not-allowed"
                    >
                      Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium">
            <span className="flex items-center gap-1 text-slate-500">
              <IoPeopleOutline className="h-3 w-3" />
              Followers: <span className="text-primary font-bold">{doctor.followersCount}</span>
            </span>
            <span className="flex items-center gap-1 text-slate-500">
              <IoEyeOutline className="h-3 w-3" />
              Views: <span className="text-blue-600 font-bold">{doctor.profileViews}</span>
            </span>
            <PlanBadge subscription={doctor.subscription} />
            <span className="ml-auto text-slate-400">Registered: {formatDate(doctor.registeredAt)}</span>
          </div>
        </div>
      </div>
    </Reorder.Item>
  )
}

const FeaturedDoctorReorderItem = ({
  doc,
  index,
  total,
  draftValue,
  onDraftChange,
  onCommitPosition,
  onMoveUp,
  onMoveDown,
  onRemove,
  disabled,
}) => {
  const dragControls = useDragControls()
  const fullName = `${doc.firstName || ''} ${doc.lastName || ''}`.trim() || 'Doctor'
  const isVisibleOnHome = doc.status === 'approved' && doc.isActive !== false && doc.accessMode !== 'hidden'

  return (
    <Reorder.Item
      value={doc}
      dragListener={false}
      dragControls={dragControls}
      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm select-none"
    >
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 cursor-grab active:cursor-grabbing touch-none"
        onPointerDown={(e) => !disabled && dragControls.start(e)}
        title="Drag to reorder"
      >
        <IoMenuOutline className="h-5 w-5" />
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <span className="text-xs font-semibold text-slate-400">#</span>
        <input
          type="number"
          min={1}
          max={total}
          value={draftValue}
          disabled={disabled}
          onChange={(e) => onDraftChange(e.target.value)}
          onBlur={(e) => onCommitPosition(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onCommitPosition(e.currentTarget.value)
              e.currentTarget.blur()
            }
          }}
          aria-label={`Position for ${fullName}`}
          className="w-12 rounded-lg border border-slate-300 bg-slate-50 px-1.5 py-1 text-center text-xs font-bold text-slate-800 focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-slate-900">{fullName}</p>
          {!isVisibleOnHome && (
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
              Hidden/Unapproved
            </span>
          )}
        </div>
        <p className="truncate text-xs text-slate-500">
          {doc.specialization || 'Consultant'}
          {doc.clinicDetails?.name ? ` · ${doc.clinicDetails.name}` : ''}
        </p>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onMoveUp}
          disabled={disabled || index === 0}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
          title="Move up"
        >
          <IoChevronUpOutline className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onMoveDown}
          disabled={disabled || index === total - 1}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed"
          title="Move down"
        >
          <IoChevronDownOutline className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-35 disabled:cursor-not-allowed"
          title="Remove from Featured"
        >
          <IoCloseOutline className="h-4 w-4" />
        </button>
      </div>
    </Reorder.Item>
  )
}
