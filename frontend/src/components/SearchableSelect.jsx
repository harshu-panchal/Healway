import { useEffect, useMemo, useRef, useState } from 'react'
import { IoCheckmarkOutline, IoChevronDownOutline, IoCloseOutline, IoSearchOutline } from 'react-icons/io5'

const SearchableSelect = ({
  options = [],
  value = '',
  onChange,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search...',
  disabled = false,
  className = '',
  ariaLabel,
  emptyText = 'No matches found',
}) => {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef(null)
  const searchInputRef = useRef(null)

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : { value: opt.value, label: opt.label }
      ),
    [options]
  )

  const selectedOption = normalizedOptions.find((o) => o.value === value)
  const displayLabel = selectedOption ? selectedOption.label : value || ''

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return normalizedOptions
    return normalizedOptions.filter((o) => o.label.toLowerCase().includes(q))
  }, [normalizedOptions, query])

  useEffect(() => {
    if (!open) return undefined
    const timer = setTimeout(() => searchInputRef.current?.focus(), 0)
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEsc)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEsc)
    }
  }, [open])

  const handleToggle = () => {
    if (disabled) return
    setOpen((prev) => {
      if (!prev) setQuery('')
      return !prev
    })
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 text-left transition ${
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
        } ${className || 'rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 hover:border-slate-300 focus:outline-none focus:ring-2'}`}
      >
        <span className={`truncate ${displayLabel ? 'text-slate-900' : 'text-slate-400'}`}>
          {displayLabel || placeholder}
        </span>
        <IoChevronDownOutline
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
            <IoSearchOutline className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 outline-none sm:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <IoCloseOutline className="h-4 w-4" />
              </button>
            )}
          </div>

          <ul role="listbox" className="max-h-56 overflow-y-auto py-1">
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-2.5 text-center text-xs text-slate-500">{emptyText}</li>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onChange?.(opt.value)
                        setOpen(false)
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition sm:text-sm ${
                        isSelected
                          ? 'bg-primary/10 font-semibold text-primary-dark'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <IoCheckmarkOutline className="h-4 w-4 shrink-0 text-primary" />}
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

export default SearchableSelect
