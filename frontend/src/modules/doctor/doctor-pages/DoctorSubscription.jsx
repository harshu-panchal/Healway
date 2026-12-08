import { useEffect, useState } from 'react'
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
  const [durationKey, setDurationKey] = useState('monthly')
  const [payingId, setPayingId] = useState('')

  const load = async () => {
    try {
      const res = await getSubscriptionOverview()
      setData(res)
    } catch (error) {
      toast.error(error.message || 'Failed to load plans')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const duration = data?.durations?.find((d) => d.key === durationKey)

  const pay = async (plan) => {
    if (!duration || payingId) return
    if (!window.Razorpay) return toast.error('Payment service failed to load. Please refresh and try again.')
    setPayingId(plan._id)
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
            setPayingId('')
          }
        },
        modal: { ondismiss: () => setPayingId('') },
      })
      rzp.open()
    } catch (error) {
      toast.error(error.message || 'Could not start payment')
      setPayingId('')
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
    <div className="mx-auto max-w-6xl pb-8">
      <h1 className="mb-1 text-lg font-bold text-secondary">Subscription Plan</h1>
      <p className="mb-4 text-sm text-slate-500">An active plan is required to receive referrals from referring doctors.</p>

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
              <p className="text-amber-700">Your profile is visible, but referring doctors cannot refer patients to you until you subscribe.</p>
            </>
          )}
        </div>
      </div>

      <div className="mb-5 flex flex-col items-center gap-2">
        <p className="text-lg font-bold text-secondary">Choose duration</p>
        <div className="grid w-full grid-cols-4 gap-1 rounded-2xl sm:w-auto border border-slate-200 bg-white p-1 shadow-sm">
          {data.durations.map((d) => (
            <button key={d.key} type="button" aria-pressed={durationKey === d.key} onClick={() => setDurationKey(d.key)} className={`flex flex-col items-center justify-center whitespace-nowrap rounded-xl px-1 py-2 text-sm sm:px-6 font-semibold transition ${durationKey === d.key ? 'bg-secondary text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}>
              {d.label}
              {d.discountPercent ? <span className={`text-sm font-normal ${durationKey === d.key ? 'text-emerald-300' : 'text-primary'}`}>{d.discountPercent}% off</span> : null}
            </button>
          ))}
        </div>
      </div>

      {!data.onlinePaymentAvailable && (
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Online payment is not available right now. Please contact support and we will activate your plan.</p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
        {data.plans.map((p) => {
          const price = computePrice(p, duration, data.gstPercent)
          const isCurrent = current.active && current.planCode === p.code
          const months = duration?.months || 1
          const fullAmount = p.monthlyPrice * months
          return (
            <div key={p._id} className={`flex min-w-0 flex-col rounded-2xl border bg-white p-3 sm:p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg ${isCurrent ? 'border-primary ring-2 ring-primary/30' : 'border-slate-200'}`}>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="rounded-lg bg-secondary/10 px-2.5 py-1 text-sm font-bold text-secondary">{p.code}</span>
                {isCurrent && <span className="rounded-full bg-primary px-2 py-1 text-sm font-semibold text-white">Current</span>}
              </div>
              <p className="mt-3 text-lg font-bold text-slate-900">{p.name}</p>
              <p className="mt-2 text-xl font-extrabold sm:text-2xl text-primary-dark">
                {formatINR(p.monthlyPrice)}<span className="text-sm font-normal text-slate-500">/month</span>
              </p>
              <div className="my-4 border-t border-slate-100 pt-3 text-sm">
                <p className="text-slate-500">Total for {duration?.label}</p>
                <p className="font-bold text-slate-900">
                  {formatINR(price.totalAmount)}
                  {duration?.discountPercent ? <span className="ml-2 text-sm font-normal text-slate-400 line-through">{formatINR(fullAmount)}</span> : null}
                </p>
                {data.gstPercent > 0 && <p className="text-sm text-slate-400">Includes {data.gstPercent}% GST</p>}
              </div>
              <button type="button" onClick={() => pay(p)} disabled={!data.onlinePaymentAvailable || Boolean(payingId)} className={`mt-auto h-11 w-full rounded-xl text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${isCurrent ? 'bg-primary text-white hover:bg-primary-dark' : 'border border-primary text-primary hover:bg-primary hover:text-white'}`}>
                {payingId === p._id ? 'Processing…' : isCurrent ? 'Extend Plan' : 'Buy Plan'}
              </button>
            </div>
          )
        })}
      </div>
      {data.gstPercent === 0 && <p className="mt-3 text-center text-sm text-slate-400">Indicative pricing: GST extra where applicable.</p>}

      {data.history?.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 text-lg font-bold text-secondary">Plan History</h2>
          <div className="space-y-2">
            {data.history.map((h) => (
              <div key={h._id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-800">{h.planCode} · {h.durationLabel}</p>
                  <p className="text-sm text-slate-500">{new Date(h.startsAt).toLocaleDateString('en-IN')} – {new Date(h.expiresAt).toLocaleDateString('en-IN')}</p>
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

export default DoctorSubscription
