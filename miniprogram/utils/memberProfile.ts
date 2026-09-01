import type { MemberProfile } from '../models/user'
import { fetchMemberProfile } from '../services/member'

let cachedProfile: MemberProfile | null = null

/**
 * 合并 globalData.profile（准入时收集）与云数据库队员档案。
 * 用户页、首页预填名字等统一从此读取；onShow 中应先 await refreshMemberProfile()。
 */
export function getCurrentMemberProfile(): MemberProfile {
  const app = getApp<IAppOption>()
  const session = app.globalData.profile

  if (cachedProfile) {
    if (!session) return cachedProfile
    return {
      ...cachedProfile,
      nickName: session.nickName || cachedProfile.nickName,
      avatarUrl: session.avatarUrl || cachedProfile.avatarUrl,
      displayName: session.displayName || cachedProfile.displayName,
    }
  }

  return {
    openId: app.globalData.openId,
    nickName: (session && session.nickName) || '',
    avatarUrl: (session && session.avatarUrl) || '',
    displayName: (session && session.displayName) || '',
    role: 'reserve',
    joinDate: new Date().toISOString().slice(0, 10),
    isAdmin: false,
  }
}

export async function refreshMemberProfile(): Promise<MemberProfile> {
  const app = getApp<IAppOption>()
  if (app.globalData.memberStatus !== 'approved') {
    cachedProfile = null
    return getCurrentMemberProfile()
  }
  cachedProfile = await fetchMemberProfile()
  return getCurrentMemberProfile()
}
