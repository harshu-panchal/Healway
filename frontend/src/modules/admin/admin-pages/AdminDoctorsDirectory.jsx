import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoSearchOutline,
  IoPersonOutline,
  IoMailOutline,
  IoCallOutline,
  IoLocationOutline,
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoEyeOutline,
  IoCreateOutline,
  IoCloseOutline,
  IoMedicalOutline,
  IoSchoolOutline,
  IoBriefcaseOutline,
  IoDocumentTextOutline,
  IoPeopleOutline,
  IoStatsChartOutline,
  IoLanguageOutline,
  IoBusinessOutline,
  IoDownloadOutline,
  IoCardOutline,
  IoAddOutline,
  IoTrashOutline,
} from 'react-icons/io5'
import { TbStethoscope } from 'react-icons/tb'
import StatCard from '../admin-components/StatCard'
import Pagination from '../../../components/Pagination'
import SearchableSelect from '../../../components/SearchableSelect'
import { useToast } from '../../../contexts/ToastContext'
import adminService, {
  getDoctors,
  getDoctorById,
  getUsers,
  getUserById,
  getAdminReferrals,
  getAdminSubscriptions,
  deleteDoctor,
  deleteUser,
  deleteDirectoryDoctor,
} from '../admin-services/adminService'
import { confirmDialog } from '../../../utils/dialog'
import {
  getProviderTypeLabel,
  getCentreKindLabel,
  isCentreProvider,
  REFERRER_TYPE_OPTIONS,
} from '../../../utils/providerTypes'
import { REFERRAL_STATUS_META } from '../../../utils/referralStatus'
import { getFileUrl } from '../../../utils/apiClient'
import { openFileViewer } from '../../../utils/fileViewer'

const ITEMS_PER_PAGE = 12
const EXCLUDED_FILTER_SPECIALTIES = new Set([
  'general physician',
  'laboratories',
  'radiology centres',
  'skin',
  'surgeon',
  'neuro & spine surgeon',
])

