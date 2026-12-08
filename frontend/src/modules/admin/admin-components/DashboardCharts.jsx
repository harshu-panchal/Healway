import { useState } from 'react'

// Brand pair for the two sign-up series (checked for colour-blind separation)
const GREEN = '#1B9A2F'
const BLUE = '#2A5C9E'

const dayLabel = (key) => new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

// Round the axis top up to a number that splits evenly into 4 gridlines
const niceMax = (value) => Math.max(4, Math.ceil(value / 4) * 4)

const Tooltip = ({ left, children }) => (
  <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg" style={{ left: `${Math.min(88, Math.max(12, left))}%` }}>
    {children}
  </div>
)

// Axis labels, gridlines, date ticks and one hover column per day; `children` draws the marks
const Plot = ({ series, max, hover, setHover, label, children }) => (
  <div className="flex gap-3">
    <div className="flex h-52 flex-col justify-between text-right text-[11px] text-slate-400" aria-hidden="true">
      {[4, 3, 2, 1, 0].map((i) => <span key={i} className="h-0 leading-[0]">{(max / 4) * i}</span>)}
    </div>
    <div className="min-w-0 flex-1">
      <div className="relative h-52" role="img" aria-label={label}>
        <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => <div key={i} className="border-t border-slate-100" />)}
        </div>
        {children}
        <div className="absolute inset-0 flex" onMouseLeave={() => setHover(null)}>
          {series.map((d, i) => (
            <div key={d.date} className={`flex-1 ${hover === i ? 'bg-slate-900/[0.04]' : ''}`} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-slate-400">
        {[0, Math.floor(series.length / 2), series.length - 1].map((i) => <span key={i}>{series[i] && dayLabel(series[i].date)}</span>)}
      </div>
    </div>
  </div>
)

export const ReferralArea = ({ series }) => {
  const [hover, setHover] = useState(null)
  const max = niceMax(Math.max(...series.map((d) => d.referrals)))
  const x = (i) => ((i + 0.5) / series.length) * 100
  const y = (v) => 100 - (v / max) * 100
  const line = series.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.referrals)}`).join(' ')
  const point = hover === null ? null : series[hover]

  return (
    <Plot series={series} max={max} hover={hover} setHover={setHover} label="Referrals created per day over the last 14 days">
      <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="referralFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={GREEN} stopOpacity="0.28" />
            <stop offset="1" stopColor={GREEN} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${x(series.length - 1)},100 L${x(0)},100 Z`} fill="url(#referralFill)" />
        <path d={line} fill="none" stroke={GREEN} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {point && (
        <>
          <span className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow" style={{ left: `${x(hover)}%`, top: `${y(point.referrals)}%`, background: GREEN }} />
          <Tooltip left={x(hover)}>{dayLabel(point.date)}: <b>{point.referrals}</b> referral{point.referrals === 1 ? '' : 's'}</Tooltip>
        </>
      )}
    </Plot>
  )
}

const SIGNUPS = [
  { key: 'gps', label: 'Referring Doctors', color: GREEN },
  { key: 'providers', label: 'Consultants', color: BLUE },
]

export const SignupBars = ({ series }) => {
  const [hover, setHover] = useState(null)
  const max = niceMax(Math.max(...series.flatMap((d) => SIGNUPS.map((s) => d[s.key]))))
  const point = hover === null ? null : series[hover]

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-4 text-xs text-slate-600">
        {SIGNUPS.map((s) => <span key={s.key} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</span>)}
      </div>
      <Plot series={series} max={max} hover={hover} setHover={setHover} label="New sign-ups per day over the last 14 days">
        <div className="absolute inset-0 flex items-end" aria-hidden="true">
          {series.map((d) => (
            <div key={d.date} className="flex h-full flex-1 items-end justify-center gap-0.5 px-0.5">
              {SIGNUPS.map((s) => <div key={s.key} className="w-full max-w-[10px] rounded-t" style={{ height: `${(d[s.key] / max) * 100}%`, background: s.color }} />)}
            </div>
          ))}
        </div>
        {point && (
          <Tooltip left={((hover + 0.5) / series.length) * 100}>
            {dayLabel(point.date)}
            {SIGNUPS.map((s) => <div key={s.key}>{s.label}: <b>{point[s.key]}</b></div>)}
          </Tooltip>
        )}
      </Plot>
    </>
  )
}

// segments: [{ key, label, value, color }]
export const StatusDonut = ({ segments }) => {
  const total = segments.reduce((sum, s) => sum + s.value, 0)
  const filled = segments.filter((s) => s.value > 0)
  const gap = filled.length > 1 ? 1 : 0
  let start = 0

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative h-44 w-44">
        <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="21" cy="21" r="15.915" fill="none" stroke="#f1f5f9" strokeWidth="5" />
          {filled.map((s) => {
            const share = (s.value / total) * 100
            const offset = -start
            start += share
            return <circle key={s.key} cx="21" cy="21" r="15.915" fill="none" stroke={s.color} strokeWidth="5" strokeDasharray={`${share - gap} ${100 - share + gap}`} strokeDashoffset={offset} />
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold text-secondary">{total}</span>
          <span className="text-xs text-slate-400">referrals</span>
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <i className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            <span className="flex-1 text-slate-600">{s.label}</span>
            <span className="font-bold text-slate-800">{s.value}</span>
            <span className="w-11 text-right text-xs text-slate-400">{total ? Math.round((s.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
