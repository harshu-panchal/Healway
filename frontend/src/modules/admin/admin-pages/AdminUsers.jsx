import { confirmDialog } from '../../../utils/dialog'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoSearchOutline, IoPersonOutline, IoMailOutline, IoCallOutline, IoCalendarOutline, IoCheckmarkCircleOutline, IoCloseCircleOutline, IoCreateOutline, IoAddOutline, IoTrashOutline, IoCloseOutline } from 'react-icons/io5'
import { REFERRER_TYPE_OPTIONS } from '../../../utils/providerTypes'
import StatCard from '../admin-components/StatCard'
import { useToast } from '../../../contexts/ToastContext'
import { getUsers, deleteUser } from '../admin-services/adminService'
import Pagination from '../../../components/Pagination'

const AdminUsers = () => {
  const toast = useToast()
  const navigate = useNavigate()
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [allUsers, setAllUsers] = useState([]) // Store all users for stats
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const itemsPerPage = 10

  // Load users from API
  useEffect(() => {
    setCurrentPage(1) // Reset to page 1 when filter changes
  }, [statusFilter, searchTerm])

  useEffect(() => {
    loadUsers()
  }, [statusFilter, searchTerm, currentPage])

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (currentPage === 1) {
      loadUsers()
      } else {
        setCurrentPage(1) // Reset to page 1 when search changes
      }
    }, 500)
    return () => clearTimeout(timeoutId)
  }, [searchTerm])

  const loadUsers = async () => {
    try {
      setLoading(true)
      
      // First, load ALL users for stats (no filters)
      const allUsersResponse = await getUsers({ page: 1, limit: 1000 })
      if (allUsersResponse && allUsersResponse.success && allUsersResponse.data) {
        const allTransformed = (allUsersResponse.data.items || []).map(user => ({
          id: user._id || user.id,
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          email: user.email || '',
          phone: user.phone || '',
          status: user.isActive ? 'active' : 'inactive', // Map isActive to status
          registeredAt: user.createdAt || new Date().toISOString(),
          referralCount: user.referralCount || 0,
          registeringAs: user.registeringAs || 'doctor',
          degree: user.degree || '',
          profession: user.profession || '',
          profileImage: user.profileImage || '',
          referenceName: user.referenceName || '',
        }))
        setAllUsers(allTransformed)
      }
      
      // Then, load filtered users for display with pagination
      const filters = {}
      if (statusFilter !== 'all') {
        filters.status = statusFilter
      }
      if (searchTerm && searchTerm.trim()) {
        filters.search = searchTerm.trim()
      }
      filters.page = currentPage
      filters.limit = itemsPerPage
      
      console.log('🔍 Loading users with filters:', filters) // Debug log
      const response = await getUsers(filters)
      console.log('📊 Users API response:', response) // Debug log
      
      if (response && response.success && response.data) {
        const usersData = response.data.items || []
        const pagination = response.data.pagination || {}
        
        console.log('📋 Raw users data from API:', usersData) // Debug log
        console.log('📋 Transformed users count:', usersData.length) // Debug log
        console.log('📋 Pagination info:', pagination) // Debug log
        
        const transformedUsers = usersData.map(user => ({
          id: user._id || user.id,
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          email: user.email || '',
          phone: user.phone || '',
          status: user.isActive ? 'active' : 'inactive', // Map isActive to status
          registeredAt: user.createdAt || new Date().toISOString(),
          referralCount: user.referralCount || 0,
          registeringAs: user.registeringAs || 'doctor',
          degree: user.degree || '',
          profession: user.profession || '',
          profileImage: user.profileImage || '',
          referenceName: user.referenceName || '',
        }))
        console.log('📋 Transformed users:', transformedUsers) // Debug log
        setUsers(transformedUsers)
        
        // Update pagination state
        setTotalPages(pagination.totalPages || 1)
        setTotalItems(pagination.total || 0)
      } else {
        console.error('❌ Invalid response from API:', response) // Debug log
        setUsers([])
        setTotalPages(1)
        setTotalItems(0)
      }
    } catch (error) {
      console.error('Error loading users:', error)
      toast.error(error.message || 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  // No need for client-side filtering - backend handles it

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
            <IoCheckmarkCircleOutline className="h-3 w-3" />
            Active
          </span>
        )
      case 'inactive':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700">
            <IoCloseCircleOutline className="h-3 w-3" />
            Inactive
          </span>
        )
      case 'suspended':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-700">
            <IoCloseCircleOutline className="h-3 w-3" />
            Suspended
          </span>
        )
      default:
        return null
    }
  }

  // CRUD Operations
  const handleCreate = () => {
    navigate('/admin/users/create')
  }

  const handleEdit = (user) => {
    navigate(`/admin/users/edit/${user.id}`)
  }

  const handleDelete = async (userId) => {
    if (await confirmDialog({ title: 'Delete referring doctor', message: 'Are you sure you want to delete this referring doctor?', confirmText: 'Delete', danger: true })) {
      try {
        await deleteUser(userId)
        toast.success('Referring doctor deleted successfully')
        await loadUsers()
      } catch (error) {
        console.error('Error deleting user:', error)
        toast.error(error.message || 'Failed to delete user')
      }
    }
  }

  return (
    <section className="flex flex-col gap-2 pb-20 pt-0">
      {/* Header */}
      <header className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-2.5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Referring Doctors</h1>
          <p className="mt-0.5 text-sm text-slate-600">Manage all registered referring doctors</p>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark active:scale-[0.98]"
        >
          <IoAddOutline className="h-4 w-4" />
          Add Referring Doctor
        </button>
      </header>

      {/* Search */}
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
          <IoSearchOutline className="h-5 w-5 text-slate-400" aria-hidden="true" />
        </div>
        <input
          type="text"
          placeholder="Search referring doctors by name, email, or phone..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value.trimStart())}
          className="block w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 py-2.5 text-sm placeholder-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {/* Stats Summary - Clickable Cards */}
      <div className="grid gap-x-5 gap-y-9 pt-5 sm:grid-cols-3">
        <StatCard label="Referring Doctors" value={allUsers.length} icon={IoPersonOutline} hint="All accounts" hintIcon={IoCalendarOutline} tone="navy" selected={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
        <StatCard label="Active" value={allUsers.filter((u) => u.status === 'active').length} icon={IoCheckmarkCircleOutline} hint="Can sign in and refer" hintIcon={IoCheckmarkCircleOutline} tone="green" selected={statusFilter === 'active'} onClick={() => setStatusFilter('active')} />
        <StatCard label="Suspended" value={allUsers.filter((u) => u.status !== 'active').length} icon={IoCloseCircleOutline} hint="Access blocked" hintIcon={IoCloseCircleOutline} tone="red" selected={statusFilter === 'suspended'} onClick={() => setStatusFilter('suspended')} />
      </div>

      {/* Users List */}
      <div className="space-y-2">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-slate-600">Loading users...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-slate-600">No users found</p>
          </div>
        ) : (
          users.map((user) => (
            <article
              key={user.id}
              className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-all hover:shadow-md"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[rgba(27, 154, 47,0.1)]">
                  {user.profileImage
                    ? <img src={user.profileImage} alt="" className="h-full w-full rounded-full object-cover" />
                    : <IoPersonOutline className="h-6 w-6 text-primary" aria-hidden="true" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-semibold text-slate-900">
                        {user.firstName} {user.lastName}
                      </h3>
                      <div className="mt-1.5 space-y-1 text-sm text-slate-600">
                        <div className="flex items-center gap-2">
                          <IoMailOutline className="h-4 w-4 shrink-0" />
                          <span className="truncate">{user.email}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <IoCallOutline className="h-4 w-4 shrink-0" />
                          <span>{user.phone}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <IoCalendarOutline className="h-4 w-4 shrink-0" />
                          <span>Registered: {formatDate(user.registeredAt)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <IoPersonOutline className="h-4 w-4 shrink-0 text-amber-600" />
                          <span className="font-medium text-amber-700">Reference: <span className={user.referenceName ? "text-slate-900" : "text-slate-400 italic"}>{user.referenceName || 'No Reference'}</span></span>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-start gap-2">
                      {getStatusBadge(user.status)}
                      <button
                        type="button"
                        onClick={() => handleEdit(user)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-primary hover:bg-[rgba(27, 154, 47,0.1)] transition-colors"
                        aria-label="Edit user"
                      >
                        <IoCreateOutline className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(user.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 transition-colors"
                        aria-label="Delete user"
                      >
                        <IoTrashOutline className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                    <span className="rounded-full bg-secondary/10 px-2.5 py-1 font-semibold text-secondary">{REFERRER_TYPE_OPTIONS.find((o) => o.value === user.registeringAs)?.label || 'Doctor'}</span>
                    <span>{[user.degree, user.profession].filter(Boolean).join(' · ') || 'No degree / profession'}</span>
                    <span>Referrals: <b className="text-primary">{user.referralCount}</b></span>
                  </div>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Pagination */}
      {!loading && users.length > 0 && (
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
    </section>
  )
}

export default AdminUsers


