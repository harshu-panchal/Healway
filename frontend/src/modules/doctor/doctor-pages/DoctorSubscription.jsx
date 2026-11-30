import { useEffect, useMemo, useState } from 'react'
import { IoCheckmarkCircle, IoAlertCircleOutline } from 'react-icons/io5'
import {
  getSubscriptionOverview,
  createSubscriptionCheckout,
  verifySubscriptionPayment,
} from '../doctor-services/doctorService'
import { computePrice, formatINR } from '../../../utils/subscriptionPricing'
import PageLoader from '../../../components/PageLoader'
import { useToast } from '../../../contexts/ToastContext'

const DoctorSubscription = () => {
  const toast = useToast()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [planId, setPlanId] = useState('')
  const [durationKey, setDurationKey] = useState('monthly')
  const [paying, setPaying] = useState(false)

  const load = async () => {
    try {
      const res = await getSubscriptionOverview()
      setData(res)
      setPlanId((prev) => prev || res.plans?.[0]?._id || '')
    } catch (error) {
      toast.error(error.message || 'Failed to load plans')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const plan = data?.plans?.find((p) => p._id === planId)
  const duration = data?.durations?.find((d) => d.key === durationKey)
  const price = useMemo(() => computePrice(plan, duration, data?.gstPercent), [plan, duration, data?.gstPercent])

  const pay = async () => {
    if (!plan || !duration || paying) return
    if (!window.Razorpay) return toast.error('Payment service failed to load. Please refresh and try again.')
    setPaying(true)
    try {
      const order = await createSubscriptionCheckout(plan._id, duration.key)
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: 'RefNex',
        description: `${plan.code} plan - ${duration.label}`,
        theme: { color: '#1B9A2F' },
        handler: async (response) => {
          try {
            await verifySubscriptionPayment({ subscriptionId: order.subscriptionId, ...response })
            toast.success('Plan activated. You can now receive referrals.')
            await load()
          } catch (error) {
            toast.error(error.message || 'Payment verification failed')
          } finally {
            setPaying(false)
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      })
      rzp.open()
    } catch (error) {
      toast.error(error.message || 'Could not start payment')
      setPaying(false)
    }
  }

  if (loading) return <PageLoader />
  if (!data) return null

  if (!data.required) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
        Your account type has view-only access, so no plan is required.
      </div>
    )
  }

  const { current } = data

  return (
    <div className="mx-auto max-w-2xl pb-8">
      <h1 className="mb-1 text-2xl font-bold text-secondary">Subscription Plan</h1>
      <p className="mb-4 text-sm text-slate-500">An active plan is required to receive referrals from general practitioners.</p>

      <div className={`mb-5 flex items-start gap-3 rounded-2xl border p-4 ${current.active ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
        {current.active ? <IoCheckmarkCircle className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" /> : <IoAlertCircleOutline className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />}
        <div className="text-sm">
          {current.active ? (
            <>
              <p className="font-bold text-emerald-800">{current.planCode} plan is active</p>
              <p className="text-emerald-700">Valid until {new Date(current.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} ({current.daysLeft} days left). Buying again extends your plan.</p>
            </>
          ) : (
            <>
              <p className="font-bold text-amber-800">No active plan</p>
              <p className="text-amber-700">Your profile is visible, but general practitioners cannot refer patients to you until you subscribe.</p>
            </>
          )}
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-base font-bold text-secondary">Select Branch Plan</h2>
        <div className="space-y-2">
          {data.plans.map((p) => (
            <label key={p._id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition ${planId === p._id ? 'border-primary bg-primary/5' : 'border-slate-200 hover:border-primary/50'}`}>
              <input type="radio" name="plan" checked={planId === p._id} onChange={() => setPlanId(p._id)} className="h-4 w-4 accent-[#1B9A2F]" />
              <span className="flex-1 font-medium text-slate-800">{p.code} – {p.name}</span>
              <span className="font-bold text-slate-900">{formatINR(p.monthlyPrice)}<span className="text-xs font-normal text-slate-500">/month</span></span>
            </label>
          ))}
        </div>

        <h2 className="mb-3 mt-6 text-base font-bold text-secondary">Select Subscription Duration</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {data.durations.map((d) => (
            <label key={d.key} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition ${durationKey === d.key ? 'border-primary bg-primary/5' : 'border-slate-200 hover:border-primary/50'}`}>
              <input type="radio" name="duration" checked={durationKey === d.key} onChange={() => setDurationKey(d.key)} className="h-4 w-4 accent-[#1B9A2F]" />
              <span className="font-medium text-slate-800">{d.label}{d.discountPercent ? ` – ${d.discountPercent}% Off` : ''}</span>
            </label>
          ))}
        </div>

        <div className="mt-6 rounded-2xl bg-slate-50 p-4">
          <p className="text-sm text-slate-600">Total Subscription Amount</p>
          <p className="my-1 text-3xl font-extrabold text-primary-dark">{formatINR(price.totalAmount)}</p>
          <div className="mt-2 space-y-1.5 text-sm">
            <Row label="Branch Plan" value={plan?.code} />
            <Row label="Duration" value={duration?.label} />
            <Row label="Discount" value={`${duration?.discountPercent || 0}%`} />
            {data.gstPercent > 0 && <Row label={`GST (${data.gstPercent}%)`} value={formatINR(price.gstAmount)} />}
          </div>
        </div>

        {data.onlinePaymentAvailable ? (
          <button onClick={pay} disabled={paying || !plan} className="mt-4 h-12 w-full rounded-xl bg-primary text-base font-semibold text-white shadow-md transition hover:bg-primary-dark disabled:opacity-60">
            {paying ? 'Processing…' : `Pay ${formatINR(price.totalAmount)} & Activate`}
          </button>
        ) : (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Online payment is not available right now. Please contact support and we will activate your plan.</p>
        )}
        {data.gstPercent === 0 && <p className="mt-3 text-xs text-slate-400">Indicative pricing: GST extra where applicable.</p>}
      </div>

      {data.history?.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 text-base font-bold text-secondary">Plan History</h2>
          <div className="space-y-2">
            {data.history.map((h) => (
              <div key={h._id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-800">{h.planCode} · {h.durationLabel}</p>
                  <p className="text-xs text-slate-500">{new Date(h.startsAt).toLocaleDateString('en-IN')} – {new Date(h.expiresAt).toLocaleDateString('en-IN')}</p>
                </div>
                <span className="font-bold text-slate-900">{formatINR(h.totalAmount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const Row = ({ label, value }) => (
  <div className="flex items-center justify-between">
    <span className="text-slate-500">{label}</span>
    <span className="font-bold text-slate-900">{value}</span>
  </div>
)

export default DoctorSubscription
