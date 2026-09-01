const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

function ok(data) {
  return { ok: true, data }
}
function fail(error) {
  return { ok: false, error: String(error) }
}

function toSession(openId, member) {
  if (!member) {
    return {
      openId,
      token: openId,
      memberStatus: 'none',
    }
  }
  const { memberStatus, nickName, avatarUrl, displayName } = member
  const profile =
    nickName || avatarUrl || displayName
      ? { nickName: nickName || '', avatarUrl: avatarUrl || '', displayName: displayName || '' }
      : undefined
  return {
    openId,
    token: openId,
    memberStatus: memberStatus || 'none',
    profile,
  }
}

async function getMemberByOpenId(openId) {
  const res = await db.collection('members').where({ _openid: openId }).limit(1).get()
  return res.data[0] || null
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return fail('未获取到 OPENID')

  const { action } = event

  try {
    if (action === 'bootstrap' || action === 'refresh') {
      const member = await getMemberByOpenId(OPENID)
      return ok(toSession(OPENID, member))
    }

    if (action === 'apply') {
      const { nickName, avatarUrl, displayName } = event
      if (!nickName || !avatarUrl || !displayName) {
        return fail('请填写完整申请信息')
      }

      const existing = await getMemberByOpenId(OPENID)
      const payload = {
        memberStatus: 'pending',
        nickName,
        avatarUrl,
        displayName,
        submittedAt: Date.now(),
      }

      if (existing) {
        await db.collection('members').doc(existing._id).update({ data: payload })
      } else {
        await db.collection('members').add({
          data: {
            _openid: OPENID,
            ...payload,
            role: 'reserve',
            joinDate: new Date().toISOString().slice(0, 10),
          },
        })
      }

      const member = await getMemberByOpenId(OPENID)
      return ok(toSession(OPENID, member))
    }

    return fail(`未知 action: ${action}`)
  } catch (err) {
    console.error(err)
    return fail(err.message || err)
  }
}