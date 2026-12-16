export const GRID_DAYS = 42 // 6 weeks shown in the month grid

export const pad = (n: number) => String(n).padStart(2, '0')

/** Local date as YYYY-MM-DD (used as a key for each day). */
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function addDays(d: Date, n: number) {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

/** First cell of the month grid: the Monday on or before the 1st. */
export function gridStart(year: number, month: number) {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7 // Monday = 0
  return new Date(year, month, 1 - offset)
}

export function monthLabel(year: number, month: number) {
  return new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

export function dayLabel(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
}

/** Parse 24-hour "H:MM" or "HH:MM". Returns null if invalid. */
export function parseTime(text: string): { hours: number; minutes: number } | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text.trim())
  if (!match) return null
  return { hours: Number(match[1]), minutes: Number(match[2]) }
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}
