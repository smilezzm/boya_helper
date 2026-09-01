/** 队员身份（后续从数据库读取） */
export type MemberRole = 'formal' | 'reserve'

/**
 * 队员对外展示信息（注册/准入时收集）。
 * - nickName + avatarUrl：微信昵称与头像    （nickname似乎没什么用）
 * - displayName：实名，用于打卡统计与管理核对（与 nickName 分工不同）
 */
export interface MemberPublicInfo {
  nickName: string
  avatarUrl: string
  displayName: string
}

/**
 * 完整队员档案（后续从数据库 / session 一次返回）。
 * - openId：微信账号唯一 id，仅用于权限与后台关联，不在 UI 中编辑
 */
export interface MemberProfile extends MemberPublicInfo {
  openId: string
  role: MemberRole
  /** 入群日期 YYYY-MM-DD，打卡统计最早可选日 */
  joinDate: string
  /** 管理员（由云数据库 members.isAdmin 决定，对应 openid） */
  isAdmin?: boolean
}

/** @deprecated 使用 MemberProfile */
export type UserMemberProfile = MemberProfile

export const MEMBER_ROLE_LABEL: Record<MemberRole, string> = {
  formal: '正式队员',
  reserve: '预备队员',
}
