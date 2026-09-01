import type { Training } from '../models/checkin'
import type { DayDataset } from '../utils/dayList'
import { callCloud } from './cloud'
import { DEFAULT_PAST_DAYS_COUNT } from '../utils/dayList'
import { formatDateString, offsetDate } from '../utils/dateUtil'

function getDefaultDateRange(pastDaysCount = DEFAULT_PAST_DAYS_COUNT) {
  const endDate = formatDateString(new Date())
  const startDate = formatDateString(offsetDate(-pastDaysCount))
  return { startDate, endDate }
}

export async function fetchDayDataset(
  pastDaysCount = DEFAULT_PAST_DAYS_COUNT,
): Promise<DayDataset> {
  const { startDate, endDate } = getDefaultDateRange(pastDaysCount)
  return callCloud<DayDataset>('day', { action: 'getDataset', startDate, endDate })
}

export async function fetchDayDatasetRange(
  startDate: string,
  endDate: string,
): Promise<DayDataset> {
  return callCloud<DayDataset>('day', { action: 'getDataset', startDate, endDate })
}

export function createRelay(params: {
  date: string
  training: string
  displayName?: string
  note?: string
}) {
  return callCloud('day', { action: 'createRelay', ...params })
}

export function joinRelay(params: {
  entryId: string
  displayName: string
  note?: string
}) {
  return callCloud('day', { action: 'joinRelay', ...params })
}

export function editParticipant(params: {
  entryId: string
  participantId: string
  displayName: string
  note?: string
}) {
  return callCloud('day', { action: 'editParticipant', ...params })
}

export function manageRelay(params: {
  entryId: string
  training?: string
  deleteEntry?: boolean
}) {
  return callCloud('day', { action: 'manageRelay', ...params })
}

export function createCheck(params: {
  date: string
  displayName: string
  training: Training[]
}) {
  return callCloud('day', { action: 'createCheck', ...params })
}

export function editCheck(params: {
  checkId: string
  displayName?: string
  training?: Training[]
  deleteCheck?: boolean
}) {
  return callCloud('day', { action: 'editCheck', ...params })
}
