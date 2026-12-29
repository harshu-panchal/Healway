import { useEffect, useMemo, useState } from 'react'
import {
  IoAddOutline,
  IoCloseOutline,
  IoPencilOutline,
  IoSearchOutline,
  IoTrashOutline,
} from 'react-icons/io5'
import { useToast } from '../../../contexts/ToastContext'
import { confirmDialog } from '../../../utils/dialog'
import adminService from '../admin-services/adminService'
import PageLoader from '../../../components/PageLoader'

const AdminDirectorySpecialization = () => {
  const toast = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    symptoms: '',
  })

  const fetchItems = async () => {
    try {
      setLoading(true)
      const res = await adminService.getDirectorySpecializations()
      setItems(Array.isArray(res?.data) ? res.data : [])
    } catch (error) {
      toast.error(error?.message || 'Failed to load directory specializations')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchItems()
  }, [])

  const openCreateModal = () => {
    setEditingItem(null)
    setFormData({ name: '', description: '', symptoms: '' })
    setShowModal(true)
  }

  const openEditModal = (item) => {
    setEditingItem(item)
    setFormData({
      name: item.name || '',
      description: item.description || '',
      symptoms: Array.isArray(item.symptoms) ? item.symptoms.join(', ') : '',
    })
    setShowModal(true)
  }

  const closeModal = () => {
    if (submitting) return
    setShowModal(false)
    setEditingItem(null)
    setFormData({ name: '', description: '', symptoms: '' })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const name = formData.name.trim()
    if (!name) {
      toast.error('Please enter a specialization name')
      return
    }

    const payload = {
      name,
      description: formData.description.trim(),
      symptoms: formData.symptoms
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    }

    try {
      setSubmitting(true)
      if (editingItem) {
        const res = await adminService.updateDirectorySpecialization(editingItem._id, payload)
        if (res?.success) {
          toast.success('Directory specialization updated successfully')
          closeModal()
          fetchItems()
        } else {
          toast.error(res?.message || 'Failed to update directory specialization')
        }
      } else {
        const res = await adminService.createDirectorySpecialization(payload)
        if (res?.success) {
          toast.success('Directory specialization created successfully')
          closeModal()
          fetchItems()
        } else {
          toast.error(res?.message || 'Failed to create directory specialization')
        }
      }
    } catch (error) {
      toast.error(error?.message || 'Failed to save directory specialization')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (item) => {
    const ok = await confirmDialog({
      title: 'Delete directory specialization',
      message: `Are you sure you want to delete "${item.name}"?`,
      confirmText: 'Delete',
      danger: true,
    })
    if (!ok) return

    try {
      const res = await adminService.deleteDirectorySpecialization(item._id)
      if (res?.success) {
        toast.success('Directory specialization deleted successfully')
        fetchItems()
      } else {
        toast.error(res?.message || 'Failed to delete directory specialization')
      }
    } catch (error) {
      toast.error(error?.message || 'Failed to delete directory specialization')
    }
  }

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        String(item.name || '').toLowerCase().includes(q) ||
        String(item.description || '').toLowerCase().includes(q) ||
        (Array.isArray(item.symptoms) && item.symptoms.some((s) => s.toLowerCase().includes(q)))
    )
  }, [items, searchQuery])

  if (loading && items.length === 0) return <PageLoader />

  return (
    <div className="container mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Directory Specializations</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage specializations added for the Doctors Directory (separate from Consultant Specializations)
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark active:scale-95"
        >
          <IoAddOutline className="text-lg" />
          Add Directory Specialization
        </button>
      </div>

      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="relative">
          <IoSearchOutline className="absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search directory specializations..."
            className="w-full rounded-xl border-none py-2.5 pl-11 pr-4 text-sm outline-none focus:ring-0"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filteredItems.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-slate-800">No directory specializations found</p>
            <p className="mt-1 text-sm text-slate-500">
              Click &ldquo;Add Directory Specialization&rdquo; to create one.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Name</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Description</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Common Symptoms</th>
                  <th className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider text-slate-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => (
                  <tr key={item._id} className="transition-colors hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <span className="text-sm font-bold text-slate-900">{item.name}</span>
                    </td>
                    <td className="px-6 py-4">
                      <p className="max-w-sm truncate text-sm text-slate-500">{item.description || '—'}</p>
                    </td>
                    <td className="px-6 py-4">
                      {Array.isArray(item.symptoms) && item.symptoms.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.symptoms.map((sym, idx) => (
                            <span
                              key={`${sym}-${idx}`}
                              className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                            >
                              {sym}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="rounded-lg p-2 text-primary transition-colors hover:bg-primary/10"
                          title="Edit"
                        >
                          <IoPencilOutline className="text-lg" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="rounded-lg p-2 text-red-600 transition-colors hover:bg-red-50"
                          title="Delete"
                        >
                          <IoTrashOutline className="text-lg" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {editingItem ? 'Edit Directory Specialization' : 'Add Directory Specialization'}
                </h2>
                <p className="text-xs text-slate-500">Category: Directory Specialization</p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <IoCloseOutline className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Specialization Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Ayurvedic Practitioner"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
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
                  value={formData.symptoms}
                  onChange={(e) => setFormData((p) => ({ ...p, symptoms: e.target.value }))}
                  placeholder="Comma-separated (optional)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={closeModal}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : editingItem ? 'Update Specialization' : 'Save Specialization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminDirectorySpecialization
