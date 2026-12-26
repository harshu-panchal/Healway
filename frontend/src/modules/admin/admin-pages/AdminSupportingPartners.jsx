import { confirmDialog } from '../../../utils/dialog'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoSearchOutline,
  IoPersonOutline,
  IoMailOutline,
  IoCallOutline,
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoCloseCircleOutline,
  IoCreateOutline,
  IoAddOutline,
  IoTrashOutline,
  IoBriefcaseOutline,
} from 'react-icons/io5'
import { SUPPORTING_PARTNER_TYPE_OPTIONS } from '../../../utils/providerTypes'
import StatCard from '../admin-components/StatCard'
import { useToast } from '../../../contexts/ToastContext'
import { getUsers, deleteUser } from '../admin-services/adminService'
import Pagination from '../../../components/Pagination'

const mapPartnerRecord = (user) => ({
  id: user._id || user.id,
  firstName: user.firstName || '',
  lastName: user.lastName || '',
  email: user.email || '',
  phone: user.phone || '',
  status: user.isActive ? 'active' : 'inactive',
  registeredAt: user.createdAt || new Date().toISOString(),
  referralCount: user.referralCount || 0,
  registeringAs: user.registeringAs || 'marketing_person',
  degree: user.degree || '',
  profession: user.profession || '',
  profileImage: user.profileImage || '',
  referenceName: user.referenceName || '',
})

