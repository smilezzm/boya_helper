import type { MemberPublicInfo } from './user'

/** 成员准入状态 */
export type MemberStatus = 'none' | 'pending' | 'approved' | 'rejected'

/** 准入申请 / 会话中的展示信息（与 MemberPublicInfo 同构，不含 openId） */
export type AuthApplication = MemberPublicInfo

export type AuthProfile = MemberPublicInfo

export interface AuthSession {
  openId: string
  token: string
  memberStatus: MemberStatus
  profile?: AuthProfile
}

export const MEMBER_STATUS_LABEL: Record<Exclude<MemberStatus, 'approved'>, string> = {
  none: '尚未申请',
  pending: '审核中',
  rejected: '未通过审核',
}
