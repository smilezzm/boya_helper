/// <reference path="./types/index.d.ts" />

type MemberStatus = 'none' | 'pending' | 'approved' | 'rejected'

interface AuthProfile {
  nickName: string
  avatarUrl: string
  displayName: string
}

interface AuthSession {
  openId: string
  token: string
  memberStatus: MemberStatus
  profile?: AuthProfile
}

interface IAppOption {
  globalData: {
    openId: string
    sessionToken: string
    memberStatus: MemberStatus
    profile?: AuthProfile
    authReady: boolean
  }
  ensureAuthSession(force?: boolean): Promise<AuthSession>
}
