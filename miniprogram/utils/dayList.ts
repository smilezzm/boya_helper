import type { DayData } from '../models/day'
import type { CheckIn } from '../models/checkin'
import type { RelayEntry } from '../models/relay'
import { formatDateString, offsetDate } from './dateUtil'

/** Raw per-day records from API or mock — keyed by YYYY-MM-DD. */
export interface DayRecord {
  relayEntries: RelayEntry[]
  checkIns: CheckIn[]
}

export type DayDataset = Record<string, DayRecord>

const EMPTY_DAY_RECORD: DayRecord = {
  relayEntries: [],
  checkIns: [],
}

/** How many days before today to show (inclusive of today → pastDaysCount + 1 days total). */
export const DEFAULT_PAST_DAYS_COUNT = 6

/**
 * Build the home page dateList: every day in [today .. today-pastDaysCount]
 * is shown, even when there is no relay or check-in data (empty lists).
 * Dataset entries outside the range are ignored; missing keys use empty lists.
 */
export function buildDateListFromDataset(
  dataset: DayDataset,
  today: string,
  pastDaysCount: number = DEFAULT_PAST_DAYS_COUNT,
): DayData[] {
  const dates: string[] = []
  for (let offset = 0; offset <= pastDaysCount; offset++) {
    dates.push(formatDateString(offsetDate(-offset)))
  }

  return dates.map((date): DayData => {
    const record = dataset[date] != null ? dataset[date] : EMPTY_DAY_RECORD
    return {
      date,
      displayDate: date === today ? `今天 ${date}` : date,
      expanded: date === today,
      relayEntries: record.relayEntries,
      checkIns: record.checkIns,
    }
  })
}
