interface CloudResult<T> {
  ok: boolean
  data?: T
  error?: string
}

function formatCloudError(err: unknown): Error {
  if (err instanceof Error) return err
  if (err && typeof err === 'object' && 'errMsg' in err) {
    return new Error(String((err as { errMsg: string }).errMsg))
  }
  return new Error(String(err))
}

export async function callCloud<T>(
  name: string,
  data: Record<string, unknown> = {},
): Promise<T> {
  let res: Awaited<ReturnType<WxCloud['callFunction']>>
  try {
    res = await wx.cloud.callFunction({ name, data })
  } catch (err) {
    throw formatCloudError(err)
  }

  const raw = res.result
  if (raw == null) {
    throw new Error(`云函数 ${name} 无返回，请确认已「上传并部署：云端安装依赖」`)
  }
  if (typeof raw === 'string') {
    throw new Error(raw)
  }

  const result = raw as CloudResult<T>
  if (!result.ok) {
    throw new Error(result.error || '请求失败')
  }
  if (result.data === undefined) {
    throw new Error(`云函数 ${name} 返回数据为空`)
  }
  return result.data
}

/** 准入页头像为临时路径，需先上传到云存储 */
export async function uploadAvatar(tempPath: string): Promise<string> {
  const extMatch = tempPath.match(/\.(\w+)(?:\?|$)/)
  const ext = extMatch ? extMatch[1] : 'png'
  const cloudPath = `avatars/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  try {
    const upload = await wx.cloud.uploadFile({ cloudPath, filePath: tempPath })
    if (!upload.fileID) {
      throw new Error('头像上传未返回 fileID')
    }
    return upload.fileID
  } catch (err) {
    const base = formatCloudError(err).message
    throw new Error(`头像上传失败：${base}（请确认云开发已开通云存储）`)
  }
}
