// app.ts
import { ensureAuthSession as bootstrapAuthSession } from './utils/authGuard'
const CLOUD_ENV_ID = 'cloudbase-d6gglqd4w94710f90'

App<IAppOption>({
  globalData: {
    openId: '',
    sessionToken: '',
    memberStatus: 'none',
    profile: undefined,
    authReady: false,
  },

  ensureAuthSession(force = false) {
    return bootstrapAuthSession(force, this)
  },

  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用支持云开发的基础库')
      return
    }
    wx.cloud.init({
      env: CLOUD_ENV_ID,
      traceUser: true,
    })
    // onLaunch 内 getApp() 尚未就绪，须传入 this
    bootstrapAuthSession(false, this).catch((err) => {
      console.error('bootstrap auth failed', err)
    })
  },
})
