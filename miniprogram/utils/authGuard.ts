import type { AuthSession } from '../models/auth'
import { bootstrapSession } from '../services/auth'

const AUTH_PAGE = '/pages/auth/auth'

function applySessionToApp(app: IAppOption, session: AuthSession) {
  app.globalData.openId = session.openId
  app.globalData.sessionToken = session.token
  app.globalData.memberStatus = session.memberStatus
  app.globalData.profile = session.profile
  app.globalData.authReady = true
  wx.setStorageSync('session_token', session.token)
}

export function getAuthApp(): IAppOption | undefined {
  try {
    return getApp<IAppOption>()
  } catch {
    return undefined
  }
}

/** 登录并写入 globalData；已就绪且非 force 时直接返回缓存 */
export function ensureAuthSession(
  force = false,
  appInstance?: IAppOption,
): Promise<AuthSession> {
  const app = appInstance != null ? appInstance : getAuthApp()
  if (!app) {
    return Promise.reject(new Error('App instance not ready'))
  }

  if (
    !force &&
    app.globalData.authReady &&
    app.globalData.openId &&
    app.globalData.sessionToken
  ) {
    return Promise.resolve({
      openId: app.globalData.openId,
      token: app.globalData.sessionToken,
      memberStatus: app.globalData.memberStatus,
      profile: app.globalData.profile,
    })
  }

  return new Promise((resolve, reject) => {
    wx.login({
      success: ({ code }) => {
        bootstrapSession(code)
          .then((session) => {
            applySessionToApp(app, session)
            resolve(session)
          })
          .catch(reject)
      },
      fail: reject,
    })
  })
}

/** tab 页守卫：未通过审核则 redirect 到准入页 */
export async function ensureApproved(): Promise<boolean> {
  try {
    const session = await ensureAuthSession()
    if (session.memberStatus !== 'approved') {
      wx.redirectTo({ url: AUTH_PAGE })
      return false
    }
    return true
  } catch {
    wx.redirectTo({ url: AUTH_PAGE })
    return false
  }
}
