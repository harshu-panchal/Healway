import { IoAddOutline, IoCopyOutline, IoTimeOutline, IoTrashOutline } from 'react-icons/io5'
import OpdSchedule from './OpdSchedule'

const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MON_TO_SAT = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const to24Hour = (time = '') => {
  const str = String(time || '').trim()
  if (!str) return '10:00'
  const amPmMatch = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (amPmMatch) {
    let hours = parseInt(amPmMatch[1], 10)
    const minutes = amPmMatch[2]
    const period = amPmMatch[3].toUpperCase()
    if (period === 'PM' && hours !== 12) hours += 12
    if (period === 'AM' && hours === 12) hours = 0
    return `${String(hours).padStart(2, '0')}:${minutes}`
  }
  const match24 = str.match(/^(\d{1,2}):(\d{2})/)
  if (match24) {
    return `${String(match24[1]).padStart(2, '0')}:${match24[2]}`
  }
  return '10:00'
}

const to12Hour = (time24 = '') => {
  const [hStr, mStr] = String(time24 || '').split(':')
  const hours = parseInt(hStr, 10)
  const minutes = parseInt(mStr, 10)
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return time24
  const period = hours >= 12 ? 'PM' : 'AM'
  const hours12 = hours % 12 || 12
  return `${hours12}:${String(minutes).padStart(2, '0')} ${period}`
}

const normalizeAvailability = (value) => ({
  ...(value || {}),
  inPersonSelectedDays: Array.isArray(value?.inPersonSelectedDays) ? value.inPersonSelectedDays : [],
  inPerson: Array.isArray(value?.inPerson) ? value.inPerson : [],
})

