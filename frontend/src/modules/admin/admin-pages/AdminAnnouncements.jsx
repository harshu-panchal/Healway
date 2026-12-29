import Pagination from '../../../components/Pagination'
import { usePagination } from '../../../utils/usePagination'
import { confirmDialog } from '../../../utils/dialog'
import React, { useState, useEffect } from 'react'
import { IoMegaphoneOutline, IoPeopleOutline, IoStatsChartOutline, IoTimeOutline, IoAddOutline, IoImageOutline, IoMenuOutline, IoCloseOutline, IoPencilOutline, IoTrashOutline, IoToggle, IoToggleOutline } from 'react-icons/io5'
import StatCard from '../admin-components/StatCard'
import { Reorder } from 'framer-motion'
import { useToast } from '../../../contexts/ToastContext'
import { getAllAnnouncements, getAnnouncementMetrics, createAdminAnnouncement, uploadAnnouncementImage, reorderAnnouncements, updateAdminAnnouncement, deleteAdminAnnouncement } from '../admin-services/adminService'
import { getFileUrl } from '../../../utils/apiClient'
import BrandLogo from '../../../components/BrandLogo'
import PageLoader from '../../../components/PageLoader'

const AdminAnnouncements = () => {
  const tomorrowDate = new Date()
  tomorrowDate.setDate(tomorrowDate.getDate() + 1)
  const tomorrow = tomorrowDate.toISOString().split('T')[0]
  const [announcements, setAnnouncements] = useState([])
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [filter, setFilter] = useState('all') // all, pending, active, rejected
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    targetType: 'both',
    priority: 'medium',
    expiryDate: '',
    image: '',
    contactNumber: '',
    whatsappNumber: ''
  })
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [brokenImages, setBrokenImages] = useState({});

  const toast = useToast()

  useEffect(() => {
    if (showModal) {
      document.body.style.overflow = 'hidden'
      document.documentElement.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
      document.documentElement.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
      document.documentElement.style.overflow = 'unset'
    }
  }, [showModal])

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)
      const [annData, metricsData] = await Promise.all([
        getAllAnnouncements(),
        getAnnouncementMetrics()
      ])
      setAnnouncements(annData?.data || [])
      setMetrics(metricsData?.data || null)
    } catch (error) {
      toast.error('Failed to fetch data')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      if (formData.contactNumber && !/^[6-9]\d{9}$/.test(formData.contactNumber.trim())) {
        toast.error('Contact number must be a valid 10-digit Indian mobile number')
        return
      }
      if (formData.whatsappNumber && !/^[6-9]\d{9}$/.test(formData.whatsappNumber.trim())) {
        toast.error('WhatsApp number must be a valid 10-digit Indian mobile number')
        return
      }
      if (formData.expiryDate && formData.expiryDate < tomorrow) {
        toast.error('Expiry date must be tomorrow or a later date')
        return
      }
      setSubmitting(true)
      if (isEditing) {
        await updateAdminAnnouncement(editingId, formData)
        toast.success('Announcement updated successfully')
      } else {
        await createAdminAnnouncement(formData)
        toast.success('Announcement published successfully')
      }
      setShowModal(false)
      setIsEditing(false)
      setEditingId(null)
      setFormData({
        title: '',
        content: '',
        targetType: 'both',
        priority: 'medium',
        expiryDate: '',
        image: '',
        contactNumber: '',
        whatsappNumber: ''
      })
      fetchData()
    } catch (error) {
      toast.error(error.response?.data?.message || (isEditing ? 'Failed to update announcement' : 'Failed to publish announcement'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditClick = (ann) => {
    setFormData({
      title: ann.title || '',
      content: ann.content || '',
      targetType: ann.targetType || 'both',
      priority: ann.priority || 'medium',
      expiryDate: ann.expiryDate ? ann.expiryDate.split('T')[0] : '',
      image: ann.image || '',
      contactNumber: (ann.contactNumber || '').replace(/\D/g, '').slice(-10),
      whatsappNumber: (ann.whatsappNumber || '').replace(/\D/g, '').slice(-10)
    })
    setEditingId(ann._id)
    setIsEditing(true)
    setShowModal(true)
  }

  const handleDeleteClick = async (id) => {
    if (await confirmDialog({ title: 'Delete announcement', message: 'Are you sure you want to delete this announcement? This cannot be undone.', confirmText: 'Delete', danger: true })) {
      try {
        await deleteAdminAnnouncement(id)
        toast.success('Announcement deleted successfully')
        fetchData()
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to delete announcement')
      }
    }
  }

  const handleToggleActive = async (ann) => {
    try {
      const nextActive = !ann.isActive
      await updateAdminAnnouncement(ann._id, { isActive: nextActive })
      toast.success(nextActive ? 'Announcement activated' : 'Announcement deactivated')
      fetchData()
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update announcement status')
    }
  }

  const handleReorder = async (newOrder) => {
    const updatedAnnouncements = [...announcements]
    const indices = paged.items.map(fa => announcements.findIndex(a => a._id === fa._id))
    indices.sort((a, b) => a - b)
    
    indices.forEach((index, i) => {
      updatedAnnouncements[index] = newOrder[i]
    })
    
    setAnnouncements(updatedAnnouncements)
    
    try {
      const orders = updatedAnnouncements.map((ann, index) => ({
        id: ann._id,
        sortOrder: index,
      }))
      
      await reorderAnnouncements(orders)
      toast.success('Announcement order updated successfully')
    } catch (error) {
      console.error('Error reordering announcements:', error)
      toast.error('Failed to update announcement order')
      fetchData()
    }
  }

  const filteredAnnouncements = announcements.filter(ann => {
    if (filter === 'pending') return ann.approvalStatus === 'pending'
    if (filter === 'active') return ann.approvalStatus === 'approved' && ann.isActive
    if (filter === 'inactive') return !ann.isActive
    if (filter === 'rejected') return ann.approvalStatus === 'rejected'
    return true
  })
  const paged = usePagination(filteredAnnouncements, 10, filter)

  if (loading && announcements.length === 0) return <PageLoader />

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Platform Announcements</h1>
          <p className="text-slate-500 text-sm mt-1">View global and provider announcements</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center justify-center gap-2 bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-medium hover:bg-indigo-700 transition-all shadow-sm active:scale-95"
        >
          <IoAddOutline className="text-xl" />
          <span>New Announcement</span>
        </button>
      </div>

      {/* Metrics Section */}
      <div className="grid gap-x-5 gap-y-9 pt-5 mb-8 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total" value={metrics?.totalAnnouncements || 0} icon={IoMegaphoneOutline} hint="All announcements" hintIcon={IoStatsChartOutline} tone="navy" />
        <StatCard label="Active" value={metrics?.activeAnnouncements || 0} icon={IoStatsChartOutline} hint="Visible to users" hintIcon={IoStatsChartOutline} tone="green" />
        <StatCard label="By Consultants" value={metrics?.doctorAnnouncements || 0} icon={IoPeopleOutline} hint="Posted by doctors" hintIcon={IoPeopleOutline} tone="orange" />
        <StatCard label="Pending" value={metrics?.pendingAnnouncements || 0} icon={IoTimeOutline} hint="Waiting for approval" hintIcon={IoTimeOutline} tone="red" />
      </div>

      {/* Announcements Table/List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="flex overflow-x-auto border-b border-slate-100 px-4 sm:px-6">
          {['all', 'pending', 'active', 'inactive', 'rejected'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-4 text-sm font-medium border-b-2 transition-colors -mb-[2px] capitalize ${filter === f ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 w-10"></th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Announcement</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Author</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Target</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <Reorder.Group
              as="tbody"
              axis="y"
              values={paged.items}
              onReorder={handleReorder}
              className="divide-y divide-slate-100"
            >
              {paged.items.map((ann) => (
                <Reorder.Item
                  as="tr"
                  key={ann._id}
                  value={ann}
                  className="hover:bg-slate-50/50 transition-colors cursor-move group"
                >
                  <td className="px-6 py-4 text-center">
                    <IoMenuOutline className="text-slate-300 group-hover:text-slate-500 transition-colors text-lg" />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {ann.image && !brokenImages[ann._id] ? (
                        <div 
                          className="w-10 h-10 rounded-lg bg-slate-100 overflow-hidden border border-slate-200 cursor-pointer shrink-0"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedImage(getFileUrl(ann.image))
                          }}
                          title="View Image"
                        >
                          <img
                            src={getFileUrl(ann.image)}
                            alt="Announcement"
                            className="w-full h-full object-cover"
                            onError={() => setBrokenImages((prev) => ({ ...prev, [ann._id]: true }))}
                          />
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-primary/5 border border-primary/20 p-1.5 flex items-center justify-center shrink-0" title="Default announcement image">
                          <BrandLogo className="w-full h-full object-contain" />
                        </div>
                      )}
                      <div className="max-w-xs">
                        <p className="text-sm font-bold text-slate-900 truncate">{ann.title}</p>
                        <p className="text-xs text-slate-500 truncate">{ann.content}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full w-fit mb-1 ${ann.senderRole === 'Admin' ? 'bg-indigo-50 text-indigo-600' : 'bg-primary/5 text-primary'
                        }`}>
                        {ann.senderRole.toUpperCase()}
                      </span>
                      <span className="text-xs text-slate-600 font-medium">{ann.senderId?.name || (ann.senderId?.firstName ? `${ann.senderId.firstName} ${ann.senderId.lastName}` : 'System')}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${ann.targetType === 'doctors' ? 'bg-blue-50 text-blue-600' :
                      ann.targetType === 'patients' ? 'bg-pink-50 text-pink-600' :
                        ann.targetType === 'supporting_partners' ? 'bg-emerald-50 text-emerald-700' :
                          'bg-slate-50 text-slate-600'
                      }`}>
                      {ann.targetType === 'supporting_partners' ? 'Supporting Partners' : ann.targetType.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider w-fit ${ann.approvalStatus === 'approved' ? 'bg-green-100 text-green-700' :
                        ann.approvalStatus === 'pending' ? 'bg-amber-100 text-amber-700' :
                          'bg-red-100 text-red-700'
                        }`}>
                        {ann.approvalStatus}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider w-fit ${ann.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        {ann.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(ann)}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${ann.isActive ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                        title={ann.isActive ? 'Set Inactive' : 'Set Active'}
                      >
                        {ann.isActive ? <IoToggle className="text-lg" /> : <IoToggleOutline className="text-lg" />}
                        <span>{ann.isActive ? 'Active' : 'Inactive'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditClick(ann)}
                        className="p-2 text-indigo-600 hover:text-indigo-900 rounded-lg hover:bg-indigo-50 transition-colors"
                        title="Edit"
                      >
                        <IoPencilOutline className="text-lg" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClick(ann._id)}
                        className="p-2 text-red-600 hover:text-red-900 rounded-lg hover:bg-red-50 transition-colors"
                        title="Delete"
                      >
                        <IoTrashOutline className="text-lg" />
                      </button>
                    </div>
                  </td>
                </Reorder.Item>
              ))}
            </Reorder.Group>
          </table>
          {filteredAnnouncements.length === 0 && (
            <div className="py-12 text-center text-slate-500">No {filter !== 'all' ? filter : ''} announcements found.</div>
          )}
        <div className="px-4 py-3 empty:hidden">
          <Pagination {...paged.pager} />
        </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => {
            if (!submitting) {
              setShowModal(false)
              setIsEditing(false)
              setEditingId(null)
              setFormData({
                title: '',
                content: '',
                targetType: 'both',
                priority: 'medium',
                expiryDate: '',
                image: '',
                contactNumber: '',
                whatsappNumber: ''
              })
            }
          }}></div>
          <div className="bg-white rounded-3xl w-full max-w-lg relative z-10 flex flex-col shadow-2xl max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 shrink-0">
              <h2 className="text-xl font-bold text-slate-900">{isEditing ? 'Edit Announcement' : 'Create Global Announcement'}</h2>
              <p className="text-slate-500 text-sm mt-1">{isEditing ? 'Modify the announcement details below.' : 'Send a notification to doctors, patients, or both.'}</p>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Announcement Title</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all outline-none"
                  placeholder="e.g. System Maintenance Update"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Content</label>
                <textarea
                  required
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all outline-none min-h-[120px] resize-none"
                  placeholder="Describe your announcement in detail..."
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Image (Optional)</label>
                <div className="flex items-center gap-2">
                  {formData.image && (
                    <div className="w-12 h-12 rounded-lg bg-slate-100 shrink-0 overflow-hidden border border-slate-200">
                      <img src={getFileUrl(formData.image)} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="relative flex-1">
                    <input
                      type="file"
                      id="image-upload"
                      className="hidden"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files[0];
                        if (file) {
                          setUploadingImage(true);
                          try {
                            const res = await uploadAnnouncementImage(file);
                            setFormData({ ...formData, image: res.data.url });
                            toast.success('Image uploaded successfully');
                          } catch (err) {
                            toast.error('Failed to upload image');
                          } finally {
                            setUploadingImage(false);
                          }
                        }
                      }}
                    />
                    <div className="flex gap-2">
                      <label
                        htmlFor="image-upload"
                        className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50 transition-colors ${uploadingImage ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        {uploadingImage ? <div className="w-4 h-4 rounded-full border-2 border-slate-400 border-t-transparent animate-spin"></div> : <IoAddOutline className="text-lg" />}
                        <span className="text-sm font-medium text-slate-600">{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                      </label>
                      {formData.image && (
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, image: '' })}
                          className="px-3 rounded-xl border border-slate-200 text-red-500 hover:bg-red-50"
                        >
                          <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Target Audience</label>
                  <select
                    value={formData.targetType}
                    onChange={(e) => setFormData({ ...formData, targetType: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all outline-none bg-white"
                  >
                    <option value="both">Both (All Users)</option>
                    <option value="doctors">Consultant Doctors Only</option>
                    <option value="patients">Referring Doctors Only</option>
                    <option value="supporting_partners">Supporting Partners Only</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Priority</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all outline-none bg-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Contact Number (Optional)</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={formData.contactNumber}
                    onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all outline-none"
                    placeholder="9876543210"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">WhatsApp Number (Optional)</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={formData.whatsappNumber}
                    onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all outline-none"
                    placeholder="9876543210"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Expiry Date (Optional)</label>
                <input
                  type="date"
                  value={formData.expiryDate}
                  min={tomorrow}
                  onChange={(e) => {
                    const selectedDate = e.target.value
                    if (selectedDate && selectedDate < tomorrow) {
                      toast.error('Expiry date must be tomorrow or a later date')
                      return
                    }
                    setFormData({ ...formData, expiryDate: selectedDate })
                  }}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all outline-none"
                />
              </div>
              <div className="flex gap-3 pt-2 shrink-0">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setShowModal(false)
                    setIsEditing(false)
                    setEditingId(null)
                    setFormData({
                      title: '',
                      content: '',
                      targetType: 'both',
                      priority: 'medium',
                      expiryDate: '',
                      image: '',
                      contactNumber: '',
                      whatsappNumber: ''
                    })
                  }}
                  className="flex-1 px-6 py-2.5 rounded-xl font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-6 py-2.5 rounded-xl font-medium text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : (isEditing ? 'Save Changes' : 'Publish Now')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {selectedImage && (
        <div 
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm cursor-zoom-out"
          onClick={() => setSelectedImage(null)}
        >
          <div 
            className="relative max-w-3xl max-h-[85vh] overflow-hidden rounded-2xl bg-white p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-slate-900/60 text-white hover:bg-slate-900/80 transition-colors z-10"
            >
              <IoCloseOutline className="text-xl" />
            </button>
            <img src={getFileUrl(selectedImage)} alt="Announcement Full View" className="max-w-full max-h-[80vh] object-contain rounded-lg" />
          </div>
        </div>
      )}
    </div>
  )
}

// Reusing medical icon for metrics
const IoMedicalOutline = ({ className }) => (
  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" className={className} height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path>
  </svg>
)


export default AdminAnnouncements
