import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoAddOutline,
  IoArrowBackOutline,
  IoBusinessOutline,
  IoCall,
  IoCloseOutline,
  IoLocation,
  IoPersonOutline,
  IoSearchOutline,
  IoShieldCheckmarkOutline,
  IoCheckmarkCircleOutline,
} from 'react-icons/io5'
import { TbStethoscope } from 'react-icons/tb'
import { ApiClient } from '../../utils/apiClient'
import { getProviderTypeLabel, isCentreProvider, PROVIDER_TYPES } from '../../utils/providerTypes'
import { useToast } from '../../contexts/ToastContext'
import PageLoader from '../../components/PageLoader'

const directoryApiClient = new ApiClient('patient')

const initialFormState = {
  name: '',
  specialization: '',
  clinicName: '',
  address: '',
  phone: '',
}

const formatClinicAddress = (clinicDetails) => {
  const addr = clinicDetails?.address
  if (!addr) return ''
  return [addr.line1, addr.line2, addr.city, addr.state, addr.postalCode]
    .filter(Boolean)
    .join(', ')
}

const mapPatientDoctorToDirectory = (doc) => {
  const fullName = [doc.firstName, doc.lastName].filter(Boolean).join(' ').trim()
  const isCentre = isCentreProvider(doc)
  const clinicName = doc.clinicDetails?.name || ''
  const doctorTitle = fullName
    ? (fullName.toLowerCase().startsWith('dr.') ? fullName : `Dr. ${fullName}`)
    : 'Doctor'

  return {
    _id: `doctor-${doc._id}`,
    name: isCentre ? (clinicName || doctorTitle) : doctorTitle,
    subName: isCentre && fullName ? doctorTitle : '',
    providerType: doc.providerType || PROVIDER_TYPES.CONSULTANT_DOCTOR,
    specialization: String(doc.specialization || getProviderTypeLabel(doc.providerType)).toUpperCase(),
    clinicName: isCentre ? '' : clinicName,
    address: formatClinicAddress(doc.clinicDetails) || 'Address not available',
    phone: doc.phone || '',
    isVerified: true,
  }
}

const CATEGORY_TABS = [
  { key: 'all', label: 'All' },
  { key: 'consultant', label: 'Doctors' },
  { key: 'lab', label: 'Laboratories' },
  { key: 'radiology', label: 'Radiology Centres' },
]

const matchesCategoryTab = (doc, tabKey) => {
  if (tabKey === 'all') return true
  const type = doc.providerType
  const spec = String(doc.specialization || '').toLowerCase()
  if (tabKey === 'lab') {
    return type === PROVIDER_TYPES.LABORATORY || /laborator/i.test(spec)
  }
  if (tabKey === 'radiology') {
    return (
      [
        PROVIDER_TYPES.RADIOLOGY_CENTRE,
        PROVIDER_TYPES.SONOGRAPHY_CENTRE,
        PROVIDER_TYPES.XRAY_CENTRE,
        PROVIDER_TYPES.MRI_CENTRE,
      ].includes(type) || /(radiology|sonology|sonography|x-?ray|mri)/i.test(spec)
    )
  }
  if (tabKey === 'consultant') {
    return !matchesCategoryTab(doc, 'lab') && !matchesCategoryTab(doc, 'radiology')
  }
  return true
}

