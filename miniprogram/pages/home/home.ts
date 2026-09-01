// pages/home/home.ts
import type { DayData } from '../../models/day'
import type { CheckIn, Training } from '../../models/checkin'
import type { RelayEntry, RelayParticipant } from '../../models/relay'
import {
  fetchDayDataset,
  createRelay,
  joinRelay,
  editParticipant,
  manageRelay,
  createCheck,
  editCheck,
} from '../../services/day'
import { buildDateListFromDataset } from '../../utils/dayList'
import { formatDateString } from '../../utils/dateUtil'
import { ensureApproved } from '../../utils/authGuard'
import { getCurrentMemberProfile, refreshMemberProfile } from '../../utils/memberProfile'

type ModalType =
  | ''
  | 'createRelay'
  | 'joinRelay'
  | 'editParticipant'
  | 'manageRelay'
  | 'createCheck'
  | 'editCheck'

interface ModalContext {
  date: string
  entryId?: string
  participantId?: string
  checkId?: string
}

interface ModalForm {
  training: string
  displayName: string
  note: string
  trainingPairs: Training[]
}

const EMPTY_MODAL_FORM: ModalForm = {
  training: '',
  displayName: '',
  note: '',
  trainingPairs: [{ activityId: '', intensity: '' }],
}

function showError(err: unknown) {
  const message = err instanceof Error ? err.message : '操作失败'
  wx.showToast({ title: message, icon: 'none' })
}

