// pages/auth/auth.ts
import type { MemberStatus, AuthProfile } from '../../models/auth'
import { MEMBER_STATUS_LABEL } from '../../models/auth'
import { submitApplication } from '../../services/auth'
import { ensureAuthSession } from '../../utils/authGuard'

Page({
  data: {
    loading: true,
    submitting: false,
    error: '',
    submitError: '',
    memberStatus: 'none' as MemberStatus,
    statusLabel: MEMBER_STATUS_LABEL.none,
    avatarUrl: '',
    nickName: '',
    displayName: '',
  },

  onLoad() {
    this.bootstrap()
  },

  async bootstrap() {
    this.setData({ loading: true, error: '' })
    try {
      const session = await ensureAuthSession(true)
      if (session.memberStatus === 'approved') {
        wx.switchTab({ url: '/pages/home/home' })
        return
      }
      this.applySession(session.memberStatus, session.profile)
    } catch {
      this.setData({
        loading: false,
        error: '登录失败，请检查网络后重试',
      })
    }
  },

  applySession(
    memberStatus: MemberStatus,
    profile?: AuthProfile,
  ) {
    const statusKey = memberStatus === 'approved' ? 'none' : memberStatus
    const isApplyForm = memberStatus === 'none'
    this.setData({
      loading: false,
      memberStatus,
      statusLabel:
        memberStatus === 'approved'
          ? ''
          : MEMBER_STATUS_LABEL[statusKey as keyof typeof MEMBER_STATUS_LABEL],
      avatarUrl: isApplyForm ? '' : (profile && profile.avatarUrl) || '',
      nickName: isApplyForm ? '' : (profile && profile.nickName) || '',
      displayName: isApplyForm ? '' : (profile && profile.displayName) || '',
    })
  },

  onChooseAvatar(e: WechatMiniprogram.CustomEvent<{ avatarUrl: string }>) {
    this.setData({ avatarUrl: e.detail.avatarUrl })
  },

  onNicknameChange(e: WechatMiniprogram.Input) {
    this.setData({ nickName: e.detail.value })
  },

  onDisplayNameInput(e: WechatMiniprogram.Input) {
    this.setData({ displayName: e.detail.value })
  },

  async onFormSubmit(e: WechatMiniprogram.FormSubmit) {
    const { avatarUrl, submitting } = this.data
    if (submitting) return

    const formValues = e.detail.value as Record<string, string | undefined>
    const trimmedNick = (formValues.nickName != null ? formValues.nickName : this.data.nickName).trim()
    const trimmedName = (formValues.displayName != null ? formValues.displayName : this.data.displayName).trim()

    if (!avatarUrl) {
      wx.showToast({ title: '请先授权头像', icon: 'none' })
      return
    }
    if (!trimmedNick) {
      wx.showToast({ title: '请填写微信昵称', icon: 'none' })
      return
    }
    if (!trimmedName) {
      wx.showToast({ title: '请填写实名', icon: 'none' })
      return
    }

    const app = getApp<IAppOption>()
    this.setData({ submitting: true, error: '', submitError: '' })

    try {
      const session = await submitApplication(app.globalData.openId, {
        avatarUrl,
        nickName: trimmedNick,
        displayName: trimmedName,
      })
      if (session.memberStatus !== 'pending') {
        throw new Error('提交后状态异常，请重新部署 auth 云函数后重试')
      }
      app.globalData.memberStatus = session.memberStatus
      app.globalData.profile = session.profile
      app.globalData.sessionToken = session.token
      wx.setStorageSync('session_token', session.token)

      this.applySession(session.memberStatus, session.profile)
      wx.showToast({ title: '已提交审核', icon: 'success' })
    } catch (err) {
      const message =
        err instanceof Error ? err.message : '提交失败，请重试'
      console.error('submitApplication failed', err)
      this.setData({ submitError: message })
      wx.showToast({ title: message.slice(0, 20), icon: 'none', duration: 3000 })
    } finally {
      this.setData({ submitting: false })
    }
  },

  async onRefreshStatus() {
    await this.bootstrap()
    if (this.data.memberStatus === 'pending') {
      wx.showToast({ title: '仍在审核中', icon: 'none' })
    }
  },

  onReapply() {
    this.setData({
      memberStatus: 'none',
      statusLabel: MEMBER_STATUS_LABEL.none,
      avatarUrl: '',
      nickName: '',
      displayName: '',
      submitError: '',
    })
  },
})
