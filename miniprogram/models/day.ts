import type {RelayEntry} from './relay'
import type {CheckIn} from './checkin'

export interface DayData {
  date: string
  displayDate: string
  expanded: boolean
  relayEntries: RelayEntry[]
  checkIns: CheckIn[]
}