Page({
  data: {
    dateList: [] as DayData[],
    currentOpenId: '',
    defaultDisplayName: '',
    modalVisible: false,
    modalType: '' as ModalType,
    modalTitle: '',
    modalContext: {} as ModalContext,
    modalForm: EMPTY_MODAL_FORM,
  },

  onLoad() {},

  async initDateList() {
    const today = formatDateString(new Date())
    const expandedMap = new Map(
      this.data.dateList.map((day) => [day.date, day.expanded]),
    )
    try {
      const dataset = await fetchDayDataset()
      const dateList = buildDateListFromDataset(dataset, today).map((day) => ({
        ...day,
        expanded: expandedMap.has(day.date)
          ? expandedMap.get(day.date)!
          : day.expanded,
      }))
      this.setData({ dateList })
    } catch (err) {
      console.error(err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    }
  },

  toggleDate(e: WechatMiniprogram.TouchEvent) {
    const { date } = e.currentTarget.dataset as { date: string }
    const dateList = this.data.dateList.map((day) =>
      day.date === date ? { ...day, expanded: !day.expanded } : day,
    )
    this.setData({ dateList })
  },

  // --- modal helpers ---

  openModal(
    type: ModalType,
    title: string,
    context: ModalContext,
    form: Partial<ModalForm> = {},
  ) {
    this.setData({
      modalVisible: true,
      modalType: type,
      modalTitle: title,
      modalContext: context,
      modalForm: {
        ...EMPTY_MODAL_FORM,
        ...form,
        trainingPairs: form.trainingPairs
          ? form.trainingPairs.map((t) => ({ ...t }))
          : EMPTY_MODAL_FORM.trainingPairs.map((t) => ({ ...t })),
      },
    })
  },

  closeModal() {
    this.setData({
      modalVisible: false,
      modalType: '',
      modalTitle: '',
      modalContext: {} as ModalContext,
      modalForm: {
        ...EMPTY_MODAL_FORM,
        trainingPairs: EMPTY_MODAL_FORM.trainingPairs.map((t) => ({ ...t })),
      },
    })
  },

  closeModalTap() {
    this.closeModal()
  },

  /** 阻止弹窗面板内点击冒泡（空函数即可） */
  preventModalBubble() {},

  /** 阻止遮罩层滚动穿透 */
  preventTouchMove() {},

  // --- lookup helpers ---

  findDay(date: string | undefined): DayData | undefined {
    if (!date) return undefined
    return this.data.dateList.find((d) => d.date === date)
  },

  findEntry(day: DayData, entryId: string | undefined): RelayEntry | undefined {
    if (!entryId) return undefined
    return day.relayEntries.find((e) => e.entryId === entryId)
  },

  findParticipant(
    entry: RelayEntry,
    participantId: string | undefined,
  ): RelayParticipant | undefined {
    if (!participantId) return undefined
    return entry.participants.find((p) => p.participantId === participantId)
  },

  findCheck(day: DayData, checkId: string | undefined): CheckIn | undefined {
    if (!checkId) return undefined
    return day.checkIns.find((c) => c.checkId === checkId)
  },

  // --- open handlers (relay) ---

  openRelaySheet(e: WechatMiniprogram.TouchEvent) {
    const { date } = e.currentTarget.dataset as { date: string }
    this.openModal('createRelay', '新建接龙', { date }, {
      training: '',
      displayName: this.data.defaultDisplayName,
      note: '',
    })
  },

  joinRelay(e: WechatMiniprogram.TouchEvent) {
    const { date, entryId } = e.currentTarget.dataset as {
      date: string
      entryId: string
    }
    const day = this.findDay(date)
    const entry = day && this.findEntry(day, entryId)
    if (!entry) {
      wx.showToast({ title: '该接龙已被删除', icon: 'none' })
      return
    }
    this.openModal('joinRelay', '加入接龙', { date, entryId }, {
      displayName: this.data.defaultDisplayName,
      note: '',
    })
  },

  editRelayParticipant(e: WechatMiniprogram.TouchEvent) {
    const { date, entryId, participantId } = e.currentTarget.dataset as {
      date: string
      entryId: string
      participantId: string
    }
    const day = this.findDay(date)
    const entry = day && this.findEntry(day, entryId)
    const participant = entry && this.findParticipant(entry, participantId)
    if (!participant) {
      wx.showToast({ title: '记录不存在', icon: 'none' })
      return
    }
    if (participant.openId !== this.data.currentOpenId) {
      wx.showToast({ title: '只能编辑自己的参与', icon: 'none' })
      return
    }
    this.openModal('editParticipant', '编辑我的参与', { date, entryId, participantId }, {
      displayName: participant.displayName,
      note: participant.note || '',
    })
  },

  manageRelay(e: WechatMiniprogram.TouchEvent) {
    const { date, entryId } = e.currentTarget.dataset as {
      date: string
      entryId: string
    }
    const day = this.findDay(date)
    const entry = day && this.findEntry(day, entryId)
    if (!entry) {
      wx.showToast({ title: '该接龙已被删除', icon: 'none' })
      return
    }
    if (entry.creatorOpenId !== this.data.currentOpenId) {
      wx.showToast({ title: '只有创建者可管理', icon: 'none' })
      return
    }
    this.openModal('manageRelay', '管理接龙', { date, entryId }, {
      training: entry.training,
    })
  },

  // --- open handlers (check-in) ---

  openCheckInput(e: WechatMiniprogram.TouchEvent) {
    const { date } = e.currentTarget.dataset as { date: string }
    this.openModal('createCheck', '新建打卡', { date }, {
      displayName: this.data.defaultDisplayName,
      trainingPairs: [{ activityId: '', intensity: '' }],
    })
  },

  editCheck(e: WechatMiniprogram.TouchEvent) {
    const { date, checkId } = e.currentTarget.dataset as {
      date: string
      checkId: string
    }
    const day = this.findDay(date)
    const check = day && this.findCheck(day, checkId)
    if (!check) {
      wx.showToast({ title: '打卡记录不存在', icon: 'none' })
      return
    }
    if (check.openId !== this.data.currentOpenId) {
      wx.showToast({ title: '只能编辑自己的打卡', icon: 'none' })
      return
    }
    this.openModal('editCheck', '编辑打卡', { date, checkId }, {
      displayName: check.displayName,
      trainingPairs: check.training.map((t) => ({ ...t })),
    })
  },

  // --- modal form input ---

  onModalInput(e: WechatMiniprogram.Input) {
    const { field } = e.currentTarget.dataset as { field: keyof ModalForm }
    if (field === 'training' || field === 'displayName' || field === 'note') {
      this.setData({ [`modalForm.${field}`]: e.detail.value })
    }
  },

  onTrainingInput(e: WechatMiniprogram.Input) {
    const { index, field } = e.currentTarget.dataset as {
      index: string | number
      field: keyof Training
    }
    const i = Number(index)
    this.setData({
      [`modalForm.trainingPairs[${i}].${field}`]: e.detail.value,
    })
  },

  addTrainingRow() {
    const pairs = [
      ...this.data.modalForm.trainingPairs,
      { activityId: '', intensity: '' },
    ]
    this.setData({ 'modalForm.trainingPairs': pairs })
  },

  removeTrainingRow(e: WechatMiniprogram.TouchEvent) {
    const { index } = e.currentTarget.dataset as { index: number }
    const pairs = this.data.modalForm.trainingPairs.filter((_, i) => i !== index)
    this.setData({
      'modalForm.trainingPairs': pairs.length
        ? pairs
        : [{ activityId: '', intensity: '' }],
    })
  },

  // --- submit ---

  normalizeTrainingPairs(pairs: Training[]): Training[] {
    return pairs
      .map((t) => ({
        activityId: t.activityId.trim(),
        intensity: t.intensity.trim(),
      }))
      .filter((t) => t.activityId || t.intensity)
  },

  async submitModal() {
    const { modalType } = this.data
    switch (modalType) {
      case 'createRelay':
        await this.submitCreateRelay()
        break
      case 'joinRelay':
        await this.submitJoinRelay()
        break
      case 'editParticipant':
        await this.submitEditParticipant()
        break
      case 'manageRelay':
        await this.submitManageRelay()
        break
      case 'createCheck':
        await this.submitCreateCheck()
        break
      case 'editCheck':
        await this.submitEditCheck()
        break
      default:
        break
    }
  },

  async submitCreateRelay() {
    const { modalForm, modalContext } = this.data
    const { date } = modalContext
    const training = modalForm.training.trim()
    const displayName = modalForm.displayName.trim()
    if (!training) {
      wx.showToast({ title: '请填写训练内容', icon: 'none' })
      return
    }
    try {
      await createRelay({
        date,
        training,
        displayName: displayName || undefined,
        note: modalForm.note.trim() || undefined,
      })
      await this.initDateList()
      this.closeModal()
    } catch (err) {
      showError(err)
    }
  },

  async submitJoinRelay() {
    const { modalForm, modalContext, currentOpenId } = this.data
    const { date, entryId } = modalContext
    const displayName = modalForm.displayName.trim()
    if (!displayName) {
      wx.showToast({ title: '请填写名字', icon: 'none' })
      return
    }
    const day = this.findDay(date)
    const entry = day && this.findEntry(day, entryId)
    if (!entry) {
      wx.showToast({ title: '该接龙已被删除', icon: 'none' })
      this.closeModal()
      return
    }
    if (entry.participants.some((p) => p.openId === currentOpenId)) {
      wx.showToast({ title: '您已在该接龙中', icon: 'none' })
      return
    }
    try {
      await joinRelay({
        entryId: entryId!,
        displayName,
        note: modalForm.note.trim() || undefined,
      })
      await this.initDateList()
      this.closeModal()
    } catch (err) {
      showError(err)
    }
  },

  async submitEditParticipant() {
    const { modalForm, modalContext, currentOpenId } = this.data
    const { entryId, participantId } = modalContext
    const displayName = modalForm.displayName.trim()
    const day = this.findDay(modalContext.date)
    const entry = day && this.findEntry(day, entryId)
    const participant = entry && this.findParticipant(entry, participantId)
    if (!participant || participant.openId !== currentOpenId) {
      wx.showToast({ title: '无法编辑', icon: 'none' })
      return
    }
    try {
      await editParticipant({
        entryId: entryId!,
        participantId: participantId!,
        displayName,
        note: modalForm.note.trim() || undefined,
      })
      await this.initDateList()
      this.closeModal()
    } catch (err) {
      showError(err)
    }
  },

  async submitManageRelay() {
    const { modalForm, modalContext, currentOpenId } = this.data
    const { date, entryId } = modalContext
    const day = this.findDay(date)
    const entry = day && this.findEntry(day, entryId)
    if (!entry || entry.creatorOpenId !== currentOpenId) {
      wx.showToast({ title: '无权限', icon: 'none' })
      return
    }
    const training = modalForm.training.trim()
    if (!training) {
      wx.showModal({
        title: '确认删除',
        content: '训练内容为空，将删除整条接龙及所有参与者，是否继续？',
        success: async (res) => {
          if (!res.confirm) return
          try {
            await manageRelay({ entryId: entryId!, deleteEntry: true })
            await this.initDateList()
            this.closeModal()
          } catch (err) {
            showError(err)
          }
        },
      })
      return
    }
    try {
      await manageRelay({ entryId: entryId!, training })
      await this.initDateList()
      this.closeModal()
    } catch (err) {
      showError(err)
    }
  },

  async submitCreateCheck() {
    const { modalForm, modalContext } = this.data
    const { date } = modalContext
    const displayName = modalForm.displayName.trim()
    const training = this.normalizeTrainingPairs(modalForm.trainingPairs)
    if (!displayName) {
      wx.showToast({ title: '请填写名字', icon: 'none' })
      return
    }
    if (training.length === 0) {
      wx.showToast({ title: '请至少填写一条训练', icon: 'none' })
      return
    }
    try {
      await createCheck({ date, displayName, training })
      await this.initDateList()
      this.closeModal()
    } catch (err) {
      showError(err)
    }
  },

  async submitEditCheck() {
    const { modalForm, modalContext, currentOpenId } = this.data
    const { checkId } = modalContext
    const day = this.findDay(modalContext.date)
    const check = day && this.findCheck(day, checkId)
    if (!check || check.openId !== currentOpenId) {
      wx.showToast({ title: '无法编辑', icon: 'none' })
      return
    }
    const displayName = modalForm.displayName.trim()
    const training = this.normalizeTrainingPairs(modalForm.trainingPairs)
    if (!displayName && training.length === 0) {
      wx.showModal({
        title: '确认删除',
        content: '将删除本条打卡记录，是否继续？',
        success: async (res) => {
          if (!res.confirm) return
          try {
            await editCheck({ checkId: checkId!, deleteCheck: true })
            await this.initDateList()
            this.closeModal()
          } catch (err) {
            showError(err)
          }
        },
      })
      return
    }
    if (!displayName) {
      wx.showToast({ title: '请填写名字', icon: 'none' })
      return
    }
    if (training.length === 0) {
      wx.showToast({ title: '请至少保留一条训练', icon: 'none' })
      return
    }
    try {
      await editCheck({ checkId: checkId!, displayName, training })
      await this.initDateList()
      this.closeModal()
    } catch (err) {
      showError(err)
    }
  },

  onReady() {},
  async onShow() {
    const ok = await ensureApproved()
    if (!ok) return

    await refreshMemberProfile()
    const app = getApp<IAppOption>()
    const member = getCurrentMemberProfile()
    this.setData({
      currentOpenId: app.globalData.openId,
      defaultDisplayName: member.displayName,
    })

    await this.initDateList()
  },
  onHide() {},
  onUnload() {},
  onPullDownRefresh() {},
  onReachBottom() {},
  onShareAppMessage() {},
})
