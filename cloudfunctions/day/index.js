const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

function ok(data) { return { ok: true, data } }
function fail(error) { return { ok: false, error: String(error) } }
function genId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

async function requireApproved(openId) {
  const res = await db.collection('members').where({ _openid: openId }).limit(1).get()
  const member = res.data[0]
  if (!member || member.memberStatus !== 'approved') throw new Error('FORBIDDEN')
  return member
}

function buildDataset(relays, checks) {
  const dataset = {}
  for (const r of relays) {
    const { date, ...entry } = r
    if (!dataset[date]) dataset[date] = { relayEntries: [], checkIns: [] }
    dataset[date].relayEntries.push({
      entryId: entry.entryId,
      training: entry.training,
      creatorOpenId: entry.creatorOpenId,
      participants: entry.participants || [],
    })
  }
  for (const c of checks) {
    const { date, ...check } = c
    if (!dataset[date]) dataset[date] = { relayEntries: [], checkIns: [] }
    dataset[date].checkIns.push({
      checkId: check.checkId,
      openId: check.openId,
      displayName: check.displayName,
      training: check.training || [],
    })
  }
  return dataset
}

async function findRelayByEntryId(entryId) {
  const res = await db.collection('relay_entries').where({ entryId }).limit(1).get()
  return res.data[0] || null
}

async function findCheckByCheckId(checkId) {
  const res = await db.collection('check_ins').where({ checkId }).limit(1).get()
  return res.data[0] || null
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return fail('未获取到 OPENID')

  const { action } = event

  try {
    // ---------- 读 ----------
    if (action === 'getDataset') {
      await requireApproved(OPENID)
      const { startDate, endDate } = event
      if (!startDate || !endDate) return fail('缺少日期范围')

      const [relayRes, checkRes] = await Promise.all([
        db.collection('relay_entries').where({
          date: _.gte(startDate).and(_.lte(endDate)),
        }).get(),
        db.collection('check_ins').where({
          date: _.gte(startDate).and(_.lte(endDate)),
        }).get(),
      ])

      return ok(buildDataset(relayRes.data, checkRes.data))
    }

    // ---------- 写：均需 approved ----------
    if (action === 'createRelay') {
      await requireApproved(OPENID)
      const { date, training, displayName, note } = event
      if (!date || !training?.trim()) return fail('请填写训练内容')

      const entryId = genId('relay')
      const participants = displayName?.trim()
        ? [{
            participantId: genId('part'),
            openId: OPENID,
            displayName: displayName.trim(),
            ...(note?.trim() ? { note: note.trim() } : {}),
          }]
        : []

      await db.collection('relay_entries').add({
        data: {
          entryId,
          date,
          training: training.trim(),
          creatorOpenId: OPENID,
          participants,
        },
      })
      return ok({ entryId })
    }

    if (action === 'joinRelay') {
      await requireApproved(OPENID)
      const { entryId, displayName, note } = event
      if (!displayName?.trim()) return fail('请填写名字')

      const entry = await findRelayByEntryId(entryId)
      if (!entry) return fail('该接龙已被删除')
      if ((entry.participants || []).some((p) => p.openId === OPENID)) {
        return fail('您已在该接龙中')
      }

      const participant = {
        participantId: genId('part'),
        openId: OPENID,
        displayName: displayName.trim(),
        ...(note?.trim() ? { note: note.trim() } : {}),
      }

      await db.collection('relay_entries').doc(entry._id).update({
        data: { participants: _.push(participant) },
      })
      return ok({ participantId: participant.participantId })
    }

    if (action === 'editParticipant') {
      await requireApproved(OPENID)
      const { entryId, participantId, displayName, note } = event

      const entry = await findRelayByEntryId(entryId)
      if (!entry) return fail('该接龙已被删除')

      const participants = entry.participants || []
      const idx = participants.findIndex((p) => p.participantId === participantId)
      if (idx < 0 || participants[idx].openId !== OPENID) return fail('无法编辑')

      if (!displayName?.trim()) {
        participants.splice(idx, 1)
      } else {
        participants[idx] = {
          ...participants[idx],
          displayName: displayName.trim(),
          note: note?.trim() || undefined,
        }
      }

      await db.collection('relay_entries').doc(entry._id).update({ data: { participants } })
      return ok({})
    }

    if (action === 'manageRelay') {
      await requireApproved(OPENID)
      const { entryId, training, deleteEntry } = event

      const entry = await findRelayByEntryId(entryId)
      if (!entry || entry.creatorOpenId !== OPENID) return fail('无权限')

      if (deleteEntry || !training?.trim()) {
        await db.collection('relay_entries').doc(entry._id).remove()
        return ok({ deleted: true })
      }

      await db.collection('relay_entries').doc(entry._id).update({
        data: { training: training.trim() },
      })
      return ok({})
    }

    if (action === 'createCheck') {
      await requireApproved(OPENID)
      const { date, displayName, training } = event
      if (!displayName?.trim()) return fail('请填写名字')
      if (!Array.isArray(training) || training.length === 0) return fail('请填写训练')

      const checkId = genId('check')
      await db.collection('check_ins').add({
        data: {
          checkId,
          date,
          openId: OPENID,
          displayName: displayName.trim(),
          training,
        },
      })
      return ok({ checkId })
    }

    if (action === 'editCheck') {
      await requireApproved(OPENID)
      const { checkId, displayName, training, deleteCheck } = event

      const check = await findCheckByCheckId(checkId)
      if (!check || check.openId !== OPENID) return fail('无法编辑')

      if (deleteCheck) {
        await db.collection('check_ins').doc(check._id).remove()
        return ok({ deleted: true })
      }
      if (!displayName?.trim()) return fail('请填写名字')
      if (!Array.isArray(training) || training.length === 0) return fail('请填写训练')

      await db.collection('check_ins').doc(check._id).update({
        data: {
          displayName: displayName.trim(),
          training,
        },
      })
      return ok({})
    }

    return fail(`未知 action: ${action}`)
  } catch (err) {
    console.error(err)
    return fail(err.message || err)
  }
}