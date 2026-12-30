import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoArrowBackOutline,
  IoBusinessOutline,
  IoCall,
  IoLocation,
  IoPersonOutline,
  IoSearchOutline,
  IoShieldCheckmarkOutline,
  IoCheckmarkCircleOutline,
} from 'react-icons/io5'
import { TbStethoscope } from 'react-icons/tb'
import { ApiClient, getFileUrl } from '../../utils/apiClient'
import { getProviderTypeLabel, isCentreProvider, PROVIDER_TYPES } from '../../utils/providerTypes'
import { usePagination } from '../../utils/usePagination'
import Pagination from '../../components/Pagination'
import PageLoader from '../../components/PageLoader'

const ITEMS_PER_PAGE = 12

const HIDDEN_DIRECTORY_CATEGORIES = new Set([
  'RADIOLOGY CENTRES',
  'SURGEON',
  'GENERAL PHYSICIAN',
])

const directoryApiClient = new ApiClient('patient')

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
    city: String(doc.clinicDetails?.address?.city || '').trim(),
    state: String(doc.clinicDetails?.address?.state || '').trim(),
    address: formatClinicAddress(doc.clinicDetails) || 'Address not available',
    phone: doc.phone || '',
    profileImage: doc.profileImage || '',
    isVerified: true,
  }
}

