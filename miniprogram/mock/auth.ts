import type { AuthApplication, AuthSession, MemberStatus } from '../models/auth'

const APPLICATIONS_KEY = 'mock_member_applications'
const MOCK_OPEN_ID_KEY = 'mock_open_id'

/** 已通过审核的 openId（接后端后由数据库判定） */
const APPROVED_OPEN_IDS = ['mock-user-1']

interface StoredApplication extends AuthApplication {
  status: Exclude<MemberStatus, 'none' | 'approved'>
  submittedAt: number
}

type ApplicationMap = Record<string, StoredApplication>

function readApplications(): ApplicationMap {
  const raw = wx.getStorageSync(APPLICATIONS_KEY)
  return raw && typeof raw === 'object' ? (raw as ApplicationMap) : {}
}

function writeApplications(map: ApplicationMap) {
  wx.setStorageSync(APPLICATIONS_KEY, map)
}

function resolveMockOpenId(_code: string): string {
  const stored = wx.getStorageSync(MOCK_OPEN_ID_KEY)
  if (typeof stored === 'string' && stored) return stored

  const openId = 'mock-user-new'
  wx.setStorageSync(MOCK_OPEN_ID_KEY, openId)
  return openId
}

function buildSession(
  openId: string,
  memberStatus: MemberStatus,
  profile?: AuthApplication,
): AuthSession {
  return {
    openId,
    token: `mock-token-${openId}`,
    memberStatus,
    profile,
  }
}

/**
 * Temporary mock: code2Session + member lookup.
 * Replace with a real API when the backend is ready.
 */
export async function mockBootstrapSession(code: string): Promise<AuthSession> {
  const openId = resolveMockOpenId(code)

  if (APPROVED_OPEN_IDS.includes(openId)) {
    return buildSession(openId, 'approved', {
      nickName: '张三',
      avatarUrl: '',
      displayName: '张三',
    })
  }

  const application = readApplications()[openId]
  if (application?.status === 'pending') {
    return buildSession(openId, 'pending', application)
  }
  if (application?.status === 'rejected') {
    return buildSession(openId, 'rejected', application)
  }

  return buildSession(openId, 'none')
}

/** 提交入队申请（mock：写入本地 storage，状态变为 pending） */
export async function mockSubmitApplication(
  openId: string,
  application: AuthApplication,
): Promise<AuthSession> {
  const map = readApplications()
  map[openId] = {
    ...application,
    status: 'pending',
    submittedAt: Date.now(),
  }
  writeApplications(map)
  return buildSession(openId, 'pending', application)
}