const DoctorsDirectory = ({ backTo }) => {
  const navigate = useNavigate()
  const toast = useToast()

  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [categoryTab, setCategoryTab] = useState('all')
  const [selectedSpecialty, setSelectedSpecialty] = useState('all')

  const [showAddModal, setShowAddModal] = useState(false)
  const [formData, setFormData] = useState(initialFormState)
  const [submitting, setSubmitting] = useState(false)

  const fetchDirectory = useCallback(async () => {
    try {
      setLoading(true)
      try {
        const res = await directoryApiClient.get('/public/doctors-directory')
        if (res?.success && Array.isArray(res?.data?.items)) {
          setDoctors(res.data.items)
          return
        }
      } catch {
        // Fallback to /patients/doctors if public directory endpoint is unavailable
      }

      const fallbackRes = await directoryApiClient.get('/patients/doctors', { page: 1, limit: 500 })
      const items = fallbackRes?.data?.items || []
      setDoctors(items.map(mapPatientDoctorToDirectory))
    } catch (error) {
      console.error('Failed to load doctors directory:', error)
      setDoctors([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDirectory()
  }, [fetchDirectory])

  const categoryFilteredDoctors = useMemo(
    () => doctors.filter((doc) => matchesCategoryTab(doc, categoryTab)),
    [doctors, categoryTab]
  )

  const specializations = useMemo(() => {
    const unique = new Set()
    categoryFilteredDoctors.forEach((doc) => {
      if (doc.specialization) {
        unique.add(String(doc.specialization).trim().toUpperCase())
      }
    })
    return Array.from(unique)
  }, [categoryFilteredDoctors])

  const filteredDoctors = useMemo(() => {
    const term = search.trim().toLowerCase()
    return categoryFilteredDoctors.filter((doc) => {
      const matchesSpec =
        selectedSpecialty === 'all' ||
        String(doc.specialization || '').toUpperCase() === selectedSpecialty

      if (!matchesSpec) return false
      if (!term) return true

      return [doc.name, doc.subName, doc.specialization, doc.clinicName, doc.address, doc.phone]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(term))
    })
  }, [categoryFilteredDoctors, search, selectedSpecialty])

  const handleAddSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return

    if (!formData.name.trim() || !formData.specialization.trim() || !formData.address.trim() || !formData.phone.trim()) {
      toast.error('Please fill in Doctor Name, Specialization, Address, and Contact Number.')
      return
    }

    try {
      setSubmitting(true)
      const res = await directoryApiClient.post('/public/doctors-directory', {
        name: formData.name.trim(),
        specialization: formData.specialization.trim(),
        clinicName: formData.clinicName.trim(),
        address: formData.address.trim(),
        phone: formData.phone.trim(),
      })

      if (res?.success) {
        toast.success('Doctor added to directory successfully')
        setFormData(initialFormState)
        setShowAddModal(false)
        await fetchDirectory()
      } else {
        toast.error(res?.message || 'Failed to add doctor')
      }
    } catch (error) {
      toast.error(error?.message || 'Failed to add doctor')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {backTo && (
            <button
              type="button"
              onClick={() => navigate(backTo)}
              className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-primary"
            >
              <IoArrowBackOutline className="h-4 w-4" />
              Back to Dashboard
            </button>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-secondary sm:text-3xl">
            Doctors Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Find specialist doctors, laboratories, radiology centres, addresses, and direct contact numbers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark active:scale-[0.98]"
        >
          <IoAddOutline className="h-5 w-5" />
          Add Doctor
        </button>
      </div>

      {/* Search & Category / Specialty Filters */}
      <div className="space-y-3">
        <div className="relative max-w-2xl">
          <IoSearchOutline className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by doctor, lab, radiology centre, specialization, address, or phone..."
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {/* Category tabs: All / Doctors / Laboratories / Radiology Centres */}
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CATEGORY_TABS.map((tab) => {
            const count = doctors.filter((d) => matchesCategoryTab(d, tab.key)).length
            const active = categoryTab === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setCategoryTab(tab.key)
                  setSelectedSpecialty('all')
                }}
                className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'border-secondary bg-secondary text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-secondary hover:text-secondary'
                }`}
              >
                {tab.label} ({count})
              </button>
            )
          })}
        </div>

        {specializations.length > 1 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setSelectedSpecialty('all')}
              className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedSpecialty === 'all'
                  ? 'border-primary bg-primary text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'
              }`}
            >
              All Specializations ({categoryFilteredDoctors.length})
            </button>
            {specializations.map((spec) => (
              <button
                key={spec}
                type="button"
                onClick={() => setSelectedSpecialty(spec)}
                className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedSpecialty === spec
                    ? 'border-primary bg-primary text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'
                }`}
              >
                {spec}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Directory Cards */}
      {loading ? (
        <PageLoader />
      ) : filteredDoctors.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <p className="text-base font-semibold text-slate-800">No doctors, labs, or radiology centres found</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search or filter, or add a new entry to the directory.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredDoctors.map((doc) => (
            <article
              key={doc._id}
              className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm transition hover:border-amber-300 hover:shadow-md"
            >
              <div>
                {/* Doctor / Centre Name + Verified Badges */}
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
                    {doc.name}
                  </h2>
                  {doc.isVerified !== false && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-amber-500" title="Verified">
                      <IoCheckmarkCircleOutline className="h-4 w-4" />
                      <IoShieldCheckmarkOutline className="h-4 w-4" />
                    </div>
                  )}
                </div>

                <hr className="my-3.5 border-slate-100" />

                {/* Specialty Pill */}
                <div className="mb-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-indigo-900">
                    <TbStethoscope className="h-4 w-4 shrink-0 text-indigo-700" />
                    <span>{doc.specialization}</span>
                  </span>
                </div>

                {/* Doctor sub-name for Lab/Radiology centres */}
                {doc.subName && (
                  <div className="mb-2.5 flex items-start gap-2.5 text-sm font-medium text-slate-700">
                    <IoPersonOutline className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                    <span>{doc.subName}</span>
                  </div>
                )}

                {/* Clinic / Centre Name */}
                {doc.clinicName && (
                  <div className="mb-2.5 flex items-start gap-2.5 text-sm font-medium text-slate-700">
                    <IoBusinessOutline className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <span>{doc.clinicName}</span>
                  </div>
                )}

                {/* Address */}
                <div className="mb-4 flex items-start gap-2.5 text-sm leading-relaxed text-slate-600">
                  <IoLocation className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <span>{doc.address}</span>
                </div>
              </div>

              {/* Contact Number Pill */}
              {doc.phone && (
                <div>
                  <a
                    href={`tel:${doc.phone}`}
                    className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-4 py-2 text-sm font-bold text-slate-900 ring-1 ring-slate-200/70 transition hover:bg-emerald-50 hover:text-emerald-800 hover:ring-emerald-200"
                  >
                    <IoCall className="h-4 w-4 text-emerald-600" />
                    <span>{doc.phone}</span>
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Add Doctor Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Add Doctor to Directory</h2>
                <p className="text-xs text-slate-500">Enter specialist doctor, lab, or radiology details</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <IoCloseOutline className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Doctor / Centre Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="Enter doctor or centre name"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Specialization <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.specialization}
                  onChange={(e) => setFormData((prev) => ({ ...prev, specialization: e.target.value }))}
                  placeholder="e.g. Cardiologist, Radiology, Laboratory"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Clinic / Imaging Center / Lab Name
                </label>
                <input
                  type="text"
                  value={formData.clinicName}
                  onChange={(e) => setFormData((prev) => ({ ...prev, clinicName: e.target.value }))}
                  placeholder="Enter clinic or centre name"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Address <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
                  placeholder="Enter full address"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-slate-700">
                  Contact Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                  placeholder="Enter contact number"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Doctor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default DoctorsDirectory
