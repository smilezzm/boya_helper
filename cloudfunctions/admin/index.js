const cloud = require('wx-server-sdk')
const XLSX = require('xlsx')
const fs = require('fs')
const os = require('os')
const path = require('path')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const ROLE_LABEL = { formal: '正式队员', reserve: '预备队员' }
const PAGE_SIZE = 100

function ok(data) { return { ok: true, data } }
function fail(error) { return { ok: false, error: String(error) } }

function formatTrainingList(training) {
  return (training || [])
    .map((t) => `${t.activityId || ''} ${t.intensity || ''}`.trim())
    .filter(Boolean)
    .join(' ')
}

async function requireAdmin(openId) {
  const res = await db.collection('members').where({ _openid: openId }).limit(1).get()
  const member = res.data[0]
  if (!member || member.memberStatus !== 'approved') throw new Error('FORBIDDEN')
  if (!member.isAdmin) throw new Error('FORBIDDEN')
  return member
}

async function fetchAllInCollection(collection, where) {
  const all = []
  let skip = 0
  while (true) {
    const res = await db.collection(collection).where(where).skip(skip).limit(PAGE_SIZE).get()
    all.push(...res.data)
    if (res.data.length < PAGE_SIZE) break
    skip += PAGE_SIZE
  }
  return all
}

function formatDateString(d) {
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** 含起止日，升序 */
function enumerateDates(start, end) {
  if (start > end) return []
  const dates = []
  const cursor = parseLocalDate(start)
  const endDate = parseLocalDate(end)
  while (cursor <= endDate) {
    dates.push(formatDateString(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return dates
}

function buildMemberLookup(members) {
  const byName = {}
  for (const m of members) {
    const name = (m.displayName || '').trim()
    if (!name) continue
    byName[name] = {
      nickName: m.nickName || '',
      roleLabel: ROLE_LABEL[m.role] || m.role || '',
    }
  }
  return byName
}

/** date → displayName → training[] */
function buildCheckInByDateName(checks) {
  const byDateName = {}
  for (const c of checks) {
    const date = c.date
    const name = (c.displayName || '').trim()
    if (!date || !name) continue
    if (!byDateName[date]) byDateName[date] = {}
    if (!byDateName[date][name]) byDateName[date][name] = []
    byDateName[date][name].push(...(c.training || []))
  }
  return byDateName
}

function getCellContent(byDateName, date, displayName) {
  const training = byDateName[date] && byDateName[date][displayName]
  if (!training || training.length === 0) return ''
  return formatTrainingList(training)
}

function collectMemberNames(members, checks) {
  const names = new Set()
  for (const m of members) {
    const name = (m.displayName || '').trim()
    if (name) names.add(name)
  }
  for (const c of checks) {
    const name = (c.displayName || '').trim()
    if (name) names.add(name)
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

function buildMatrixRows(members, checks, memberLookup, startDate, endDate) {
  const byDateName = buildCheckInByDateName(checks)
  const memberNames = collectMemberNames(members, checks)
  const dates = enumerateDates(startDate, endDate)

  const headerRow = ['', ...memberNames]
  const nickRow = ['微信昵称', ...memberNames.map((n) => (memberLookup[n] && memberLookup[n].nickName) || '')]
  const roleRow = ['队员身份', ...memberNames.map((n) => (memberLookup[n] && memberLookup[n].roleLabel) || '')]
  const dateRows = dates.map((date) => [
    date,
    ...memberNames.map((name) => getCellContent(byDateName, date, name)),
  ])

  return [headerRow, nickRow, roleRow, ...dateRows]
}

async function exportCheckIns(startDate, endDate) {
  const dateFilter = { date: _.gte(startDate).and(_.lte(endDate)) }

  const [members, checks] = await Promise.all([
    fetchAllInCollection('members', { memberStatus: 'approved' }),
    fetchAllInCollection('check_ins', dateFilter),
  ])

  const memberLookup = buildMemberLookup(members)
  const sheetRows = buildMatrixRows(members, checks, memberLookup, startDate, endDate)

  const ws = XLSX.utils.aoa_to_sheet(sheetRows)
  const colCount = sheetRows[0] ? sheetRows[0].length : 1
  ws['!cols'] = [{ wch: 12 }, ...Array(Math.max(colCount - 1, 0)).fill({ wch: 18 })]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, '打卡记录')

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
  const fileName = `打卡记录_${startDate}_${endDate}.xlsx`
  const tmpPath = path.join(os.tmpdir(), `checkins-${Date.now()}.xlsx`)
  fs.writeFileSync(tmpPath, buffer)

  const cloudPath = `exports/${Date.now()}-${fileName}`
  const upload = await cloud.uploadFile({
    cloudPath,
    fileContent: fs.createReadStream(tmpPath),
  })

  try { fs.unlinkSync(tmpPath) } catch (_) { /* ignore */ }

  return { fileID: upload.fileID, fileName }
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return fail('未获取到 OPENID')

  const { action } = event

  try {
    if (action === 'exportCheckIns') {
      await requireAdmin(OPENID)
      const { startDate, endDate } = event
      if (!startDate || !endDate) return fail('缺少日期范围')
      if (startDate > endDate) return fail('开始日期不能晚于结束日期')

      const result = await exportCheckIns(startDate, endDate)
      return ok(result)
    }

    return fail(`未知 action: ${action}`)
  } catch (err) {
    console.error(err)
    return fail(err.message || err)
  }
}
