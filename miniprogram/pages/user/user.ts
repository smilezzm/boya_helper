// pages/user/user.ts
import type { MemberRole } from '../../models/user'
import { MEMBER_ROLE_LABEL } from '../../models/user'
import type { CheckInDayRow } from '../../utils/checkinStats'
import { collectCheckInsForDisplayName } from '../../utils/checkinStats'
import { fetchDayDatasetRange } from '../../services/day'
import { exportCheckIns, openCloudFile } from '../../services/admin'
import { getCurrentMemberProfile, refreshMemberProfile } from '../../utils/memberProfile'
import { compareDate, formatDateString, offsetDate } from '../../utils/dateUtil'
import { ensureApproved } from '../../utils/authGuard'

/** 管理员导出日期选择下限（早于任何队员 joinDate 即可） */
const ADMIN_EXPORT_MIN_DATE = '2020-01-01'

Page({
  data: {
    avatarUrl: '',
    nickName: '',
    displayName: '',
    role: 'formal' as MemberRole,
    roleLabel: MEMBER_ROLE_LABEL.formal,
    joinDate: '',
    today: '',
    startDate: '',
    endDate: '',
    checkInCount: 0,
    checkInRows: [] as CheckInDayRow[],
    isAdmin: false,
    adminStartDate: '',
    adminEndDate: '',
    adminExportLoading: false,
  },

  onLoad() {},

  async onShow() {
    const ok = await ensureApproved()
    if (!ok) return

    await refreshMemberProfile()
    this.syncMemberDisplay()

    if (!this.data.today) {
      this.initDateRange()
    } else {
      this.ensureAdminExportRange()
      await this.refreshCheckInStats()
    }
  },

  /** 从准入 session 同步头像、微信昵称；队员字段来自云数据库 */
  syncMemberDisplay() {
    const member = getCurrentMemberProfile()
    this.setData({
      avatarUrl: member.avatarUrl,
      nickName: member.nickName,
      displayName: member.displayName,
      role: member.role,
      roleLabel: MEMBER_ROLE_LABEL[member.role],
      joinDate: member.joinDate,
      isAdmin: !!member.isAdmin,
    })
  },

  initDateRange() {
    const today = formatDateString(new Date())
    const member = getCurrentMemberProfile()
    this.setData({
      today,
      startDate: member.joinDate,
      endDate: today,
    })
    this.ensureAdminExportRange()
    void this.refreshCheckInStats()
  },

  ensureAdminExportRange() {
    if (!this.data.isAdmin || this.data.adminStartDate) return
    const today = this.data.today || formatDateString(new Date())
    const adminStart = formatDateString(offsetDate(-6))
    this.setData({
      today,
      adminStartDate: compareDate(adminStart, ADMIN_EXPORT_MIN_DATE) < 0
        ? ADMIN_EXPORT_MIN_DATE
        : adminStart,
      adminEndDate: today,
    })
  },

  async refreshCheckInStats() {
    const { startDate, endDate, displayName } = this.data

    try {
      const dataset = await fetchDayDatasetRange(startDate, endDate)
      const stats = collectCheckInsForDisplayName(
        dataset,
        displayName,
        startDate,
        endDate,
      )
      this.setData({
        checkInCount: stats.count,
        checkInRows: stats.rows,
      })
    } catch (err) {
      console.error(err)
    }
  },

  async onStartDateChange(e: WechatMiniprogram.PickerChange) {
    const startDate = e.detail.value as string
    const { endDate, joinDate, today } = this.data

    let nextStart = startDate
    if (compareDate(nextStart, joinDate) < 0) nextStart = joinDate
    if (compareDate(nextStart, today) > 0) nextStart = today

    let nextEnd = endDate
    if (compareDate(nextEnd, nextStart) < 0) nextEnd = nextStart

    this.setData({ startDate: nextStart, endDate: nextEnd })
    await this.refreshCheckInStats()
  },

  async onEndDateChange(e: WechatMiniprogram.PickerChange) {
    const endDate = e.detail.value as string
    const { startDate, joinDate, today } = this.data

    let nextEnd = endDate
    if (compareDate(nextEnd, today) > 0) nextEnd = today
    if (compareDate(nextEnd, joinDate) < 0) nextEnd = joinDate

    let nextStart = startDate
    if (compareDate(nextStart, nextEnd) > 0) nextStart = nextEnd

    this.setData({ startDate: nextStart, endDate: nextEnd })
    await this.refreshCheckInStats()
  },

  async setRangeLast7Days() {
    const today = this.data.today
    const start = formatDateString(offsetDate(-6))
    const joinDate = this.data.joinDate
    const startDate = compareDate(start, joinDate) < 0 ? joinDate : start
    this.setData({ startDate, endDate: today })
    await this.refreshCheckInStats()
  },

  async setRangeAll() {
    this.setData({
      startDate: this.data.joinDate,
      endDate: this.data.today,
    })
    await this.refreshCheckInStats()
  },

  async onAdminStartDateChange(e: WechatMiniprogram.PickerChange) {
    const startDate = e.detail.value as string
    const { adminEndDate, today } = this.data

    let nextStart = startDate
    if (compareDate(nextStart, ADMIN_EXPORT_MIN_DATE) < 0) nextStart = ADMIN_EXPORT_MIN_DATE
    if (compareDate(nextStart, today) > 0) nextStart = today

    let nextEnd = adminEndDate
    if (compareDate(nextEnd, nextStart) < 0) nextEnd = nextStart

    this.setData({ adminStartDate: nextStart, adminEndDate: nextEnd })
  },

  async onAdminEndDateChange(e: WechatMiniprogram.PickerChange) {
    const endDate = e.detail.value as string
    const { adminStartDate, today } = this.data

    let nextEnd = endDate
    if (compareDate(nextEnd, today) > 0) nextEnd = today
    if (compareDate(nextEnd, ADMIN_EXPORT_MIN_DATE) < 0) nextEnd = ADMIN_EXPORT_MIN_DATE

    let nextStart = adminStartDate
    if (compareDate(nextStart, nextEnd) > 0) nextStart = nextEnd

    this.setData({ adminStartDate: nextStart, adminEndDate: nextEnd })
  },

  setAdminRangeLast7Days() {
    const today = this.data.today
    const start = formatDateString(offsetDate(-6))
    const adminStartDate = compareDate(start, ADMIN_EXPORT_MIN_DATE) < 0
      ? ADMIN_EXPORT_MIN_DATE
      : start
    this.setData({ adminStartDate, adminEndDate: today })
  },

  setAdminRangeAll() {
    this.setData({
      adminStartDate: ADMIN_EXPORT_MIN_DATE,
      adminEndDate: this.data.today,
    })
  },

  async onExportCheckIns() {
    if (this.data.adminExportLoading) return

    const { adminStartDate, adminEndDate } = this.data
    this.setData({ adminExportLoading: true })

    try {
      const { fileID } = await exportCheckIns(adminStartDate, adminEndDate)
      await openCloudFile(fileID, 'xlsx')
    } catch (err) {
      console.error(err)
      wx.showToast({
        title: err instanceof Error ? err.message : '导出失败',
        icon: 'none',
        duration: 3000,
      })
    } finally {
      this.setData({ adminExportLoading: false })
    }
  },
})
