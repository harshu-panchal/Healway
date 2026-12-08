import Pagination from '../../../components/Pagination'
import { confirmDialog, promptDialog } from '../../../utils/dialog'
import { useCallback, useEffect, useState } from 'react'
import { IoAddOutline, IoCloseOutline } from 'react-icons/io5'
import {
  getSubscriptionPlans,
  saveSubscriptionPlan,
  updateSubscriptionConfig,
  getAdminSubscriptions,
  activateSubscriptionManually,
  cancelAdminSubscription,
  getDoctors,
} from '../admin-services/adminService'
import { formatINR } from '../../../utils/subscriptionPricing'
import { getProviderTypeLabel } from '../../../utils/providerTypes'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const input = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'
const STATUS_CLASS = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  expired: 'bg-slate-100 text-slate-600 border-slate-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
}

const AdminSubscriptions = () => {
  const toast = useToast()
  const [tab, setTab] = useState('subs')
  const [loading, setLoading] = useState(true)
  const [plans, setPlans] = useState([])
  const [durations, setDurations] = useState([])
  const [gst, setGst] = useState(0)
  const [subs, setSubs] = useState([])
  const [subStatus, setSubStatus] = useState('')
  const [subPage, setSubPage] = useState(1)
  const [subMeta, setSubMeta] = useState({ total: 0, totalPages: 1 })
  const [showActivate, setShowActivate] = useState(false)

  const loadPlans = useCallback(async () => {
    const d = await getSubscriptionPlans()
    setPlans(d.plans)
    setDurations(d.durations)
    setGst(d.gstPercent)
  }, [])

  const loadSubs = useCallback(async () => {
    const d = await getAdminSubscriptions({ page: subPage, limit: 10, ...(subStatus ? { status: subStatus } : {}) })
    setSubs(d.items)
    setSubMeta(d.pagination)
  }, [subStatus, subPage])

  useEffect(() => {
    setLoading(true)
    Promise.all([loadPlans(), loadSubs()])
      .catch((e) => toast.error(e.message || 'Failed to load'))
      .finally(() => setLoading(false))
  }, [loadPlans, loadSubs, toast])

  const editPlan = (id, field, value) =>
    setPlans((prev) => prev.map((p) => (p._id === id ? { ...p, [field]: value } : p)))

  const savePlan = async (plan) => {
    try {
      await saveSubscriptionPlan(plan)
      toast.success(`Plan ${plan.code} saved`)
      await loadPlans()
    } catch (e) {
      toast.error(e.message)
    }
  }

  const addPlan = async () => {
    const code = await promptDialog({ title: 'New plan', message: 'Plan code (e.g. B11)', confirmText: 'Add plan' })
    if (!code) return
    try {
      await saveSubscriptionPlan({ code, name: 'New plan', minBranches: 1, maxBranches: 1, monthlyPrice: 0, sortOrder: plans.length })
      await loadPlans()
    } catch (e) {
      toast.error(e.message)
    }
  }

  const saveConfig = async () => {
    try {
      await updateSubscriptionConfig({ durations, gstPercent: Number(gst) })
      toast.success('Pricing settings saved')
    } catch (e) {
      toast.error(e.message)
    }
  }

  const cancel = async (id) => {
    if (!(await confirmDialog({ title: 'End subscription', message: 'End this subscription now? The provider will stop receiving referrals.', confirmText: 'End now', cancelText: 'Keep it', danger: true }))) return
    try {
      await cancelAdminSubscription(id)
      toast.success('Subscription cancelled')
      loadSubs()
    } catch (e) {
      toast.error(e.message)
    }
  }

  if (loading) return <PageLoader />

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-secondary">Subscriptions</h1>
          <p className="text-sm text-slate-500">Plans consultants buy to receive referrals.</p>
        </div>
        <button onClick={() => setShowActivate(true)} className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark">
          <IoAddOutline /> Activate plan for provider
        </button>
      </div>

      <div className="flex gap-2">
        {[['subs', 'Purchased Plans'], ['plans', 'Plans'], ['pricing', 'Durations & GST']].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${tab === k ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-600'}`}>{l}</button>
        ))}
      </div>

      {tab === 'plans' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr><th className="p-3">Code</th><th className="p-3">Name</th><th className="p-3">Min</th><th className="p-3">Max</th><th className="p-3">₹ / month</th><th className="p-3">Active</th><th className="p-3" /></tr>
            </thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p._id} className="border-t border-slate-100">
                  <td className="p-3 font-bold text-secondary">{p.code}</td>
                  <td className="p-2"><input className={input} value={p.name} onChange={(e) => editPlan(p._id, 'name', e.target.value)} /></td>
                  <td className="w-20 p-2"><input type="number" className={input} value={p.minBranches} onChange={(e) => editPlan(p._id, 'minBranches', e.target.value)} /></td>
                  <td className="w-20 p-2"><input type="number" className={input} value={p.maxBranches} onChange={(e) => editPlan(p._id, 'maxBranches', e.target.value)} /></td>
                  <td className="w-28 p-2"><input type="number" className={input} value={p.monthlyPrice} onChange={(e) => editPlan(p._id, 'monthlyPrice', e.target.value)} /></td>
                  <td className="p-3"><input type="checkbox" checked={p.isActive} onChange={(e) => editPlan(p._id, 'isActive', e.target.checked)} className="h-4 w-4 accent-[#1B9A2F]" /></td>
                  <td className="p-2"><button onClick={() => savePlan(p)} className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90">Save</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="border-t border-slate-100 p-3">
            <button onClick={addPlan} className="text-sm font-semibold text-primary hover:underline">+ Add plan</button>
          </div>
        </div>
      )}

      {tab === 'pricing' && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="space-y-2">
            {durations.map((d, i) => (
              <div key={d.key} className="grid grid-cols-[1fr_90px_110px] items-center gap-2 sm:grid-cols-[200px_100px_140px]">
                <input className={input} value={d.label} onChange={(e) => setDurations((p) => p.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <input type="number" min="1" className={input} value={d.months} title="Months" onChange={(e) => setDurations((p) => p.map((x, j) => (j === i ? { ...x, months: e.target.value } : x)))} />
                <div className="flex items-center gap-1">
                  <input type="number" min="0" max="100" className={input} value={d.discountPercent} onChange={(e) => setDurations((p) => p.map((x, j) => (j === i ? { ...x, discountPercent: e.target.value } : x)))} />
                  <span className="text-sm text-slate-500">% off</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-semibold text-slate-700">GST %</label>
            <input type="number" min="0" max="100" className={`${input} w-24`} value={gst} onChange={(e) => setGst(e.target.value)} />
            <span className="text-xs text-slate-400">0 = prices shown as "GST extra where applicable"</span>
          </div>
          <button onClick={saveConfig} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark">Save settings</button>
        </div>
      )}

      {tab === 'subs' && (
        <div className="space-y-3">
          <select className={`${input} max-w-[200px]`} value={subStatus} onChange={(e) => { setSubStatus(e.target.value); setSubPage(1) }}>
            <option value="">All (except pending)</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="cancelled">Cancelled</option>
            <option value="pending">Pending payment</option>
          </select>
          {subs.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">No subscriptions found.</p>
          ) : (
            <div className="space-y-2">
              {subs.map((s) => {
                const d = s.doctorId || {}
                return (
                  <div key={s._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
                    <div>
                      <p className="font-bold text-slate-900">{[d.firstName, d.lastName].filter(Boolean).join(' ') || 'Provider'} <span className="font-normal text-slate-500">· {getProviderTypeLabel(d.providerType)}{d.phone ? ` · ${d.phone}` : ''}</span></p>
                      <p className="text-slate-600">{s.planCode} · {s.durationLabel} · {formatINR(s.totalAmount)} <span className="text-xs text-slate-400">({s.payment?.method || '—'})</span></p>
                      {s.expiresAt && <p className="text-xs text-slate-400">{new Date(s.startsAt).toLocaleDateString('en-IN')} – {new Date(s.expiresAt).toLocaleDateString('en-IN')}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_CLASS[s.status]}`}>{s.status}</span>
                      {s.status === 'active' && <button onClick={() => cancel(s._id)} className="text-xs font-semibold text-red-600 hover:underline">End now</button>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <div className="mt-4">
            <Pagination currentPage={subPage} totalPages={subMeta.totalPages} totalItems={subMeta.total} itemsPerPage={10} onPageChange={setSubPage} />
          </div>
        </div>
      )}

      {showActivate && (
        <ActivateModal plans={plans.filter((p) => p.isActive)} durations={durations} onClose={() => setShowActivate(false)} onDone={() => { setShowActivate(false); loadSubs(); setTab('subs') }} />
      )}
    </div>
  )
}

const ActivateModal = ({ plans, durations, onClose, onDone }) => {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [results, setResults] = useState([])
  const [doctor, setDoctor] = useState(null)
  const [planId, setPlanId] = useState(plans[0]?._id || '')
  const [durationKey, setDurationKey] = useState(durations[0]?.key || 'monthly')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (search.trim().length < 2) { setResults([]); return undefined }
    const t = setTimeout(async () => {
      try {
        const res = await getDoctors({ search: search.trim(), limit: 8 })
        setResults(res?.data?.items || [])
      } catch { setResults([]) }
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  const submit = async () => {
    if (!doctor) return toast.error('Choose a provider')
    setBusy(true)
    try {
      await activateSubscriptionManually({ doctorId: doctor._id, planId, durationKey, note })
      toast.success('Plan activated')
      onDone()
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-secondary">Activate plan</h2>
          <button onClick={onClose} aria-label="Close"><IoCloseOutline className="h-6 w-6 text-slate-500" /></button>
        </div>
        {doctor ? (
          <div className="mb-3 flex items-center justify-between rounded-lg bg-primary/5 px-3 py-2 text-sm">
            <span className="font-semibold">{[doctor.firstName, doctor.lastName].filter(Boolean).join(' ')}</span>
            <button className="text-xs text-primary" onClick={() => setDoctor(null)}>Change</button>
          </div>
        ) : (
          <div className="mb-3">
            <input className={input} placeholder="Search provider by name…" value={search} onChange={(e) => setSearch(e.target.value)} />
            {results.length > 0 && (
              <div className="mt-1 max-h-44 overflow-y-auto rounded-lg border border-slate-200">
                {results.map((r) => (
                  <button key={r._id} onClick={() => setDoctor(r)} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50">
                    {[r.firstName, r.lastName].filter(Boolean).join(' ')} <span className="text-xs text-slate-400">{getProviderTypeLabel(r.providerType)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <select className={input} value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {plans.map((p) => <option key={p._id} value={p._id}>{p.code} – {formatINR(p.monthlyPrice)}/mo</option>)}
          </select>
          <select className={input} value={durationKey} onChange={(e) => setDurationKey(e.target.value)}>
            {durations.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </select>
        </div>
        <input className={`${input} mt-2`} placeholder="Note (e.g. paid by bank transfer)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button onClick={submit} disabled={busy} className="mt-4 h-11 w-full rounded-xl bg-primary font-semibold text-white hover:bg-primary-dark disabled:opacity-60">{busy ? 'Activating…' : 'Activate'}</button>
      </div>
    </div>
  )
}

export default AdminSubscriptions
