// Same formula as the backend: monthly x months, less duration discount, plus GST
export const computePrice = (plan, duration, gstPercent = 0) => {
  if (!plan || !duration) return { gross: 0, discountAmount: 0, amount: 0, gstAmount: 0, totalAmount: 0 }
  const gross = plan.monthlyPrice * duration.months
  const discount = (gross * (duration.discountPercent || 0)) / 100
  const amount = Math.round(gross - discount)
  const gstAmount = Math.round((amount * (gstPercent || 0)) / 100)
  return { gross, discountAmount: Math.round(discount), amount, gstAmount, totalAmount: amount + gstAmount }
}

export const formatINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`