const OpdScheduleEditor = ({ value, onChange }) => {
  const availability = normalizeAvailability(value)
  const selectedDays = availability.inPersonSelectedDays
  const dayEntries = availability.inPerson

  const updateAvailability = (nextSelectedDays, nextDayEntries) => {
    onChange({
      ...availability,
      inPersonSelectedDays: nextSelectedDays,
      inPerson: nextDayEntries,
    })
  }

  const toggleDay = (day) => {
    const isSelected = selectedDays.includes(day)
    if (isSelected) {
      updateAvailability(
        selectedDays.filter((d) => d !== day),
        dayEntries.filter((item) => item.day !== day)
      )
      return
    }

    const existing = dayEntries.find((item) => item.day === day)
    const nextEntries = existing
      ? dayEntries
      : [...dayEntries, { day, slots: [{ startTime: '10:00 AM', endTime: '1:00 PM', isFree: false }] }]

    updateAvailability(
      WEEK_DAYS.filter((d) => d === day || selectedDays.includes(d)),
      nextEntries
    )
  }

  const addSlot = (day) => {
    const nextSelected = selectedDays.includes(day)
      ? selectedDays
      : WEEK_DAYS.filter((d) => d === day || selectedDays.includes(d))

    const existing = dayEntries.find((item) => item.day === day)
    const defaultSlot = { startTime: '5:00 PM', endTime: '8:00 PM', isFree: false }
    const nextEntries = existing
      ? dayEntries.map((item) =>
          item.day === day
            ? { ...item, slots: [...(item.slots || []), defaultSlot] }
            : item
        )
      : [...dayEntries, { day, slots: [{ startTime: '10:00 AM', endTime: '1:00 PM', isFree: false }] }]

    updateAvailability(nextSelected, nextEntries)
  }

  const updateSlot = (day, slotIndex, field, time24) => {
    const formatted = to12Hour(time24)
    const nextEntries = dayEntries.map((item) => {
      if (item.day !== day) return item
      const nextSlots = (item.slots || []).map((slot, idx) =>
        idx === slotIndex ? { ...slot, [field]: formatted } : slot
      )
      return { ...item, slots: nextSlots }
    })
    updateAvailability(selectedDays, nextEntries)
  }

  const deleteSlot = (day, slotIndex) => {
    const target = dayEntries.find((item) => item.day === day)
    const remainingSlots = (target?.slots || []).filter((_, idx) => idx !== slotIndex)

    if (remainingSlots.length === 0) {
      updateAvailability(
        selectedDays.filter((d) => d !== day),
        dayEntries.filter((item) => item.day !== day)
      )
      return
    }

    const nextEntries = dayEntries.map((item) =>
      item.day === day ? { ...item, slots: remainingSlots } : item
    )
    updateAvailability(selectedDays, nextEntries)
  }

  const applyToMonSat = (sourceDay) => {
    const source = dayEntries.find((item) => item.day === sourceDay)
    if (!source || !source.slots?.length) return
    const copiedSlots = source.slots.map((s) => ({ ...s }))
    const nextSelected = WEEK_DAYS.filter((d) => MON_TO_SAT.includes(d) || selectedDays.includes(d))
    const otherDays = dayEntries.filter((item) => !MON_TO_SAT.includes(item.day))
    const monSatEntries = MON_TO_SAT.map((d) => ({ day: d, slots: copiedSlots.map((s) => ({ ...s })) }))
    updateAvailability(nextSelected, [...otherDays, ...monSatEntries])
  }

  const clearAll = () => {
    updateAvailability([], [])
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IoTimeOutline className="h-5 w-5 text-primary" />
          <h3 className="text-sm font-bold text-slate-800">OPD Timings</h3>
        </div>
        {selectedDays.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-100"
          >
            <IoTrashOutline className="h-3.5 w-3.5" />
            Clear All
          </button>
        )}
      </div>

      {/* Live preview table */}
      <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
        <OpdSchedule availability={availability} />
      </div>

      {/* Day selector pills */}
      <div>
        <p className="mb-2 text-xs font-semibold text-slate-600">Select OPD Days (click to add/remove)</p>
        <div className="flex flex-wrap gap-2">
          {WEEK_DAYS.map((day) => {
            const active = selectedDays.includes(day)
            return (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(day)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-primary bg-primary text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'
                }`}
              >
                {day.slice(0, 3)}
              </button>
            )
          })}
        </div>
      </div>

      {/* Per-day slots editor */}
      {selectedDays.length > 0 && (
        <div className="space-y-3">
          {WEEK_DAYS.filter((day) => selectedDays.includes(day)).map((day) => {
            const entry = dayEntries.find((item) => item.day === day)
            const slots = entry?.slots || []
            return (
              <div key={day} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-secondary">{day}</span>
                  <div className="flex items-center gap-2">
                    {slots.length > 0 && (
                      <button
                        type="button"
                        onClick={() => applyToMonSat(day)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:border-primary hover:text-primary"
                        title="Copy these timings to Monday – Saturday"
                      >
                        <IoCopyOutline className="h-3.5 w-3.5" />
                        Apply Mon–Sat
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => addSlot(day)}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary-dark hover:bg-primary/20"
                    >
                      <IoAddOutline className="h-3.5 w-3.5" />
                      Add Slot
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {slots.map((slot, idx) => (
                    <div key={`${day}-slot-${idx}`} className="flex flex-wrap items-center gap-2">
                      <input
                        type="time"
                        value={to24Hour(slot.startTime)}
                        onChange={(e) => updateSlot(day, idx, 'startTime', e.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-primary focus:bg-white focus:outline-none"
                      />
                      <span className="text-xs font-semibold text-slate-400">to</span>
                      <input
                        type="time"
                        value={to24Hour(slot.endTime)}
                        onChange={(e) => updateSlot(day, idx, 'endTime', e.target.value)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-primary focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => deleteSlot(day, idx)}
                        aria-label={`Delete ${day} slot ${idx + 1}`}
                        className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 transition hover:bg-red-100"
                      >
                        <IoTrashOutline className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default OpdScheduleEditor
