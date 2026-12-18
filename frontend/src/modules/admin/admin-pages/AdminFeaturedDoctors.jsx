import { useEffect, useMemo, useState } from 'react'
import { Reorder, useDragControls } from 'framer-motion'
import {
  IoAddOutline,
  IoCheckmarkCircleOutline,
  IoChevronDownOutline,
  IoChevronUpOutline,
  IoCloseOutline,
  IoMenuOutline,
  IoSaveOutline,
  IoSearchOutline,
  IoStar,
  IoStarOutline,
} from 'react-icons/io5'
import Pagination from '../../../components/Pagination'
import { usePagination } from '../../../utils/usePagination'
import { useToast } from '../../../contexts/ToastContext'
import {
  getDoctors,
  getFeaturedDoctorsAdmin,
  reorderFeaturedDoctors,
  toggleDoctorFeatured,
} from '../admin-services/adminService'

const AdminFeaturedDoctors = () => {
  const toast = useToast()

  const [featuredDoctors, setFeaturedDoctors] = useState([])
  const [allApprovedDoctors, setAllApprovedDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [savingOrder, setSavingOrder] = useState(false)
  const [processingId, setProcessingId] = useState(null)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [positionDrafts, setPositionDrafts] = useState({})
  const [searchTerm, setSearchTerm] = useState('')

  const syncDrafts = (list) => {
    const drafts = {}
    list.forEach((doc, idx) => {
      drafts[doc._id || doc.id] = String(idx + 1)
    })
    setPositionDrafts(drafts)
  }

  const loadData = async () => {
    try {
      setLoading(true)
      const [featuredRes, doctorsRes] = await Promise.all([
        getFeaturedDoctorsAdmin(),
        getDoctors({ status: 'approved', page: 1, limit: 1000 }),
      ])

      if (featuredRes?.success && Array.isArray(featuredRes.data)) {
        setFeaturedDoctors(featuredRes.data)
        syncDrafts(featuredRes.data)
      } else {
        setFeaturedDoctors([])
        setPositionDrafts({})
      }

      if (doctorsRes?.success && doctorsRes.data?.items) {
        setAllApprovedDoctors(doctorsRes.data.items)
      } else {
        setAllApprovedDoctors([])
      }

      setHasUnsavedChanges(false)
    } catch (error) {
      console.error('Error loading featured doctors page:', error)
      toast.error(error.message || 'Failed to load doctors')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const featuredIdMap = useMemo(() => {
    const map = new Map()
    featuredDoctors.forEach((doc, idx) => {
      map.set(doc._id || doc.id, idx + 1)
    })
    return map
  }, [featuredDoctors])

  const filteredDoctors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return allApprovedDoctors
    return allApprovedDoctors.filter((doc) => {
      const fullName = `${doc.firstName || ''} ${doc.lastName || ''}`.toLowerCase()
      const spec = String(doc.specialization || '').toLowerCase()
      const clinic = String(doc.clinicDetails?.name || '').toLowerCase()
      const city = String(doc.clinicDetails?.address?.city || '').toLowerCase()
      const email = String(doc.email || '').toLowerCase()
      const phone = String(doc.phone || '').toLowerCase()
      return (
        fullName.includes(q) ||
        spec.includes(q) ||
        clinic.includes(q) ||
        city.includes(q) ||
        email.includes(q) ||
        phone.includes(q)
      )
    })
  }, [allApprovedDoctors, searchTerm])

  const pagedDoctors = usePagination(filteredDoctors, 10, searchTerm)

  const handleReorder = (newOrder) => {
    setFeaturedDoctors(newOrder)
    syncDrafts(newOrder)
    setHasUnsavedChanges(true)
  }

  const moveDoctor = (index, direction) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= featuredDoctors.length) return
    const updated = [...featuredDoctors]
    const [moved] = updated.splice(index, 1)
    updated.splice(targetIndex, 0, moved)
    handleReorder(updated)
  }

  const setDoctorPosition = (index, rawValue) => {
    const total = featuredDoctors.length
    if (total === 0) return
    const parsed = parseInt(rawValue, 10)
    if (Number.isNaN(parsed)) {
      syncDrafts(featuredDoctors)
      return
    }
    const targetIndex = Math.min(Math.max(1, parsed), total) - 1
    if (targetIndex === index) {
      syncDrafts(featuredDoctors)
      return
    }
    const updated = [...featuredDoctors]
    const [moved] = updated.splice(index, 1)
    updated.splice(targetIndex, 0, moved)
    handleReorder(updated)
  }

  const handleSaveOrder = async () => {
    if (featuredDoctors.length === 0) return
    try {
      setSavingOrder(true)
      const orders = featuredDoctors.map((doc, idx) => ({
        id: doc._id || doc.id,
        featuredOrder: idx + 1,
      }))
      await reorderFeaturedDoctors(orders)
      setHasUnsavedChanges(false)
      toast.success('Featured doctors positions saved')
    } catch (error) {
      console.error('Error saving featured order:', error)
      toast.error(error.message || 'Failed to save featured positions')
    } finally {
      setSavingOrder(false)
    }
  }

  const handleAddFeatured = async (doctor) => {
    const doctorId = doctor._id || doctor.id
    if (!doctorId) return
    try {
      setProcessingId(doctorId)
      const res = await toggleDoctorFeatured(doctorId, true)
      const addedDoc = res?.data || { ...doctor, isFeatured: true }
      const updated = [...featuredDoctors.filter((d) => (d._id || d.id) !== doctorId), addedDoc]
      setFeaturedDoctors(updated)
      syncDrafts(updated)
      toast.success(`Added Dr. ${doctor.firstName || ''} to Featured Doctors`)
    } catch (error) {
      console.error('Error adding featured doctor:', error)
      toast.error(error.message || 'Failed to add doctor to featured')
    } finally {
      setProcessingId(null)
    }
  }

  const handleRemoveFeatured = async (doctorId) => {
    try {
      setProcessingId(doctorId)
      await toggleDoctorFeatured(doctorId, false)
      const remaining = featuredDoctors.filter((d) => (d._id || d.id) !== doctorId)
      setFeaturedDoctors(remaining)
      syncDrafts(remaining)
      toast.success('Removed from Featured Doctors')
    } catch (error) {
      console.error('Error removing featured doctor:', error)
      toast.error(error.message || 'Failed to remove from featured')
    } finally {
      setProcessingId(null)
    }
  }

  return (
    <section className="flex min-w-0 flex-col gap-5 overflow-x-hidden pb-20 pt-0">
      {/* Page Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <IoStar className="h-6 w-6 text-amber-500" />
            Featured Doctors
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Search verified doctors to feature them and customize their display position on the Home screen.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasUnsavedChanges && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              Unsaved order
            </span>
          )}
          <button
            type="button"
            disabled={savingOrder || loading || featuredDoctors.length === 0}
            onClick={handleSaveOrder}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:bg-primary/40 disabled:cursor-not-allowed"
          >
            <IoSaveOutline className="h-4 w-4" />
            {savingOrder ? 'Saving...' : 'Save Positions'}
          </button>
        </div>
      </header>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading featured doctors...
        </div>
      ) : (
        <div className="grid grid-cols-1 min-w-0 gap-6 lg:grid-cols-12">
          {/* Left: Featured Doctors & Position Ordering */}
          <div className="min-w-0 lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Featured List ({featuredDoctors.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Drag rows, click arrows, or enter a position number (1 = first on Home screen).
                </p>
              </div>
            </div>

            {featuredDoctors.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <IoStarOutline className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-700">No featured doctors yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Search a doctor on the right and click <span className="font-semibold">Feature</span> to add them here.
                </p>
              </div>
            ) : (
              <Reorder.Group
                axis="y"
                values={featuredDoctors}
                onReorder={handleReorder}
                className="space-y-2.5"
              >
                {featuredDoctors.map((doc, index) => (
                  <FeaturedDoctorRow
                    key={doc._id || doc.id}
                    doc={doc}
                    index={index}
                    total={featuredDoctors.length}
                    draftValue={positionDrafts[doc._id || doc.id] ?? String(index + 1)}
                    onDraftChange={(val) =>
                      setPositionDrafts((prev) => ({
                        ...prev,
                        [doc._id || doc.id]: val,
                      }))
                    }
                    onCommitPosition={(val) => setDoctorPosition(index, val)}
                    onMoveUp={() => moveDoctor(index, -1)}
                    onMoveDown={() => moveDoctor(index, 1)}
                    onRemove={() => handleRemoveFeatured(doc._id || doc.id)}
                    disabled={savingOrder || processingId === (doc._id || doc.id)}
                  />
                ))}
              </Reorder.Group>
            )}
          </div>

          {/* Right: Search & Add Doctors */}
          <div className="min-w-0 lg:col-span-5 flex flex-col gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Search & Add Doctors
              </h2>
              <p className="text-xs text-slate-500">
                Verified doctors available to feature ({allApprovedDoctors.length})
              </p>
            </div>

            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <IoSearchOutline className="h-4 w-4 text-slate-400" />
              </div>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name, specialty, clinic, city..."
                className="block w-full rounded-xl border border-slate-300 bg-white pl-9 pr-9 py-2.5 text-sm placeholder-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <IoCloseOutline className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="max-h-[65vh] overflow-y-auto space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
              {filteredDoctors.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  No verified doctors match "{searchTerm}".
                </div>
              ) : (
                pagedDoctors.items.map((doc) => {
                  const docId = doc._id || doc.id
                  const fullName = `${doc.firstName || ''} ${doc.lastName || ''}`.trim() || 'Doctor'
                  const currentPos = featuredIdMap.get(docId)
                  const isFeatured = currentPos !== undefined
                  const isBusy = processingId === docId

                  return (
                    <div
                      key={docId}
                      className={`flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 rounded-xl border p-3 transition ${
                        isFeatured
                          ? 'border-amber-200 bg-amber-50/40'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{fullName}</p>
                        <p className="truncate text-xs font-medium text-primary">
                          {doc.specialization || 'Consultant'}
                        </p>
                        {doc.clinicDetails?.name && (
                          <p className="truncate text-[11px] text-slate-500">
                            {doc.clinicDetails.name}
                            {doc.clinicDetails?.address?.city ? `, ${doc.clinicDetails.address.city}` : ''}
                          </p>
                        )}
                      </div>

                      {isFeatured ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                            <IoCheckmarkCircleOutline className="h-3.5 w-3.5" />
                            Pos #{currentPos}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemoveFeatured(docId)}
                            className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAddFeatured(doc)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark disabled:opacity-50"
                        >
                          <IoAddOutline className="h-3.5 w-3.5" />
                          {isBusy ? 'Adding...' : 'Feature'}
                        </button>
                      )}
                    </div>
                  )
                })
              )}
            </div>
            <Pagination {...pagedDoctors.pager} />
          </div>
        </div>
      )}
    </section>
  )
}

export default AdminFeaturedDoctors

const FeaturedDoctorRow = ({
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
  const isVisibleOnHome =
    doc.status === 'approved' && doc.isActive !== false && doc.accessMode !== 'hidden'

  return (
    <Reorder.Item
      value={doc}
      dragListener={false}
      dragControls={dragControls}
      className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 sm:p-3 shadow-sm hover:shadow-md select-none min-w-0"
    >
      <div
        className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 cursor-grab active:cursor-grabbing touch-none"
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
          className="w-10 sm:w-12 rounded-lg border border-slate-300 bg-slate-50 px-1 py-1.5 text-center text-xs font-bold text-slate-800 focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20"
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

      <div className="flex items-center gap-1 shrink-0 ml-auto sm:ml-0">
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
