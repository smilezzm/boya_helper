import { callCloud } from './cloud'

export interface ExportCheckInsResult {
  fileID: string
  fileName: string
}

export async function exportCheckIns(
  startDate: string,
  endDate: string,
): Promise<ExportCheckInsResult> {
  return callCloud<ExportCheckInsResult>('admin', {
    action: 'exportCheckIns',
    startDate,
    endDate,
  })
}

/** 下载云存储文件并在微信内打开（xlsx 等） */
export async function openCloudFile(fileID: string, fileType: 'xlsx' | 'csv'): Promise<void> {
  const { tempFilePath } = await wx.cloud.downloadFile({ fileID })
  await wx.openDocument({
    filePath: tempFilePath,
    fileType,
    showMenu: true,
  })
}
