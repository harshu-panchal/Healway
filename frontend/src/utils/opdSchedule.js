const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const toMinutes = (time = '') => {
  const match = time.match(/(\d+):(\d+)\s*(AM|PM)?/i)
  if (!match) return null
  const period = match[3]?.toUpperCase()
  let hours = Number(match[1])
  if (period) hours = (hours % 12) + (period === 'PM' ? 12 : 0)
  return hours * 60 + Number(match[2])
}

const formatTime = (time) => {
  const total = toMinutes(time)
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return `${hours % 12 || 12}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''} ${hours >= 12 ? 'PM' : 'AM'}`
}

// Neighbouring days with the same timings become one row, e.g. "Monday – Saturday"
export const buildSchedule = (availability) => {
  const selected = availability?.inPersonSelectedDays || []
  const days = WEEK_DAYS.map((day) => {
    const slots = selected.includes(day)
      ? (availability?.inPerson?.find((item) => item.day === day)?.slots || [])
        .filter((slot) => toMinutes(slot.startTime) !== null && toMinutes(slot.endTime) !== null)
      : []
    const ranges = (isMorning) => slots
      .filter((slot) => (toMinutes(slot.startTime) < 720) === isMorning)
      .map((slot) => `${formatTime(slot.startTime)} – ${formatTime(slot.endTime)}`)
      .join(', ')
    return { day, morning: ranges(true), evening: ranges(false) }
  })
  if (!days.some((d) => d.morning || d.evening)) return []

  return days.reduce((groups, d) => {
    const last = groups[groups.length - 1]
    if (last && last.morning === d.morning && last.evening === d.evening) last.to = d.day
    else groups.push({ from: d.day, to: d.day, morning: d.morning, evening: d.evening })
    return groups
  }, [])
}
