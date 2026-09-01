import type { DayDataset } from '../utils/dayList'
import { formatDateString, offsetDate } from '../utils/dateUtil'

const MOCK_OPEN_ID = 'mock-user-1'

/**
 * Temporary mock dataset keyed by date.
 * Replace `getMockDayDataset()` with an API call when the backend is ready.
 *
 * Dates omitted here still appear on the home page as empty days
 * (see buildDateListFromDataset — rolling window, today downward).
 */
export function getMockDayDataset(): DayDataset {
  const today = formatDateString(new Date())
  const yesterday = formatDateString(offsetDate(-1))
  const threeDaysAgo = formatDateString(offsetDate(-3))

  return {
    // Today: both relay and check-in
    [today]: {
      relayEntries: [
        {
          entryId: 'relay-1',
          training: '五四操场 1k*3@330',
          creatorOpenId: MOCK_OPEN_ID,
          participants: [
            {
              participantId: 'part-1',
              openId: MOCK_OPEN_ID,
              displayName: '张三',
            },
            {
              participantId: 'part-2',
              openId: 'mock-user-2',
              displayName: '李四',
            },
          ],
        },
        {
          entryId: 'relay-2',
          training: '绕校园 10k@400',
          creatorOpenId: 'mock-user-2',
          participants: [],
        },
      ],
      checkIns: [
        {
          checkId: 'check-1',
          displayName: '张三',
          openId: MOCK_OPEN_ID,
          training: [
            { activityId: '强度跑', intensity: '1k*5@330' },
          ],
        },
        {
          checkId: 'check-2',
          displayName: '李四',
          openId: 'mock-user-2',
          training: [
            { activityId: '力量训练', intensity: '40min' },
          ],
        },
      ],
    },

    // Yesterday: relay + 张三打卡
    [yesterday]: {
      relayEntries: [
        {
          entryId: 'relay-old-1',
          training: '未名湖 5k',
          creatorOpenId: 'mock-user-2',
          participants: [
            {
              participantId: 'part-old-1',
              openId: 'mock-user-2',
              displayName: '李四',
              note: '慢摇',
            },
          ],
        },
      ],
      checkIns: [
        {
          checkId: 'check-old-y1',
          displayName: '张三',
          openId: MOCK_OPEN_ID,
          training: [
            { activityId: '素质', intensity: '40min' },
          ],
        },
      ],
    },

    // Three days ago: check-in only (no relay — still shown)
    [threeDaysAgo]: {
      relayEntries: [],
      checkIns: [
        {
          checkId: 'check-old-1',
          displayName: '王五',
          openId: 'mock-user-3',
          training: [
            { activityId: '慢跑', intensity: '30min' },
          ],
        },
        {
          checkId: 'check-old-2',
          displayName: '张三',
          openId: MOCK_OPEN_ID,
          training: [
            { activityId: '强度跑', intensity: '1k*3@330' },
          ],
        },
      ],
    },

    // Two days ago: omitted here → home still shows it with empty relay/check
  }
}
