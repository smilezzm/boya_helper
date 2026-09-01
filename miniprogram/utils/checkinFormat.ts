import type { CheckIn, Training } from '../models/checkin'

/** 将训练项格式化为展示文本，如「强度跑 1k*3@330」 */
export function formatTrainingList(training: Training[]): string {
  return training
    .map((t) => `${t.activityId} ${t.intensity}`.trim())
    .filter(Boolean)
    .join(' ')
}

/** 将一条打卡格式化为展示文本 */
export function formatCheckInContent(check: CheckIn): string {
  return formatTrainingList(check.training)
}