const AdminSupportingPartners = () => {
  const toast = useToast()
  const navigate = useNavigate()
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [partners, setPartners] = useState([])
  const [allPartners, setAllPartners] = useState([])
  const [loading, setLoading] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const itemsPerPage = 10

  useEffect(() => {
    setCurrentPage(1)
  }, [statusFilter, typeFilter, searchTerm])

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadPartners()
    }, searchTerm ? 400 : 0)
    return () => clearTimeout(timeoutId)
  }, [statusFilter, typeFilter, searchTerm, currentPage])

  const loadPartners = async () => {
    try {
      setLoading(true)

      const allResponse = await getUsers({ page: 1, limit: 1000, accountType: 'supporting_partner' })
      if (allResponse?.success && allResponse?.data) {
        setAllPartners((allResponse.data.items || []).map(mapPartnerRecord))
      }

      const filters = {
        accountType: 'supporting_partner',
        page: currentPage,
        limit: itemsPerPage,
      }
      if (statusFilter !== 'all') {
        filters.status = statusFilter
      }
      if (typeFilter !== 'all') {
        filters.registeringAs = typeFilter
      }
      if (searchTerm && searchTerm.trim()) {
        filters.search = searchTerm.trim()
      }

      const response = await getUsers(filters)
      if (response?.success && response?.data) {
        const items = response.data.items || []
        const pagination = response.data.pagination || {}
        setPartners(items.map(mapPartnerRecord))
        setTotalPages(pagination.totalPages || 1)
        setTotalItems(pagination.total || 0)
      } else {
        setPartners([])
        setTotalPages(1)
        setTotalItems(0)
      }
    } catch (error) {
      console.error('Error loading supporting partners:', error)
      toast.error(error.message || 'Failed to load supporting partners')
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const getPartnerTypeLabel = (value) =>
    SUPPORTING_PARTNER_TYPE_OPTIONS.find((o) => o.value === value)?.label || 'Supporting Partner'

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

  const handleCreate = () => {
    navigate('/admin/supporting-partners/create')
  }

  const handleEdit = (partner) => {
    navigate(`/admin/supporting-partners/edit/${partner.id}`)
  }

  const handleDelete = async (partnerId) => {
    if (
      await confirmDialog({
        title: 'Delete supporting partner',
        message: 'Are you sure you want to delete this supporting partner?',
        confirmText: 'Delete',
        danger: true,
      })
    ) {
      try {
        await deleteUser(partnerId)
        toast.success('Supporting partner deleted successfully')
        await loadPartners()
      } catch (error) {
        console.error('Error deleting supporting partner:', error)
        toast.error(error.message || 'Failed to delete supporting partner')
      }
    }
  }

  return (
    <section className="flex flex-col gap-2 pb-20 pt-0">
      {/* Header */}
      <header className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-2.5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Supporting Partners</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Manage all registered supporting partners (Marketing Persons, Insurance Agents, Social Workers, P.R.O., etc.)
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark active:scale-[0.98]"
        >
          <IoAddOutline className="h-4 w-4" />
          Add Supporting Partner
        </button>
      </header>

      {/* Search & Partner Type Filter */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <IoSearchOutline className="h-5 w-5 text-slate-400" aria-hidden="true" />
          </div>
          <input
            type="text"
            placeholder="Search supporting partners by name, email, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.trimStart())}
            className="block w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 py-2.5 text-sm placeholder-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter by partner type"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary sm:w-56"
        >
          <option value="all">All Partner Types</option>
          {SUPPORTING_PARTNER_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Stats Summary - Clickable Cards */}
      <div className="grid gap-x-5 gap-y-9 pt-5 sm:grid-cols-3">
        <StatCard
          label="Supporting Partners"
          value={allPartners.length}
          icon={IoBriefcaseOutline}
          hint="All partner accounts"
          hintIcon={IoCalendarOutline}
          tone="navy"
          selected={statusFilter === 'all'}
          onClick={() => setStatusFilter('all')}
        />
        <StatCard
          label="Active"
          value={allPartners.filter((p) => p.status === 'active').length}
          icon={IoCheckmarkCircleOutline}
          hint="Can sign in and refer"
          hintIcon={IoCheckmarkCircleOutline}
          tone="green"
          selected={statusFilter === 'active'}
          onClick={() => setStatusFilter('active')}
        />
        <StatCard
          label="Inactive"
          value={allPartners.filter((p) => p.status !== 'active').length}
          icon={IoCloseCircleOutline}
          hint="Inactive or suspended"
          hintIcon={IoCloseCircleOutline}
          tone="red"
          selected={statusFilter === 'inactive'}
          onClick={() => setStatusFilter('inactive')}
        />
      </div>

      {/* Supporting Partners List */}
      <div className="space-y-2">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-slate-600">Loading supporting partners...</p>
          </div>
        ) : partners.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-slate-600">No supporting partners found</p>
          </div>
        ) : (
          partners.map((partner) => (
            <article
              key={partner.id}
              className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-all hover:shadow-md"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[rgba(27,154,47,0.1)]">
                  {partner.profileImage ? (
                    <img src={partner.profileImage} alt="" className="h-full w-full rounded-full object-cover" />
                  ) : (
                    <IoBriefcaseOutline className="h-6 w-6 text-primary" aria-hidden="true" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-semibold text-slate-900">
                        {partner.firstName} {partner.lastName}
                      </h3>
                      <div className="mt-1.5 space-y-1 text-sm text-slate-600">
                        <div className="flex items-center gap-2">
                          <IoMailOutline className="h-4 w-4 shrink-0" />
                          <span className="truncate">{partner.email}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <IoCallOutline className="h-4 w-4 shrink-0" />
                          <span>{partner.phone}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <IoCalendarOutline className="h-4 w-4 shrink-0" />
                          <span>Registered: {formatDate(partner.registeredAt)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <IoPersonOutline className="h-4 w-4 shrink-0 text-amber-600" />
                          <span className="font-medium text-amber-700">
                            Reference:{' '}
                            <span className={partner.referenceName ? 'text-slate-900' : 'text-slate-400 italic'}>
                              {partner.referenceName || 'No Reference'}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-start gap-2">
                      {getStatusBadge(partner.status)}
                      <button
                        type="button"
                        onClick={() => handleEdit(partner)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-primary hover:bg-[rgba(27,154,47,0.1)] transition-colors"
                        aria-label="Edit supporting partner"
                      >
                        <IoCreateOutline className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(partner.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 transition-colors"
                        aria-label="Delete supporting partner"
                      >
                        <IoTrashOutline className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                    <span className="rounded-full bg-secondary/10 px-2.5 py-1 font-semibold text-secondary">
                      {getPartnerTypeLabel(partner.registeringAs)}
                    </span>
                    {[partner.degree, partner.profession].filter(Boolean).length > 0 && (
                      <span>{[partner.degree, partner.profession].filter(Boolean).join(' · ')}</span>
                    )}
                    <span>
                      Referrals: <b className="text-primary">{partner.referralCount}</b>
                    </span>
                  </div>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Pagination */}
      {!loading && partners.length > 0 && (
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

export default AdminSupportingPartners
