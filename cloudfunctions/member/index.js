const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

function ok(data) { return { ok: true, data } }
function fail(error) { return { ok: false, error: String(error) } }

async function requireApproved(openId) {
  const res = await db.collection('members').where({ _openid: openId }).limit(1).get()
  const member = res.data[0]
  if (!member || member.memberStatus !== 'approved') {
    throw new Error('FORBIDDEN')
  }
  return member
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return fail('未获取到 OPENID')

  try {
    if (event.action === 'getProfile') {
      const member = await requireApproved(OPENID)
      return ok({
        openId: OPENID,
        nickName: member.nickName || '',
        avatarUrl: member.avatarUrl || '',
        displayName: member.displayName || '',
        role: member.role || 'reserve',
        joinDate: member.joinDate || new Date().toISOString().slice(0, 10),
        isAdmin: !!member.isAdmin,
      })
    }
    return fail(`未知 action: ${event.action}`)
  } catch (err) {
    return fail(err.message || err)
  }
}