const formatDate = (dateString) => {
  if (!dateString) return '—'
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const formatFullAddress = (clinicDetails) => {
  const addr = clinicDetails?.address
  if (!addr) return ''
  return [addr.line1, addr.line2, addr.city, addr.state, addr.postalCode, addr.country]
    .filter(Boolean)
    .join(', ')
}

const escapeCsv = (value) => {
  if (value === null || value === undefined) return ''
  const str = String(value).replace(/\r?\n/g, ' ')
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

const downloadCsvFile = (filename, rows) => {
  const csvContent = '\uFEFF' + rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const getSubscriptionSummary = (subscription, subscriptionHistory = []) => {
  const latestSub = subscriptionHistory[0] || null
  const planCode = subscription?.planCode || latestSub?.planCode || latestSub?.plan?.code || ''
  const expiresAt = subscription?.expiresAt || latestSub?.expiresAt || null
  const startsAt = subscription?.startsAt || latestSub?.startsAt || null
  const isActive = expiresAt ? new Date(expiresAt) > new Date() : latestSub?.status === 'active'
  const statusLabel = planCode
    ? isActive
      ? 'Active'
      : latestSub?.status || 'Expired'
    : 'No Plan'

  return {
    planCode: planCode || 'None',
    status: statusLabel,
    isActive,
    startsAt,
    expiresAt,
    amount: latestSub?.finalAmount ?? latestSub?.amount ?? null,
    history: subscriptionHistory,
  }
}

const summarizeReferrals = (referralsList = []) => {
  let visited = 0
  let pending = 0
  let cancelled = 0

  referralsList.forEach((r) => {
    if (r.status === 'visited' || r.status === 'completed') visited += 1
    else if (r.status === 'cancelled') cancelled += 1
    else pending += 1
  })

  return {
    totalBookings: referralsList.length,
    visitedCount: visited,
    pendingCount: pending,
    cancelledCount: cancelled,
  }
}

const normalizeConsultantDoctor = (doc, referralsByProvider, subscriptionsByDoctor) => {
  const id = String(doc._id || doc.id || '')
  const personName = `${doc.firstName || ''} ${doc.lastName || ''}`.trim()
  const isCentre = isCentreProvider(doc)
  const centreName = doc.clinicDetails?.name?.trim() || ''
  const fullName = isCentre ? (centreName || personName || 'N/A') : (personName || centreName || 'N/A')
  const rawStatus = doc.status === 'approved' ? 'verified' : (doc.status || 'pending')
  const referralsList = referralsByProvider.get(id) || []
  const bookingStats = summarizeReferrals(referralsList)
  const subSummary = getSubscriptionSummary(doc.subscription, subscriptionsByDoctor.get(id) || [])

  return {
    key: `consultant-${id}`,
    id,
    sourceType: 'consultant',
    category: 'consultant',
    categoryLabel: 'Consultant Doctor',
    subTypeLabel: getProviderTypeLabel(doc.providerType),
    isCentre,
    centreLabel: isCentre ? getCentreKindLabel(doc) : '',
    personName,
    name: fullName,
    email: doc.email || '',
    phone: doc.phone || '',
    specialtyOrProfession: doc.specialization || getProviderTypeLabel(doc.providerType),
    degreeOrQualification: doc.qualification || '',
    clinicName: doc.clinicDetails?.name || '',
    location: formatFullAddress(doc.clinicDetails),
    experienceYears: doc.experienceYears ?? null,
    consultationFee: doc.consultationFee ?? null,
    licenseNumber: doc.licenseNumber || '',
    status: rawStatus,
    isActive: doc.isActive !== false,
    accessMode: doc.accessMode || (doc.isActive === false ? 'hidden' : 'active'),
    profileImage: doc.profileImage || '',
    referenceName: doc.referenceName || '',
    referralCode: doc.referralCode || '',
    referralCount: bookingStats.totalBookings,
    referralsList,
    bookingStats,
    followersCount: doc.followersCount ?? doc.followerCount ?? 0,
    viewsCount: doc.profileViews ?? doc.viewCount ?? 0,
    isFeatured: Boolean(doc.isFeatured),
    subscription: subSummary,
    registeredAt: doc.createdAt || '',
    raw: doc,
  }
}

const normalizeReferringUser = (user, referralsByReferrer) => {
  const id = String(user._id || user.id || '')
  const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'N/A'
  const registeringAs = user.registeringAs || 'doctor'
  const isDoctorRole = registeringAs === 'doctor'
  const subTypeLabel = REFERRER_TYPE_OPTIONS.find((o) => o.value === registeringAs)?.label || 'Doctor'
  const referralsList = referralsByReferrer.get(id) || []
  const bookingStats = summarizeReferrals(referralsList)

  return {
    key: `referrer-${id}`,
    id,
    sourceType: 'referrer',
    category: isDoctorRole ? 'referring_doctor' : 'supporting_partner',
    categoryLabel: isDoctorRole ? 'Referring Doctor / GP' : 'Supporting Partner',
    subTypeLabel,
    name: fullName,
    email: user.email || '',
    phone: user.phone || '',
    specialtyOrProfession: user.profession || subTypeLabel,
    degreeOrQualification: user.degree || user.qualification || '',
    clinicName: '',
    location: '',
    experienceYears: user.experienceYears ?? null,
    consultationFee: null,
    licenseNumber: '',
    status: user.isActive === false ? 'inactive' : 'active',
    isActive: user.isActive !== false,
    accessMode: user.isActive === false ? 'inactive' : 'active',
    profileImage: user.profileImage || '',
    referenceName: user.referenceName || '',
    referralCode: user.referralCode || '',
    referralCount: bookingStats.totalBookings || user.referralCount || 0,
    referralsList,
    bookingStats,
    followersCount: null,
    viewsCount: null,
    isFeatured: false,
    subscription: null,
    registeredAt: user.createdAt || '',
    raw: user,
  }
}

const normalizeDirectoryEntry = (entry) => ({
  key: `directory-${entry._id}`,
  id: String(entry._id),
  sourceType: 'directory',
  category: 'directory',
  categoryLabel: 'Directory Doctor',
  subTypeLabel: entry.specialization || 'Directory',
  name: entry.name || 'Doctor',
  email: '',
  phone: entry.phone || '',
  specialtyOrProfession: entry.specialization || '',
  degreeOrQualification: '',
  clinicName: entry.clinicName || '',
  location: entry.address || '',
  experienceYears: null,
  consultationFee: null,
  licenseNumber: '',
  status: 'verified',
  isActive: true,
  accessMode: 'active',
  profileImage: entry.profileImage || '',
  referenceName: '',
  referralCode: '',
  referralCount: 0,
  referralsList: [],
  bookingStats: { totalBookings: 0, visitedCount: 0, pendingCount: 0, cancelledCount: 0 },
  followersCount: null,
  viewsCount: null,
  isFeatured: false,
  subscription: null,
  registeredAt: entry.createdAt || '',
  raw: entry,
})

const StatusBadge = ({ status }) => {
  const styles = {
    verified: 'bg-emerald-50 text-emerald-700',
    active: 'bg-emerald-50 text-emerald-700',
    pending: 'bg-blue-50 text-blue-700',
    rejected: 'bg-red-50 text-red-700',
    inactive: 'bg-slate-100 text-slate-600',
  }
  const labels = {
    verified: 'Verified',
    active: 'Active',
    pending: 'Pending',
    rejected: 'Rejected',
    inactive: 'Inactive',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${styles[status] || 'bg-slate-100 text-slate-600'}`}>
      {labels[status] || status}
    </span>
  )
}

const DetailRow = ({ label, value }) => (
  <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
    <p className="mt-0.5 text-sm font-medium text-slate-900 break-words">{value || '—'}</p>
  </div>
)

const AdminDoctorsDirectory = () => {
  const toast = useToast()
  const navigate = useNavigate()

  const [entries, setEntries] = useState([])
  const [specialtiesList, setSpecialtiesList] = useState([])
  const [directorySpecializations, setDirectorySpecializations] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [specialtyFilter, setSpecialtyFilter] = useState('all')
  const [directorySpecFilter, setDirectorySpecFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)

  const [selectedEntry, setSelectedEntry] = useState(null)
  const [detailedRecord, setDetailedRecord] = useState(null)
  const [loadingDetails, setLoadingDetails] = useState(false)

  const [showSpecModal, setShowSpecModal] = useState(false)
  const [specForm, setSpecForm] = useState({ name: '', description: '', symptoms: '' })
  const [savingSpec, setSavingSpec] = useState(false)

  const [showAddDoctorModal, setShowAddDoctorModal] = useState(false)
  const [doctorForm, setDoctorForm] = useState({
    name: '',
    specialization: '',
    clinicName: '',
    address: '',
    phone: '',
    profileImage: null,
    previewUrl: '',
  })
  const [savingDoctor, setSavingDoctor] = useState(false)
  const [deletingKey, setDeletingKey] = useState('')

  const resetDoctorForm = () => {
    if (doctorForm.previewUrl) URL.revokeObjectURL(doctorForm.previewUrl)
    setDoctorForm({
      name: '',
      specialization: '',
      clinicName: '',
      address: '',
      phone: '',
      profileImage: null,
      previewUrl: '',
    })
  }

  const handleAddDirectoryDoctor = async (e) => {
    e.preventDefault()
    if (savingDoctor) return
    const name = doctorForm.name.trim()
    const specialization = doctorForm.specialization.trim()
    const address = doctorForm.address.trim()
    const phone = doctorForm.phone.replace(/\D/g, '').slice(0, 10)

    if (!name || !specialization || !address || phone.length < 10) {
      toast.error('Please enter Doctor Name, Speciality, Clinic/Hospital Address, and 10-digit Contact Number')
      return
    }

    try {
      setSavingDoctor(true)
      const fd = new FormData()
      fd.append('name', name)
      fd.append('specialization', specialization)
      if (doctorForm.clinicName.trim()) fd.append('clinicName', doctorForm.clinicName.trim())
      fd.append('address', address)
      fd.append('phone', phone)
      if (doctorForm.profileImage) fd.append('profileImage', doctorForm.profileImage)

      const res = await adminService.addDirectoryDoctor(fd)
      if (res?.success) {
        toast.success('Doctor added to directory successfully')
        resetDoctorForm()
        setShowAddDoctorModal(false)
        loadDirectory()
      } else {
        toast.error(res?.message || 'Failed to add doctor to directory')
      }
    } catch (error) {
      toast.error(error?.message || 'Failed to add doctor to directory')
    } finally {
      setSavingDoctor(false)
    }
  }

  const handleDeleteEntry = async (item) => {
    const confirmed = await confirmDialog({
      title: 'Delete profile',
      message: `Are you sure you want to delete ${item.name}? This action cannot be undone.`,
      confirmText: 'Delete',
      danger: true,
    })
    if (!confirmed) return

    try {
      setDeletingKey(item.key)
      if (item.sourceType === 'directory') {
        await deleteDirectoryDoctor(item.id)
      } else if (item.sourceType === 'consultant') {
        await deleteDoctor(item.id)
      } else {
        await deleteUser(item.id)
      }
      setEntries((prev) => prev.filter((e) => e.key !== item.key))
      toast.success(`${item.name} deleted successfully`)
    } catch (error) {
      toast.error(error?.message || 'Failed to delete profile')
    } finally {
      setDeletingKey('')
    }
  }

  const handleCreateSpecialization = async (e) => {
    e.preventDefault()
    if (savingSpec) return
    if (!specForm.name.trim()) {
      toast.error('Please enter a specialization name')
      return
    }
    try {
      setSavingSpec(true)
      const res = await adminService.createDirectorySpecialization({
        name: specForm.name.trim(),
        description: specForm.description.trim(),
        symptoms: specForm.symptoms.trim(),
      })
      if (res?.success) {
        const addedName = res?.data?.name || specForm.name.trim()
        toast.success(`Directory specialization "${addedName}" added successfully`)
        setDirectorySpecializations((prev) =>
          prev.some((s) => s.toLowerCase() === addedName.toLowerCase()) ? prev : [...prev, addedName]
        )
        setSpecForm({ name: '', description: '', symptoms: '' })
        setShowSpecModal(false)
      } else {
        toast.error(res?.message || 'Failed to add directory specialization')
      }
    } catch (error) {
      toast.error(error?.message || 'Failed to add directory specialization')
    } finally {
      setSavingSpec(false)
    }
  }

  useEffect(() => {
    if (!selectedEntry) return undefined
    const prevHtmlOverflow = document.documentElement.style.overflow
    const prevBodyOverflow = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow
      document.body.style.overflow = prevBodyOverflow
    }
  }, [selectedEntry])

  useEffect(() => {
    loadDirectory()
  }, [])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, specialtyFilter, directorySpecFilter, statusFilter])

  const loadDirectory = async () => {
    try {
      setLoading(true)
      const [doctorsRes, usersRes, referralsData, subsData, specsRes, dirSpecsRes, publicDirRes] = await Promise.all([
        getDoctors({ page: 1, limit: 1000 }),
        getUsers({ page: 1, limit: 1000 }),
        getAdminReferrals({ page: 1, limit: 2000 }).catch(() => ({ items: [] })),
        getAdminSubscriptions({ page: 1, limit: 1000 }).catch(() => ({ items: [] })),
        adminService.getAllSpecialties().catch(() => ({ data: [] })),
        adminService.getDirectorySpecializations().catch(() => ({ data: [] })),
        adminService.getPublicDirectoryDoctors().catch(() => ({ data: { items: [] } })),
      ])

      if (Array.isArray(specsRes?.data)) {
        setSpecialtiesList(specsRes.data.map((s) => s.name).filter(Boolean))
      }
      if (Array.isArray(dirSpecsRes?.data)) {
        setDirectorySpecializations(dirSpecsRes.data.map((s) => s.name).filter(Boolean))
      }

      const referralsByProvider = new Map()
      const referralsByReferrer = new Map()
      ;(referralsData?.items || []).forEach((ref) => {
        const providerId = String(ref?.provider?._id || ref?.provider?.id || ref?.provider || '')
        const referrerId = String(ref?.referrer?._id || ref?.referrer?.id || ref?.referrer || '')
        if (providerId) {
          if (!referralsByProvider.has(providerId)) referralsByProvider.set(providerId, [])
          referralsByProvider.get(providerId).push(ref)
        }
        if (referrerId) {
          if (!referralsByReferrer.has(referrerId)) referralsByReferrer.set(referrerId, [])
          referralsByReferrer.get(referrerId).push(ref)
        }
      })

      const subscriptionsByDoctor = new Map()
      ;(subsData?.items || []).forEach((sub) => {
        const docId = String(sub?.doctor?._id || sub?.doctor?.id || sub?.doctor || sub?.provider?._id || '')
        if (!docId) return
        if (!subscriptionsByDoctor.has(docId)) subscriptionsByDoctor.set(docId, [])
        subscriptionsByDoctor.get(docId).push(sub)
      })

      const consultantItems = (doctorsRes?.data?.items || []).map((doc) =>
        normalizeConsultantDoctor(doc, referralsByProvider, subscriptionsByDoctor)
      )
      const referrerItems = (usersRes?.data?.items || []).map((user) =>
        normalizeReferringUser(user, referralsByReferrer)
      )

      const directoryOnlyItems = (publicDirRes?.data?.items || [])
        .filter((item) => item.source === 'directory')
        .map(normalizeDirectoryEntry)

      const merged = [...directoryOnlyItems, ...consultantItems, ...referrerItems].sort((a, b) => {
        const timeA = a.registeredAt ? new Date(a.registeredAt).getTime() : 0
        const timeB = b.registeredAt ? new Date(b.registeredAt).getTime() : 0
        return timeB - timeA
      })

      setEntries(merged)
    } catch (error) {
      console.error('Error loading doctors directory:', error)
      toast.error(error?.message || 'Failed to load doctors directory')
    } finally {
      setLoading(false)
    }
  }

  const handleViewFullDetails = async (entry) => {
    setSelectedEntry(entry)
    setDetailedRecord(entry.raw || null)
    try {
      setLoadingDetails(true)
      if (entry.sourceType === 'consultant') {
        const res = await getDoctorById(entry.id)
        if (res?.success && res?.data) {
          setDetailedRecord(res.data)
        }
      } else {
        const res = await getUserById(entry.id)
        if (res?.success && res?.data) {
          setDetailedRecord(res.data)
        }
      }
    } catch (error) {
      console.error('Error fetching full details:', error)
      toast.error(error?.message || 'Could not load complete profile details')
    } finally {
      setLoadingDetails(false)
    }
  }

  const doctorEntries = useMemo(
    () => entries.filter((e) => e.category !== 'supporting_partner'),
    [entries]
  )

  const specialtyStats = useMemo(() => {
    const map = new Map()

    specialtiesList.forEach((name) => {
      const clean = String(name || '').trim()
      if (!clean) return
      const key = clean.toLowerCase()
      if (!map.has(key)) {
        map.set(key, { name: clean, count: 0 })
      }
    })

    doctorEntries.forEach((item) => {
      const spec = String(item.specialtyOrProfession || '').trim() || 'Unspecified'
      const key = spec.toLowerCase()
      if (!map.has(key)) {
        map.set(key, { name: spec, count: 0 })
      }
      map.get(key).count += 1
    })

    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [doctorEntries, specialtiesList])

  const directorySpecStats = useMemo(() => {
    const map = new Map()
    directorySpecializations.forEach((name) => {
      const clean = String(name || '').trim()
      if (!clean) return
      const key = clean.toLowerCase()
      if (!map.has(key)) {
        map.set(key, { name: clean, count: 0 })
      }
    })

    doctorEntries.forEach((item) => {
      const spec = String(item.specialtyOrProfession || '').trim().toLowerCase()
      if (spec && map.has(spec)) {
        map.get(spec).count += 1
      }
    })

    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [doctorEntries, directorySpecializations])

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()

    return doctorEntries.filter((item) => {
      if (specialtyFilter !== 'all') {
        const itemSpec = String(item.specialtyOrProfession || '').trim().toLowerCase() || 'unspecified'
        if (itemSpec !== specialtyFilter.toLowerCase()) return false
      }

      if (directorySpecFilter !== 'all') {
        const itemSpec = String(item.specialtyOrProfession || '').trim().toLowerCase()
        if (itemSpec !== directorySpecFilter.toLowerCase()) return false
      }

      if (statusFilter !== 'all') {
        if (statusFilter === 'verified_active') {
          if (item.status !== 'verified' && item.status !== 'active') return false
        } else if (item.status !== statusFilter) {
          return false
        }
      }

      if (!q) return true

      const searchable = [
        item.name,
        item.email,
        item.phone,
        item.categoryLabel,
        item.subTypeLabel,
        item.specialtyOrProfession,
        item.degreeOrQualification,
        item.clinicName,
        item.location,
        item.licenseNumber,
        item.referenceName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return searchable.includes(q)
    })
  }, [doctorEntries, specialtyFilter, directorySpecFilter, statusFilter, searchTerm])

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / ITEMS_PER_PAGE))
  const paginatedEntries = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return filteredEntries.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredEntries, currentPage])

  const handleBulkExportExcel = () => {
    if (!filteredEntries.length) {
      toast.error('No records to export')
      return
    }

    const headers = [
      'Name',
      'Category',
      'Sub-Type',
      'Email',
      'Phone',
      'Status',
      'Registered On',
      'Specialization / Profession',
      'Degree / Qualification',
      'License Number',
      'Experience (Years)',
      'Consultation Fee (INR)',
      'Clinic / Centre Name',
      'Clinic Address',
      'Reference Name',
      'Referral Code',
      'Subscription Plan',
      'Subscription Status',
      'Subscription Expiry',
      'Total Bookings / Referrals',
      'Visited Patients',
      'Pending / Accepted',
      'Cancelled',
      'Followers',
      'Profile Views',
    ]

    const rows = filteredEntries.map((item) => [
      item.name,
      item.categoryLabel,
      item.subTypeLabel,
      item.email,
      item.phone,
      item.status,
      formatDate(item.registeredAt),
      item.specialtyOrProfession,
      item.degreeOrQualification,
      item.licenseNumber,
      item.experienceYears ?? '',
      item.consultationFee ?? '',
      item.clinicName,
      item.location,
      item.referenceName,
      item.referralCode,
      item.subscription?.planCode || 'N/A',
      item.subscription?.status || 'N/A',
      item.subscription?.expiresAt ? formatDate(item.subscription.expiresAt) : '',
      item.bookingStats?.totalBookings ?? 0,
      item.bookingStats?.visitedCount ?? 0,
      item.bookingStats?.pendingCount ?? 0,
      item.bookingStats?.cancelledCount ?? 0,
      item.followersCount ?? '',
      item.viewsCount ?? '',
    ])

    const dateTag = new Date().toISOString().slice(0, 10)
    downloadCsvFile(`doctors-directory-bulk-${dateTag}.csv`, [headers, ...rows])
    toast.success(`Exported ${filteredEntries.length} records to Excel (CSV)`)
  }

  const handleSingleDoctorExportExcel = (entry, record) => {
    const rec = record || entry.raw || {}
    const safeName = (entry.name || 'doctor').toLowerCase().replace(/[^a-z0-9]+/g, '-')

    const rows = [
      ['DOCTOR PROFILE & SUBSCRIPTION SUMMARY'],
      ['Field', 'Value'],
      ['Name', entry.name],
      ['Category', entry.categoryLabel],
      ['Sub-Type', entry.subTypeLabel],
      ['Email', rec.email || entry.email],
      ['Phone', rec.phone || entry.phone],
      ['Gender', rec.gender || ''],
      ['Status', entry.status],
      ['Registered On', formatDate(rec.createdAt || entry.registeredAt)],
      ['Specialization / Profession', entry.specialtyOrProfession],
      ['Degree / Qualification', entry.degreeOrQualification],
      ['License Number', rec.licenseNumber || entry.licenseNumber],
      ['Experience (Years)', rec.experienceYears ?? entry.experienceYears ?? ''],
      ['Consultation Fee (INR)', rec.consultationFee ?? entry.consultationFee ?? ''],
      ['Clinic / Centre Name', rec.clinicDetails?.name || entry.clinicName],
      ['Clinic Address', formatFullAddress(rec.clinicDetails) || entry.location],
      ['Reference Name', rec.referenceName || entry.referenceName],
      ['Referral Code', rec.referralCode || entry.referralCode],
      ['Subscription Plan', entry.subscription?.planCode || 'N/A'],
      ['Subscription Status', entry.subscription?.status || 'N/A'],
      ['Subscription Expiry', entry.subscription?.expiresAt ? formatDate(entry.subscription.expiresAt) : ''],
      ['Total Bookings / Referrals', entry.bookingStats?.totalBookings ?? 0],
      ['Visited Patients', entry.bookingStats?.visitedCount ?? 0],
      ['Pending / Accepted', entry.bookingStats?.pendingCount ?? 0],
      ['Cancelled', entry.bookingStats?.cancelledCount ?? 0],
      [],
      ['BOOKINGS / REFERRED / VISITED PERSONS'],
      [
        'Date',
        'Patient Name',
        'Patient Mobile',
        'Age',
        'Gender',
        'Referred By',
        'Referred By Phone',
        'Referred To',
        'Status',
        'Clinical Note',
      ],
      ...(entry.referralsList || []).map((r) => [
        formatDate(r.createdAt),
        r.patient?.name || '',
        r.patient?.mobile || '',
        r.patient?.age || '',
        r.patient?.gender || '',
        r.referrer?.name || '',
        r.referrer?.phone || '',
        r.provider?.name || '',
        REFERRAL_STATUS_META[r.status]?.label || r.status || '',
        r.clinicalNote || '',
      ]),
    ]

    const dateTag = new Date().toISOString().slice(0, 10)
    downloadCsvFile(`${safeName}-details-${dateTag}.csv`, rows)
    toast.success(`Exported ${entry.name}'s full details to Excel (CSV)`)
  }

  return (
    <section className="flex flex-col gap-3 pb-20 pt-0 px-3 sm:px-0">
      {/* Header */}
      <header className="flex flex-col gap-3 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">All Doctors Directory</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Unified directory of all Consultant Doctors and Referring Doctors / General Practitioners with bookings, visited patients &amp; subscription details
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddDoctorModal(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark active:scale-[0.98]"
          >
            <IoAddOutline className="h-4 w-4" />
            Add Doctor
          </button>
          <button
            type="button"
            onClick={() => setShowSpecModal(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary-dark shadow-sm transition hover:bg-primary/20 active:scale-[0.98]"
          >
            <IoAddOutline className="h-4 w-4" />
            Add Specialization
          </button>
          <button
            type="button"
            onClick={handleBulkExportExcel}
            disabled={loading || filteredEntries.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <IoDownloadOutline className="h-4 w-4" />
            Download Bulk Excel ({filteredEntries.length})
          </button>
          <button
            type="button"
            onClick={loadDirectory}
            disabled={loading}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Refresh Directory'}
          </button>
        </div>
      </header>

      {/* Search & Filters */}
      <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <IoSearchOutline className="h-5 w-5 text-slate-400" aria-hidden="true" />
          </div>
          <input
            type="text"
            placeholder="Search by name, email, phone, specialization, degree, clinic, city, license..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.trimStart())}
            className="block w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 py-2.5 text-sm placeholder-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
          <IoPeopleOutline className="h-4 w-4 text-primary" />
          <span>
            {filteredEntries.length === doctorEntries.length
              ? `Total Doctors: ${doctorEntries.length}`
              : `Showing: ${filteredEntries.length} / ${doctorEntries.length}`}
          </span>
        </div>

        <div className="w-full sm:w-72">
          <SearchableSelect
            value={specialtyFilter}
            onChange={(val) => setSpecialtyFilter(val || 'all')}
            options={[
              { value: 'all', label: `All Specialities (${doctorEntries.length})` },
              ...specialtyStats
                .filter((spec) => !EXCLUDED_FILTER_SPECIALTIES.has(spec.name.trim().toLowerCase()))
                .map((spec) => ({
                  value: spec.name,
                  label: `${spec.name} (${spec.count})`,
                })),
            ]}
            placeholder={`All Specialities (${doctorEntries.length})`}
            searchPlaceholder="Search speciality..."
            ariaLabel="Filter by speciality"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 focus:border-primary focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="w-full sm:w-72">
          <SearchableSelect
            value={directorySpecFilter}
            onChange={(val) => setDirectorySpecFilter(val || 'all')}
            options={[
              { value: 'all', label: `Directory Specialization (${directorySpecStats.length})` },
              ...directorySpecStats.map((spec) => ({
                value: spec.name,
                label: `${spec.name} (${spec.count})`,
              })),
            ]}
            placeholder={`Directory Specialization (${directorySpecStats.length})`}
            searchPlaceholder="Search directory specialization..."
            ariaLabel="Filter by directory specialization"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 focus:border-primary focus:ring-2 focus:ring-primary"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="block w-full sm:w-48 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="verified_active">Verified / Active</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Directory List */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-slate-600">Loading all doctors directory...</p>
          </div>
        ) : paginatedEntries.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-slate-600">No doctors found matching your filters</p>
          </div>
        ) : (
          paginatedEntries.map((item) => (
            <article
              key={item.key}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10">
                    {item.profileImage ? (
                      <img
                        src={getFileUrl(item.profileImage)}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : item.category === 'consultant' ? (
                      <TbStethoscope className="h-6 w-6 text-primary" />
                    ) : (
                      <IoPersonOutline className="h-6 w-6 text-primary" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{item.name}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.category === 'consultant'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.category === 'referring_doctor'
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {item.categoryLabel}
                      </span>
                      {item.subTypeLabel && item.subTypeLabel !== item.categoryLabel && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                          {item.subTypeLabel}
                        </span>
                      )}
                      <StatusBadge status={item.status} />
                      {item.subscription && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            item.subscription.isActive
                              ? 'bg-primary/10 text-primary-dark'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {item.subscription.isActive
                            ? `Plan ${item.subscription.planCode} · till ${formatDate(item.subscription.expiresAt)}`
                            : item.subscription.planCode !== 'None'
                              ? `Plan ${item.subscription.planCode} (${item.subscription.status})`
                              : 'No Plan'}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 grid gap-1.5 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <IoMailOutline className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="truncate">{item.email || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <IoCallOutline className="h-4 w-4 shrink-0 text-slate-400" />
                        <span>{item.phone || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <IoMedicalOutline className="h-4 w-4 shrink-0 text-slate-400" />
                        <span className="truncate">
                          {item.specialtyOrProfession || '—'}
                          {item.degreeOrQualification ? ` (${item.degreeOrQualification})` : ''}
                        </span>
                      </div>
                      {item.isCentre && item.personName && (
                        <div className="flex items-center gap-2 min-w-0">
                          <IoPersonOutline className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className="truncate font-medium text-slate-800">Doctor: Dr. {item.personName}</span>
                        </div>
                      )}
                      {!item.isCentre && item.clinicName && (
                        <div className="flex items-center gap-2 min-w-0">
                          <IoBusinessOutline className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className="truncate">{item.clinicName}</span>
                        </div>
                      )}
                      {item.location && (
                        <div className="flex items-center gap-2 min-w-0">
                          <IoLocationOutline className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className="truncate">{item.location}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <IoCalendarOutline className="h-4 w-4 shrink-0 text-slate-400" />
                        <span>Registered: {formatDate(item.registeredAt)}</span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>
                        Bookings / Referrals: <b className="text-primary">{item.bookingStats?.totalBookings ?? 0}</b>
                      </span>
                      <span>
                        Visited: <b className="text-indigo-700">{item.bookingStats?.visitedCount ?? 0}</b>
                      </span>
                      <span>
                        Pending: <b className="text-amber-700">{item.bookingStats?.pendingCount ?? 0}</b>
                      </span>
                      <span>
                        Cancelled: <b className="text-rose-600">{item.bookingStats?.cancelledCount ?? 0}</b>
                      </span>
                      {item.licenseNumber && (
                        <span>
                          License: <b className="text-slate-700">{item.licenseNumber}</b>
                        </span>
                      )}
                      {item.experienceYears !== null && item.experienceYears !== undefined && (
                        <span>
                          Experience: <b className="text-slate-700">{item.experienceYears} yrs</b>
                        </span>
                      )}
                      {item.consultationFee !== null && item.consultationFee !== undefined && (
                        <span>
                          Fee: <b className="text-slate-700">₹{item.consultationFee}</b>
                        </span>
                      )}
                      {item.category === 'consultant' && (
                        <span>
                          Followers: <b className="text-slate-700">{item.followersCount}</b> · Views:{' '}
                          <b className="text-slate-700">{item.viewsCount}</b>
                        </span>
                      )}
                      {item.referenceName && (
                        <span>
                          Reference: <b className="text-amber-700">{item.referenceName}</b>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-start">
                  <button
                    type="button"
                    onClick={() => handleViewFullDetails(item)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-2 text-xs font-semibold text-primary-dark transition hover:bg-primary/20"
                  >
                    <IoEyeOutline className="h-4 w-4" />
                    View All Data
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSingleDoctorExportExcel(item, item.raw)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                    title="Download this doctor's complete details in Excel format"
                  >
                    <IoDownloadOutline className="h-4 w-4" />
                    Excel
                  </button>
                  {item.sourceType !== 'directory' && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          item.sourceType === 'consultant'
                            ? `/admin/doctors/edit/${item.id}`
                            : `/admin/users/edit/${item.id}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <IoCreateOutline className="h-4 w-4" />
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={deletingKey === item.key}
                    onClick={() => handleDeleteEntry(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-50"
                  >
                    <IoTrashOutline className="h-4 w-4" />
                    {deletingKey === item.key ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {!loading && filteredEntries.length > 0 && (
        <div className="mt-2">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredEntries.length}
            itemsPerPage={ITEMS_PER_PAGE}
            onPageChange={setCurrentPage}
            loading={loading}
          />
        </div>
      )}

      {/* Full Doctor Data Modal */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => {
            setSelectedEntry(null)
            setDetailedRecord(null)
          }}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{selectedEntry.name}</h2>
                <p className="text-xs text-slate-500">
                  {selectedEntry.categoryLabel} · Complete Directory Data
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSingleDoctorExportExcel(selectedEntry, detailedRecord)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                >
                  <IoDownloadOutline className="h-4 w-4" />
                  Download Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEntry(null)
                    setDetailedRecord(null)
                  }}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  aria-label="Close modal"
                >
                  <IoCloseOutline className="h-6 w-6" />
                </button>
              </div>
            </div>

            <div className="space-y-5 p-5">
              {loadingDetails && (
                <p className="text-xs font-medium text-slate-500">Loading latest full profile...</p>
              )}

              {/* Basic & Contact Details */}
              <div>
                <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-800">
                  <IoPersonOutline className="h-4 w-4 text-primary" />
                  Basic &amp; Contact Information
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                  {selectedEntry.isCentre ? (
                    <>
                      <DetailRow
                        label={selectedEntry.centreLabel || 'Centre Name'}
                        value={detailedRecord?.clinicDetails?.name || selectedEntry.clinicName}
                      />
                      <DetailRow
                        label="Doctor Name"
                        value={
                          [detailedRecord?.firstName, detailedRecord?.lastName].filter(Boolean).join(' ')
                            ? `Dr. ${[detailedRecord?.firstName, detailedRecord?.lastName].filter(Boolean).join(' ')}`
                            : selectedEntry.personName
                              ? `Dr. ${selectedEntry.personName}`
                              : '—'
                        }
                      />
                      <DetailRow
                        label="Role / Category"
                        value={detailedRecord?.specialization || selectedEntry.subTypeLabel || selectedEntry.categoryLabel}
                      />
                    </>
                  ) : (
                    <>
                      <DetailRow label="First Name" value={detailedRecord?.firstName} />
                      <DetailRow label="Last Name" value={detailedRecord?.lastName} />
                      <DetailRow label="Role / Category" value={selectedEntry.categoryLabel} />
                    </>
                  )}
                  <DetailRow label="Email" value={detailedRecord?.email || selectedEntry.email} />
                  <DetailRow label="Phone" value={detailedRecord?.phone || selectedEntry.phone} />
                  <DetailRow label="Gender" value={detailedRecord?.gender} />
                  <DetailRow
                    label="Date of Birth"
                    value={detailedRecord?.dateOfBirth ? formatDate(detailedRecord.dateOfBirth) : '—'}
                  />
                  <DetailRow label="Status" value={selectedEntry.status} />
                  <DetailRow label="Registered On" value={formatDate(detailedRecord?.createdAt || selectedEntry.registeredAt)} />
                  <DetailRow label="Reference Name" value={detailedRecord?.referenceName || selectedEntry.referenceName} />
                  <DetailRow label="Referral Code" value={detailedRecord?.referralCode || selectedEntry.referralCode} />
                </div>
              </div>

              {/* Professional Details */}
              <div>
                <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-800">
                  <IoSchoolOutline className="h-4 w-4 text-primary" />
                  Professional Details
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                  {selectedEntry.sourceType === 'consultant' ? (
                    <>
                      <DetailRow label="Provider Type" value={getProviderTypeLabel(detailedRecord?.providerType)} />
                      <DetailRow label="Specialization" value={detailedRecord?.specialization} />
                      <DetailRow label="Qualification" value={detailedRecord?.qualification} />
                      <DetailRow label="License Number" value={detailedRecord?.licenseNumber} />
                      <DetailRow
                        label="Experience"
                        value={detailedRecord?.experienceYears !== undefined && detailedRecord?.experienceYears !== null ? `${detailedRecord.experienceYears} years` : '—'}
                      />
                      <DetailRow
                        label="Consultation Fee"
                        value={detailedRecord?.consultationFee !== undefined && detailedRecord?.consultationFee !== null ? `₹${detailedRecord.consultationFee}` : '—'}
                      />
                      <DetailRow
                        label="Consultation Modes"
                        value={Array.isArray(detailedRecord?.consultationModes) ? detailedRecord.consultationModes.join(', ') : '—'}
                      />
                      <DetailRow
                        label="Languages"
                        value={Array.isArray(detailedRecord?.languages) ? detailedRecord.languages.join(', ') : '—'}
                      />
                      <DetailRow
                        label="Services"
                        value={Array.isArray(detailedRecord?.services) ? detailedRecord.services.join(', ') : '—'}
                      />
                    </>
                  ) : (
                    <>
                      <DetailRow
                        label="Registering As"
                        value={
                          REFERRER_TYPE_OPTIONS.find((o) => o.value === (detailedRecord?.registeringAs || 'doctor'))?.label ||
                          'Doctor'
                        }
                      />
                      <DetailRow label="Degree" value={detailedRecord?.degree} />
                      <DetailRow label="Profession" value={detailedRecord?.profession} />
                      <DetailRow label="Qualification" value={detailedRecord?.qualification} />
                      <DetailRow
                        label="Experience"
                        value={detailedRecord?.experienceYears !== undefined && detailedRecord?.experienceYears !== null ? `${detailedRecord.experienceYears} years` : '—'}
                      />
                      <DetailRow
                        label="Languages"
                        value={Array.isArray(detailedRecord?.languages) ? detailedRecord.languages.join(', ') : '—'}
                      />
                    </>
                  )}
                </div>

                {detailedRecord?.bio && (
                  <div className="mt-2.5">
                    <DetailRow label="Bio" value={detailedRecord.bio} />
                  </div>
                )}
              </div>

              {/* Clinic / Centre & Subscription */}
              {selectedEntry.sourceType === 'consultant' && (
                <div>
                  <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-800">
                    <IoCardOutline className="h-4 w-4 text-primary" />
                    Clinic / Centre &amp; Subscription Details
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <DetailRow label="Clinic / Centre Name" value={detailedRecord?.clinicDetails?.name} />
                    <DetailRow label="Full Address" value={formatFullAddress(detailedRecord?.clinicDetails)} />
                    <DetailRow
                      label="Subscription Plan"
                      value={
                        selectedEntry.subscription?.planCode && selectedEntry.subscription.planCode !== 'None'
                          ? `${selectedEntry.subscription.planCode} (${selectedEntry.subscription.status})`
                          : 'No active plan'
                      }
                    />
                    <DetailRow
                      label="Subscription Validity"
                      value={
                        selectedEntry.subscription?.expiresAt
                          ? `${selectedEntry.subscription.startsAt ? `${formatDate(selectedEntry.subscription.startsAt)} – ` : 'Till '}${formatDate(selectedEntry.subscription.expiresAt)}`
                          : '—'
                      }
                    />
                    <DetailRow
                      label="Followers / Profile Views"
                      value={`${detailedRecord?.followersCount ?? detailedRecord?.followerCount ?? 0} followers · ${detailedRecord?.profileViews ?? detailedRecord?.viewCount ?? 0} views`}
                    />
                    {selectedEntry.subscription?.amount !== null && selectedEntry.subscription?.amount !== undefined && (
                      <DetailRow label="Last Plan Amount" value={`₹${selectedEntry.subscription.amount}`} />
                    )}
                  </div>
                </div>
              )}

              {/* Bookings, Visited & Referred Persons */}
              <div>
                <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-slate-800">
                  <IoStatsChartOutline className="h-4 w-4 text-primary" />
                  Bookings, Visited &amp; Referred Persons ({selectedEntry.bookingStats?.totalBookings ?? 0})
                </h3>
                <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <DetailRow label="Total Bookings / Referrals" value={String(selectedEntry.bookingStats?.totalBookings ?? 0)} />
                  <DetailRow label="Visited Patients" value={String(selectedEntry.bookingStats?.visitedCount ?? 0)} />
                  <DetailRow label="Pending / Accepted" value={String(selectedEntry.bookingStats?.pendingCount ?? 0)} />
                  <DetailRow label="Cancelled" value={String(selectedEntry.bookingStats?.cancelledCount ?? 0)} />
                </div>

                {selectedEntry.referralsList && selectedEntry.referralsList.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-3 py-2.5">Date</th>
                          <th className="px-3 py-2.5">Patient</th>
                          <th className="px-3 py-2.5">Mobile</th>
                          <th className="px-3 py-2.5">
                            {selectedEntry.sourceType === 'consultant' ? 'Referred By' : 'Referred To'}
                          </th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Clinical Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                        {selectedEntry.referralsList.map((r) => (
                          <tr key={r._id}>
                            <td className="whitespace-nowrap px-3 py-2">{formatDate(r.createdAt)}</td>
                            <td className="px-3 py-2 font-semibold text-slate-900">
                              {r.patient?.name || '—'}
                              {r.patient?.age ? ` (${r.patient.age}y)` : ''}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2">{r.patient?.mobile || '—'}</td>
                            <td className="px-3 py-2">
                              {selectedEntry.sourceType === 'consultant'
                                ? r.referrer?.name || '—'
                                : r.provider?.name || '—'}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2">
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                  REFERRAL_STATUS_META[r.status]?.className || 'border-slate-200 bg-slate-50 text-slate-700'
                                }`}
                              >
                                {REFERRAL_STATUS_META[r.status]?.label || r.status}
                              </span>
                            </td>
                            <td className="max-w-xs truncate px-3 py-2" title={r.clinicalNote || ''}>
                              {r.clinicalNote || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                    No bookings or referrals recorded yet.
                  </p>
                )}
              </div>

              {selectedEntry.sourceType === 'consultant' &&
                Array.isArray(detailedRecord?.education) &&
                detailedRecord.education.length > 0 && (
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-800">
                      <IoLanguageOutline className="h-4 w-4 text-primary" />
                      Education
                    </h3>
                    <div className="space-y-2">
                      {detailedRecord.education.map((edu, idx) => (
                        <div key={idx} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                          <b>{edu.degree || 'Degree'}</b> — {edu.institution || 'Institution'} {edu.year ? `(${edu.year})` : ''}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {selectedEntry.sourceType === 'consultant' &&
                Array.isArray(detailedRecord?.documents) &&
                detailedRecord.documents.length > 0 && (
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-800">
                      <IoDocumentTextOutline className="h-4 w-4 text-primary" />
                      Documents ({detailedRecord.documents.length})
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {detailedRecord.documents.map((doc, idx) => {
                        const url = typeof doc === 'string' ? doc : doc?.url || doc?.data
                        const name = (typeof doc === 'object' && doc?.name) || `Document ${idx + 1}`
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => url && openFileViewer(getFileUrl(url), name)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <IoDocumentTextOutline className="h-4 w-4 text-primary" />
                            {name}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Add Directory Doctor Modal */}
      {showAddDoctorModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => {
            if (!savingDoctor) {
              resetDoctorForm()
              setShowAddDoctorModal(false)
            }
          }}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Add Doctor to Directory</h2>
                <p className="text-xs text-slate-500">Enter basic doctor information for the directory</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetDoctorForm()
                  setShowAddDoctorModal(false)
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <IoCloseOutline className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddDirectoryDoctor} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Doctor&apos;s Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={doctorForm.name}
                  onChange={(e) => setDoctorForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Dr. Rajesh Sharma"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Speciality <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  list="directory-speciality-suggestions"
                  value={doctorForm.specialization}
                  onChange={(e) => setDoctorForm((p) => ({ ...p, specialization: e.target.value }))}
                  placeholder="Select or type speciality (e.g. Ayurvedic Practitioner)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                <datalist id="directory-speciality-suggestions">
                  {Array.from(new Set([...directorySpecializations, ...specialtiesList])).map((spec) => (
                    <option key={spec} value={spec} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Clinic / Hospital Name
                </label>
                <input
                  type="text"
                  value={doctorForm.clinicName}
                  onChange={(e) => setDoctorForm((p) => ({ ...p, clinicName: e.target.value }))}
                  placeholder="e.g. City Care Clinic"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Clinic / Hospital Address <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={doctorForm.address}
                  onChange={(e) => setDoctorForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Full clinic or hospital address"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Contact Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={10}
                  value={doctorForm.phone}
                  onChange={(e) =>
                    setDoctorForm((p) => ({ ...p, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))
                  }
                  placeholder="10-digit mobile number"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Doctor&apos;s Photo
                </label>
                <div className="flex items-center gap-3">
                  {doctorForm.previewUrl && (
                    <img
                      src={doctorForm.previewUrl}
                      alt="Doctor preview"
                      className="h-12 w-12 rounded-full border border-slate-200 object-cover shrink-0"
                    />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      if (doctorForm.previewUrl) URL.revokeObjectURL(doctorForm.previewUrl)
                      setDoctorForm((p) => ({
                        ...p,
                        profileImage: file,
                        previewUrl: URL.createObjectURL(file),
                      }))
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingDoctor}
                  onClick={() => {
                    resetDoctorForm()
                    setShowAddDoctorModal(false)
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDoctor}
                  className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark disabled:opacity-60"
                >
                  {savingDoctor ? 'Saving...' : 'Save Doctor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Specialization Modal */}
      {showSpecModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowSpecModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Add Directory Specialization</h2>
                <p className="text-xs text-slate-500">Add a new speciality under Directory Specialization</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSpecModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <IoCloseOutline className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSpecialization} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Category
                </label>
                <input
                  type="text"
                  readOnly
                  value="Directory Specialization"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Specialization Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={specForm.name}
                  onChange={(e) => setSpecForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Ayurvedic Practitioner, Homeopathic Practitioner"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={specForm.description}
                  onChange={(e) => setSpecForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Short description (optional)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Common Symptoms
                </label>
                <input
                  type="text"
                  value={specForm.symptoms}
                  onChange={(e) => setSpecForm((p) => ({ ...p, symptoms: e.target.value }))}
                  placeholder="Comma-separated (optional)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSpecModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSpec}
                  className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark disabled:opacity-60"
                >
                  {savingSpec ? 'Saving...' : 'Save Specialization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}

export default AdminDoctorsDirectory
