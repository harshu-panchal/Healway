const CARD_TONES = {
  orange: 'from-orange-400 to-orange-500 shadow-orange-500/40',
  green: 'from-green-500 to-green-600 shadow-green-600/40',
  red: 'from-red-500 to-red-600 shadow-red-600/40',
  cyan: 'from-cyan-400 to-cyan-600 shadow-cyan-600/40',
  purple: 'from-purple-500 to-purple-600 shadow-purple-600/40',
  navy: 'from-secondary-light to-secondary shadow-secondary/40',
}

// Icon tile lifted above the card, figures on the right, a footnote below the divider
const StatCard = ({ label, value, hint, icon, hintIcon, tone, onClick, selected }) => {
  const Glyph = icon
  const HintGlyph = hintIcon
  return (
    <button type="button" onClick={onClick} aria-pressed={selected} className={`flex flex-col rounded-lg bg-white px-4 pb-3 text-left shadow-md transition hover:shadow-xl ${selected ? 'ring-2 ring-primary' : ''} ${onClick ? 'cursor-pointer' : 'cursor-default'}`}>
      <span className="flex w-full items-start justify-between gap-3">
        <span className={`-mt-5 flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-gradient-to-br text-white shadow-lg ${CARD_TONES[tone]}`}>
          <Glyph className="h-9 w-9" aria-hidden="true" />
        </span>
        <span className="min-w-0 pt-3 text-right">
          <span className="block text-sm text-slate-400">{label}</span>
          <span className="block text-3xl font-light text-slate-700">{value ?? 0}</span>
        </span>
      </span>
      <span className="mt-4 flex w-full items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-400">
        <HintGlyph className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{hint}</span>
      </span>
    </button>
  )
}

export default StatCard