const DoctorsDirectory = ({ backTo }) => {
  const navigate = useNavigate()

  const [doctors, setDoctors] = useState([])
  const [directorySpecializations, setDirectorySpecializations] = useState([])
  const [locationStates, setLocationStates] = useState([])
  const [locationCities, setLocationCities] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedSpecialty, setSelectedSpecialty] = useState('all')
  const [selectedState, setSelectedState] = useState('all')
  const [selectedCity, setSelectedCity] = useState('all')

  const fetchDirectory = useCallback(async () => {
    try {
      setLoading(true)
      const [dirRes, specRes, statesRes] = await Promise.allSettled([
        directoryApiClient.get('/public/doctors-directory'),
        directoryApiClient.get('/public/doctors-directory/specializations'),
        directoryApiClient.get('/location/state'),
      ])

      if (specRes.status === 'fulfilled' && specRes.value?.success && Array.isArray(specRes.value?.data)) {
        setDirectorySpecializations(specRes.value.data)
      }

      if (statesRes.status === 'fulfilled' && statesRes.value?.success && Array.isArray(statesRes.value?.data)) {
        setLocationStates(statesRes.value.data)
      }

      if (dirRes.status === 'fulfilled' && dirRes.value?.success && Array.isArray(dirRes.value?.data?.items)) {
        setDoctors(dirRes.value.data.items)
        return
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

  useEffect(() => {
    let active = true
    const endpoint = (() => {
      if (selectedState === 'all') return '/location/cities'
      const matched = locationStates.find(
        (s) => String(s?.name || '').trim().toLowerCase() === selectedState.trim().toLowerCase()
      )
      return matched?._id ? `/location/city/${matched._id}` : null
    })()

    if (!endpoint) {
      setLocationCities([])
      return
    }

    directoryApiClient
      .get(endpoint)
      .then((res) => {
        if (!active) return
        if (res?.success && Array.isArray(res?.data)) {
          setLocationCities(res.data)
        } else {
          setLocationCities([])
        }
      })
      .catch(() => {
        if (active) setLocationCities([])
      })
    return () => {
      active = false
    }
  }, [selectedState, locationStates])

  const categories = useMemo(() => {
    const map = new Map()
    const addCategory = (raw) => {
      const clean = String(raw || '').trim()
      if (!clean) return
      const key = clean.toUpperCase()
      if (HIDDEN_DIRECTORY_CATEGORIES.has(key)) return
      if (!map.has(key)) map.set(key, key)
    }

    directorySpecializations.forEach((s) => addCategory(s?.name))
    doctors.forEach((doc) => addCategory(doc?.specialization))

    return Array.from(map.values())
  }, [doctors, directorySpecializations])

  const states = useMemo(() => {
    const map = new Map()
    locationStates.forEach((s) => {
      const state = String(s?.name || '').trim()
      if (state) {
        const key = state.toLowerCase()
        if (!map.has(key)) map.set(key, state)
      }
    })
    doctors.forEach((doc) => {
      const state = String(doc.state || '').trim()
      if (state) {
        const key = state.toLowerCase()
        if (!map.has(key)) map.set(key, state)
      }
    })
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b))
  }, [doctors, locationStates])

  const cities = useMemo(() => {
    const map = new Map()
    const stateTerm = selectedState === 'all' ? '' : selectedState.toLowerCase()
    locationCities.forEach((c) => {
      const city = String(c?.name || '').trim()
      if (city) {
        const key = city.toLowerCase()
        if (!map.has(key)) map.set(key, city)
      }
    })
    doctors.forEach((doc) => {
      if (stateTerm) {
        const docState = String(doc.state || '').trim().toLowerCase()
        const docAddress = String(doc.address || '').toLowerCase()
        if (docState ? docState !== stateTerm : !docAddress.includes(stateTerm)) {
          return
        }
      }
      const city = String(doc.city || '').trim()
      if (city) {
        const key = city.toLowerCase()
        if (!map.has(key)) map.set(key, city)
      }
    })
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b))
  }, [doctors, selectedState, locationCities])

  const filteredDoctors = useMemo(() => {
    const term = search.trim().toLowerCase()
    const stateTerm = selectedState === 'all' ? '' : selectedState.toLowerCase()
    const cityTerm = selectedCity === 'all' ? '' : selectedCity.toLowerCase()
    return doctors.filter((doc) => {
      const matchesSpec =
        selectedSpecialty === 'all' ||
        String(doc.specialization || '').trim().toUpperCase() === selectedSpecialty

      if (!matchesSpec) return false

      if (stateTerm) {
        const docState = String(doc.state || '').trim().toLowerCase()
        const docAddress = String(doc.address || '').toLowerCase()
        if (docState ? docState !== stateTerm : !docAddress.includes(stateTerm)) {
          return false
        }
      }

      if (cityTerm) {
        const docCity = String(doc.city || '').trim().toLowerCase()
        const docAddress = String(doc.address || '').toLowerCase()
        if (docCity ? docCity !== cityTerm : !docAddress.includes(cityTerm)) {
          return false
        }
      }

      if (!term) return true

      return [doc.name, doc.subName, doc.specialization, doc.clinicName, doc.state, doc.city, doc.address, doc.phone]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(term))
    })
  }, [doctors, search, selectedSpecialty, selectedState, selectedCity])

  const paged = usePagination(
    filteredDoctors,
    ITEMS_PER_PAGE,
    `${selectedSpecialty}|${selectedState}|${selectedCity}|${search}`
  )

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
      </div>

      {/* Search & Category / Specialty / City Filters */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-2xl">
            <IoSearchOutline className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by doctor, lab, radiology centre, specialization, address, or phone..."
              className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {states.length > 0 && (
            <div className="relative w-full sm:w-48 shrink-0">
              <IoLocation className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
              <select
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value)
                  setSelectedCity('all')
                }}
                aria-label="Filter by state"
                className="w-full appearance-none rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-8 text-sm font-medium text-slate-700 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              >
                <option value="all">All States ({states.length})</option>
                {states.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>
          )}

          {cities.length > 0 && (
            <div className="relative w-full sm:w-48 shrink-0">
              <IoLocation className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-500" />
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                aria-label="Filter by city"
                className="w-full appearance-none rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-8 text-sm font-medium text-slate-700 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              >
                <option value="all">All Cities ({cities.length})</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>
          )}
          {categories.length > 0 && (
            <div className="relative w-full sm:w-56 shrink-0">
              <TbStethoscope className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary" />
              <select
                value={selectedSpecialty}
                onChange={(e) => setSelectedSpecialty(e.target.value)}
                aria-label="Filter by directory specialization"
                className="w-full appearance-none rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-8 text-sm font-medium text-slate-700 shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              >
                <option value="all">Directory Specialization ({categories.length})</option>
                {categories.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {(categories.length > 1) && (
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
              All Specializations ({doctors.length})
            </button>
            {categories.map((spec) => (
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
            Try clearing your search or filter.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {paged.items.map((doc) => (
            <article
              key={doc._id}
              className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm transition hover:border-amber-300 hover:shadow-md"
            >
              <div>
                {/* Doctor / Centre Name + Verified Badges + Profile Photo */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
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

                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                    {doc.profileImage ? (
                      <img
                        src={getFileUrl(doc.profileImage)}
                        alt={doc.name}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none'
                          const fallback = e.currentTarget.nextElementSibling
                          if (fallback) fallback.style.display = 'flex'
                        }}
                      />
                    ) : null}
                    <div
                      className={`h-full w-full items-center justify-center bg-slate-100 text-slate-400 ${
                        doc.profileImage ? 'hidden' : 'flex'
                      }`}
                    >
                      <IoPersonOutline className="h-6 w-6" />
                    </div>
                  </div>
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

          {paged.pager.totalPages > 1 && (
            <div className="pt-2">
              <Pagination
                {...paged.pager}
                onPageChange={(page) => {
                  paged.pager.onPageChange(page)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default DoctorsDirectory
