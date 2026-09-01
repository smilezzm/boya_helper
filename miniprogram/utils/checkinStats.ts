import type { CheckIn } from '../models/checkin'
import type { DayDataset } from './dayList'
import { formatTrainingList } from './checkinFormat'
import { compareDate, enumerateDates } from './dateUtil'

export interface CheckInDayRow {
  date: string
  content: string
}

export interface CheckInStats {
  /** 范围内有打卡的不重复天数（同一 displayName 每天最多计 1 次） */
  count: number
  rows: CheckInDayRow[]
}

function mergeDayCheckIns(checkIns: CheckIn[]): string {
  const training = checkIns.flatMap((c) => c.training)
  return formatTrainingList(training)
}

/**
 * 按 displayName 统计日期范围内的打卡。
 * 不论 openId，只要 displayName 匹配即计入；同一天多次打卡仍计 1 天。
 */
export function collectCheckInsForDisplayName(
  dataset: DayDataset,
  displayName: string,
  startDate: string,
  endDate: string,
): CheckInStats {
  if (compareDate(startDate, endDate) > 0) {
    return { count: 0, rows: [] }
  }

  const rows: CheckInDayRow[] = []

  for (const date of enumerateDates(startDate, endDate).reverse()) {
    const record = dataset[date]
    if (!record) continue

    const matching = record.checkIns.filter((c) => c.displayName === displayName)
    if (matching.length === 0) continue

    rows.push({
      date,
      content: mergeDayCheckIns(matching),
    })
  }

  return { count: rows.length, rows }
}
