import type { MemberProfile } from '../models/user'
import { formatDateString, offsetDate } from '../utils/dateUtil'

const MOCK_OPEN_ID = 'mock-user-1'

/**
 * Temporary mock member profile (server-side fields not in session).
 * Replace with an API call when the backend is ready.
 */
export function getMockUserMemberProfile(openId?: string): MemberProfile {
  return {
    openId: openId || MOCK_OPEN_ID,
    nickName: '张三',
    avatarUrl: '',
    displayName: '张三',
    role: 'formal',
    joinDate: formatDateString(offsetDate(-30)),
  }
}
