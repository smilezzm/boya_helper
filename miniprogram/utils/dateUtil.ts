/** Format a Date as YYYY-MM-DD (local time). */
export function formatDateString(d: Date): string {
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Return a new Date offset by `days` from `base` (default: today). */
export function offsetDate(days: number, base: Date = new Date()): Date {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  return d
}

/** Compare YYYY-MM-DD strings. Returns negative if a < b, 0 if equal, positive if a > b. */
export function compareDate(a: string, b: string): number {
  return a.localeCompare(b)
}

/** Inclusive list of dates from `start` to `end` (both YYYY-MM-DD), ascending. */
export function enumerateDates(start: string, end: string): string[] {
  if (compareDate(start, end) > 0) return []

  const dates: string[] = []
  const cursor = parseLocalDate(start)
  const endDate = parseLocalDate(end)

  while (cursor <= endDate) {
    dates.push(formatDateString(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }

  return dates
}

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}
