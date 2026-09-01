import type { AuthApplication, AuthSession } from '../models/auth'
import { callCloud, uploadAvatar } from './cloud'

/** wx.login code → session */
export async function bootstrapSession(_code: string): Promise<AuthSession> {
  return callCloud<AuthSession>('auth', { action: 'bootstrap' })
}

/** 刷新当前用户准入状态 */
export async function refreshSession(_token: string, _code: string): Promise<AuthSession> {
  return callCloud<AuthSession>('auth', { action: 'refresh' })
}

/** 提交入队申请 */
export async function submitApplication(
  _openId: string,
  application: AuthApplication,
): Promise<AuthSession> {
  let avatarUrl = application.avatarUrl
  if (avatarUrl && !avatarUrl.startsWith('cloud://')) {
    avatarUrl = await uploadAvatar(avatarUrl)
  }
  return callCloud<AuthSession>('auth', {
    action: 'apply',
    nickName: application.nickName,
    avatarUrl,
    displayName: application.displayName,
  })
}
