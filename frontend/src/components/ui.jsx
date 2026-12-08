// Small shared UI primitives so every page looks consistent.
export const PageHeader = ({ title, subtitle, action, back }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      {back}
      <h1 className="text-2xl font-bold tracking-tight text-secondary sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {action}
  </div>
)

export const Card = ({ className = '', children, ...rest }) => (
  <div className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`} {...rest}>{children}</div>
)

export const EmptyState = ({ icon: Icon, title, text, action }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
    {Icon && <Icon className="mx-auto mb-3 h-10 w-10 text-slate-300" />}
    <p className="font-semibold text-slate-700">{title}</p>
    {text && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
)

export const PrimaryButton = ({ className = '', ...props }) => (
  <button
    className={`inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    {...props}
  />
)

export const SecondaryButton = ({ className = '', ...props }) => (
  <button
    className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-primary hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-60 ${className}`}
    {...props}
  />
)

export const fieldClass =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-slate-50 disabled:text-slate-500'

export const Field = ({ label, required, hint, children }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-semibold text-slate-700">
      {label} {required && <span className="text-red-500">*</span>}
    </span>
    {children}
    {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
  </label>
)
