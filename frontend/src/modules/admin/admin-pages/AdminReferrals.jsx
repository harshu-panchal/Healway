import { useEffect, useState } from 'react'
import {
  IoCalendarOutline,
  IoCheckmarkCircleOutline,
  IoCloseCircleOutline,
  IoDocumentTextOutline,
  IoFlashOutline,
  IoMicOutline,
  IoSearchOutline,
  IoTimeOutline,
} from 'react-icons/io5'
import Pagination from '../../../components/Pagination'
import { useToast } from '../../../contexts/ToastContext'
import { openFileViewer } from '../../../utils/fileViewer'
import { REFERRAL_STATUS_META, formatReferralDate } from '../../../utils/referralStatus'
import { REFERRER_TYPE_OPTIONS, getProviderTypeLabel } from '../../../utils/providerTypes'
import StatCard from '../admin-components/StatCard'
import { getAdminReferrals } from '../admin-services/adminService'

const PER_PAGE = 10
const BY_LABEL = { patient: 'Referring Doctor', doctor: 'Consultant', admin: 'Admin' }

const StatusBadge = ({ status }) => (
  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${REFERRAL_STATUS_META[status]?.className}`}>{REFERRAL_STATUS_META[status]?.label || status}</span>
)

const Party = ({ title, person, detail }) => (
  <div className="min-w-0">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</p>
    <p className="truncate font-semibold text-slate-800">{person?.name || 'Deleted account'}</p>
    <p className="truncate text-xs text-slate-500">{[detail, person?.phone].filter(Boolean).join(' · ')}</p>
  </div>
)

const DoctorDetails = ({ title, person, rows }) => (
  <div className="rounded-xl border border-slate-200 p-3">
    <p className="text-xs font-semibold uppercase text-slate-400">{title}</p>
    {person ? (
      <>
        <p className="mt-1 font-bold text-slate-900">{person.name}</p>
        <dl className="mt-2 space-y-1">
          {rows.filter(([, value]) => value).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="shrink-0 text-slate-500">{label}</dt>
              <dd className="min-w-0 break-words text-right font-semibold text-slate-800">{value}</dd>
            </div>
          ))}
        </dl>
      </>
    ) : (
      <p className="mt-1 text-slate-400">This account has been deleted.</p>
    )}
  </div>
)

const referrerRows = (p, type) => [
  ['Registered as', type],
  ['Degree', p?.degree],
  ['Profession', p?.profession],
  ['Phone', p?.phone],
  ['Email', p?.email],
]

const providerRows = (p, providerType) => {
  const address = p?.clinicDetails?.address || {}
  const fee = Number(p?.fees?.inPerson?.final ?? p?.consultationFee) || 0
  return [
    ['Type', getProviderTypeLabel(providerType)],
    ['Specialization', p?.specialization],
    ['Qualification', p?.qualification],
    ['Experience', p?.experienceYears > 0 ? `${p.experienceYears} years` : ''],
    ['Phone', p?.phone],
    ['Email', p?.email],
    ['Clinic', p?.clinicDetails?.name],
    ['Address', [address.line1, address.line2, address.city, address.state, address.postalCode].filter(Boolean).join(', ')],
    ['OPD fee', fee > 0 ? `₹${fee}` : ''],
  ]
}

const AdminReferrals = () => {
  const toast = useToast()
  const [items, setItems] = useState([])
  const [counts, setCounts] = useState({ total: 0, newReference: 0, pendingConsultation: 0, patientVisited: 0, cancelled: 0 })
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [tab, setTab] = useState('')
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState('')

  useEffect(() => {
    let active = true
    // Small delay so typing does not send a request per letter
    const timer = setTimeout(async () => {
      try {
        const data = await getAdminReferrals({ page, limit: PER_PAGE, status, tab, search: search.trim() })
        if (!active) return
        setItems(data.items)
        if (data.counts) setCounts(data.counts)
        setMeta(data.pagination)
      } catch (error) {
        if (active) toast.error(error.message || 'Failed to load referrals')
      } finally {
        if (active) setLoading(false)
      }
    }, 300)
    return () => { active = false; clearTimeout(timer) }
  }, [page, status, tab, search, toast])

  const selectTab = (nextTab) => {
    setTab(nextTab)
    setStatus('')
    setPage(1)
  }

  return (
    <section className="space-y-4 pb-20">
      <header className="border-b border-slate-200 pb-3">
        <h1 className="text-2xl font-bold text-slate-900">Referrals</h1>
        <p className="text-sm text-slate-600">Every referral sent from Referring Doctors to consultants and centres</p>
      </header>

      <div className="grid gap-x-5 gap-y-9 pt-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Total Referred Patient"
          value={counts.total}
          hint="All referrals"
          hintIcon={IoCalendarOutline}
          icon={IoDocumentTextOutline}
          tone="navy"
          selected={!tab && !status}
          onClick={() => selectTab('')}
        />
        <StatCard
          label="New Reference"
          value={counts.newReference}
          hint="Last 24 hours"
          hintIcon={IoCalendarOutline}
          icon={IoFlashOutline}
          tone="cyan"
          selected={tab === 'new_reference'}
          onClick={() => selectTab('new_reference')}
        />
        <StatCard
          label="Pending Consultation"
          value={counts.pendingConsultation}
          hint="Awaiting visit"
          hintIcon={IoTimeOutline}
          icon={IoTimeOutline}
          tone="orange"
          selected={tab === 'pending_consultation'}
          onClick={() => selectTab('pending_consultation')}
        />
        <StatCard
          label="Patient Visited"
          value={counts.patientVisited}
          hint="Visited & completed"
          hintIcon={IoCheckmarkCircleOutline}
          icon={IoCheckmarkCircleOutline}
          tone="green"
          selected={tab === 'visited'}
          onClick={() => selectTab('visited')}
        />
        <StatCard
          label="Cancelled"
          value={counts.cancelled}
          hint="Cancelled referrals"
          hintIcon={IoCloseCircleOutline}
          icon={IoCloseCircleOutline}
          tone="red"
          selected={tab === 'cancelled'}
          onClick={() => selectTab('cancelled')}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <IoSearchOutline className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Search patient, referring doctor or consultant (name or phone)" className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm focus:border-primary focus:outline-none" />
        </div>
        <select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setTab(''); setPage(1) }} className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm sm:w-56">
          <option value="">All statuses</option>
          {Object.entries(REFERRAL_STATUS_META).map(([key, m]) => <option key={key} value={key}>{m.label}</option>)}
        </select>
      </div>

      {loading ? (
        <p className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500">Loading referrals...</p>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          <IoDocumentTextOutline className="mx-auto mb-2 h-10 w-10 text-slate-300" />
          No referrals found
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((r) => {
            const open = openId === r._id
            const referrerType = REFERRER_TYPE_OPTIONS.find((o) => o.value === r.referrer?.registeringAs)?.label
            return (
              <article key={r._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-400">{formatReferralDate(r.createdAt)}</p>
                  <StatusBadge status={r.status} />
                </div>
                <div className="mt-3 grid gap-4 text-sm md:grid-cols-3">
                  <Party title="Patient" person={{ name: r.patient?.name, phone: r.patient?.mobile }} detail={[r.patient?.age && `${r.patient.age} yrs`, r.patient?.gender, r.forSelf && 'self'].filter(Boolean).join(', ')} />
                  <Party title="Referred by" person={r.referrer} detail={referrerType} />
                  <Party title="Referred to" person={r.provider} detail={r.provider?.specialization || getProviderTypeLabel(r.providerType)} />
                </div>
                <button type="button" onClick={() => setOpenId(open ? '' : r._id)} aria-expanded={open} className="mt-3 text-xs font-bold text-primary">
                  {open ? 'Hide details' : 'View details'}
                </button>
                {open && (
                  <div className="mt-3 grid gap-4 border-t border-slate-100 pt-3 text-sm md:grid-cols-2">
                    <DoctorDetails title="Referring doctor" person={r.referrer} rows={referrerRows(r.referrer, referrerType)} />
                    <DoctorDetails title="Consultant / centre" person={r.provider} rows={providerRows(r.provider, r.providerType)} />
                    <div>
                      <p className="text-xs font-semibold uppercase text-slate-400">Clinical note</p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-slate-700">{r.clinicalNote || 'None'}</p>
                      {r.voiceNoteUrl && (
                        <button type="button" onClick={() => openFileViewer(r.voiceNoteUrl, 'Voice note')} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">
                          <IoMicOutline className="h-4 w-4" /> Play voice note
                        </button>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase text-slate-400">Status history</p>
                      <ul className="mt-1 space-y-1.5">
                        {(r.statusHistory || []).map((h, i) => (
                          <li key={i} className="text-slate-700">
                            <b>{REFERRAL_STATUS_META[h.status]?.label || h.status}</b>
                            <span className="text-xs text-slate-400"> · {BY_LABEL[h.by] || h.by} · {formatReferralDate(h.at)}</span>
                            {h.note && <p className="text-xs text-slate-500">{h.note}</p>}
                          </li>
                        ))}
                        {!r.statusHistory?.length && <li className="text-slate-400">No history</li>}
                      </ul>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      <Pagination currentPage={page} totalPages={meta.totalPages} totalItems={meta.total} itemsPerPage={PER_PAGE} onPageChange={setPage} />
    </section>
  )
}

export default AdminReferrals
