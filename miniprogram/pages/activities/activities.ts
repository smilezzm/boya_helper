// pages/activities/activities.ts
import { ensureApproved } from '../../utils/authGuard'

Page({
  data: {},

  async onShow() {
    await ensureApproved()
  },
})
