import test from 'node:test'
import assert from 'node:assert/strict'
import { create } from '../server.mjs'
import { tones } from '../domain.mjs'

function makeEvents(scores, silentHeard = 0) {
  const events = []
  tones.forEach((hz, idx) => {
    for (let i = 0; i < 5; i++) events.push({ hz, heard: i < scores[idx] })
  })
  for (let i = 0; i < 2; i++) events.push({ hz: 0, heard: i < silentHeard })
  return events
}

async function startTestServer(initialNow = 1798250000000) {
  let now = initialNow
  const server = create(':memory:', () => now)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  const baseUrl = `http://127.0.0.1:${port}`

  function client() {
    let cookie = ''
    async function call(body, { origin = baseUrl, contentType = 'application/json', rawBody } = {}) {
      const headers = { Origin: origin, 'Content-Type': contentType }
      if (cookie) headers.Cookie = cookie
      const res = await fetch(`${baseUrl}/api`, {
        method: 'POST',
        headers,
        body: rawBody !== undefined ? rawBody : JSON.stringify(body)
      })
      const setCookie = res.headers.get('set-cookie')
      if (setCookie) cookie = setCookie.split(';')[0]
      const data = await res.json()
      return { status: res.status, data, setCookie }
    }
    return { call, getCookie: () => cookie }
  }

  return {
    server,
    baseUrl,
    getNow: () => now,
    advance: ms => { now += ms },
    client,
    close: () => new Promise(resolve => server.close(resolve))
  }
}

async function registerUser(env, name, password = 'safe_password_123') {
  const c = env.client()
  const res = await c.call({ op: 'register', name, password })
  assert.equal(res.status, 200)
  return c
}

test('auth, bad JSON, origin guard, and measure preserving old profile', async () => {
  const env = await startTestServer()
  try {
    const anon = env.client()
    assert.equal((await anon.call({ op: 'state' })).status, 401)
    assert.equal((await anon.call({ op: 'state' }, { origin: 'http://evil.example' })).status, 403)
    assert.equal((await anon.call(null, { rawBody: '{broken' })).status, 400)
    assert.equal((await anon.call(null, { rawBody: '[]' })).status, 400)
    assert.equal((await anon.call(null, { contentType: 'text/plain', rawBody: '{}' })).status, 400)

    const an = await registerUser(env, 'user_an')
    assert.equal((await env.client().call({ op: 'login', name: 'user_an', password: 'wrong_password_1' })).status, 401)
    assert.equal((await env.client().call({ op: 'register', name: 'user_an', password: 'safe_password_123' })).status, 409)

    // Valid profile
    const m1 = await an.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]) })
    assert.equal(m1.status, 200)
    assert.equal(m1.data.profile.tone, 800)
    assert.equal(m1.data.profile.share, false)

    // Re-measure with 2 silent hits -> 400, keeps old profile
    assert.equal((await an.call({ op: 'measure', events: makeEvents([0, 5, 5, 5], 2) })).status, 400)
    // Re-measure with no tone >= 4 -> 422, keeps old profile
    assert.equal((await an.call({ op: 'measure', events: makeEvents([3, 2, 1, 0]) })).status, 422)
    const afterFail = await an.call({ op: 'state' })
    assert.equal(afterFail.data.profile.tone, 800)
    assert.deepEqual(afterFail.data.profile.scores, [5, 4, 0, 0])

    // Valid re-measure turns share off
    await an.call({ op: 'share', enabled: true })
    assert.equal((await an.call({ op: 'state' })).data.profile.share, true)
    const m2 = await an.call({ op: 'measure', events: makeEvents([4, 5, 0, 0]) })
    assert.equal(m2.status, 200)
    assert.equal(m2.data.profile.tone, 1200)
    assert.equal(m2.data.profile.share, false)
  } finally {
    await env.close()
  }
})

test('rooms, invites expiry, privacy, ownership transfer, rev invalidation, and close guard', async () => {
  const env = await startTestServer()
  try {
    const an = await registerUser(env, 'room_an')
    const binh = await registerUser(env, 'room_binh')
    const chi = await registerUser(env, 'room_chi')
    const dung = await registerUser(env, 'room_dung')
    const outsider = await registerUser(env, 'outsider_x')

    // Profiles: An prefers 800 (cost 9), 1200 has cost 1 -> suggests 1200 when all 4 joined & shared
    await an.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]) })
    await an.call({ op: 'preference', hz: 800 })
    await an.call({ op: 'share', enabled: true })
    for (const [u, scores] of [
      [binh, [3, 1, 5, 4]],
      [chi, [3, 0, 4, 5]],
      [dung, [3, 0, 4, 5]]
    ]) {
      await u.call({ op: 'measure', events: makeEvents(scores) })
      await u.call({ op: 'share', enabled: true })
    }

    const cr = await an.call({ op: 'create', title: 'Phòng 402' })
    const roomId = cr.data.rooms[0].id
    assert.equal(cr.data.rooms[0].recommendationStatus, 'solo')
    assert.equal(cr.data.rooms[0].recommendation, null)

    // Non-owner cannot invite
    assert.equal((await binh.call({ op: 'invite', room: roomId, target: 'room_chi' })).status, 403)

    // Invite Binh, test outsider cannot accept, test expiry after 24h
    const inv1 = await an.call({ op: 'invite', room: roomId, target: 'room_binh' })
    const tok1 = inv1.data.rooms[0].pending[0].token
    assert.equal((await outsider.call({ op: 'accept', room: roomId, token: tok1 })).status, 403)

    env.advance(24 * 3600000)
    assert.equal((await binh.call({ op: 'accept', room: roomId, token: tok1 })).status, 409)

    // Fresh invites and join all 3 peers
    for (const [u, uname] of [
      [binh, 'room_binh'],
      [chi, 'room_chi'],
      [dung, 'room_dung']
    ]) {
      const iv = await an.call({ op: 'invite', room: roomId, target: uname })
      const tok = iv.data.rooms[0].pending[0].token
      const acc = await u.call({ op: 'accept', room: roomId, token: tok })
      assert.equal(acc.status, 200)
    }

    // Check suggestion state & zero peer-score leakage
    const stFull = await an.call({ op: 'state' })
    const rmFull = stFull.data.rooms[0]
    assert.equal(rmFull.recommendationStatus, 'suggest')
    assert.equal(rmFull.recommendation, 1200)
    assert.equal(rmFull.scores, undefined)
    const serialized = JSON.stringify(rmFull)
    assert.equal(serialized.includes('[3,1,5,4]'), false)

    // Start room trial, verify share revocation invalidates trial & increments rev
    const tr = await an.call({ op: 'trial', room: roomId })
    const revBefore = tr.data.rooms[0].rev
    const trialId = tr.data.rooms[0].trial.id

    await dung.call({ op: 'share', enabled: false })
    const stRevoked = await an.call({ op: 'state' })
    assert.ok(stRevoked.data.rooms[0].rev > revBefore)
    assert.equal(stRevoked.data.rooms[0].trial, null)
    assert.equal(stRevoked.data.rooms[0].recommendationStatus, 'incomplete')
    assert.equal(stRevoked.data.rooms[0].recommendation, null)

    // Arming with stale rev / revoked suggestion -> 409
    assert.equal(
      (await an.call({ op: 'arm', due: env.getNow() + 60000, hz: 1200, room: roomId, rev: revBefore })).status,
      409
    )

    // Replying to invalidated trial -> 409
    assert.equal((await binh.call({ op: 'reply', room: roomId, trial: trialId, heard: true })).status, 409)

    // Re-enable share, verify close fails while non-empty
    await dung.call({ op: 'share', enabled: true })
    assert.equal((await an.call({ op: 'close', room: roomId })).status, 409)

    // Transfer ownership to Binh, then An leaves without losing profile
    const trOwn = await an.call({ op: 'transfer', room: roomId, target: 'room_binh' })
    assert.equal(trOwn.status, 200)
    assert.equal(trOwn.data.rooms[0].owner, 'room_binh')
    const leaveRes = await an.call({ op: 'remove', room: roomId, target: 'room_an' })
    assert.equal(leaveRes.status, 200)
    assert.equal(leaveRes.data.rooms.length, 0)
    assert.equal(leaveRes.data.profile.tone, 800)

    // Trial expiry after 120s
    const tr2 = await binh.call({ op: 'trial', room: roomId })
    const trial2 = tr2.data.rooms[0].trial.id
    env.advance(120000)
    assert.equal((await chi.call({ op: 'reply', room: roomId, trial: trial2, heard: false })).status, 409)

    // Remove remaining members and close empty room
    await binh.call({ op: 'remove', room: roomId, target: 'room_chi' })
    await binh.call({ op: 'remove', room: roomId, target: 'room_dung' })
    const closed = await binh.call({ op: 'close', room: roomId })
    assert.equal(closed.status, 200)
    assert.equal(closed.data.rooms.length, 0)
    assert.equal(closed.data.profile.tone, 1800)
  } finally {
    await env.close()
  }
})

test('alarm lifecycle, erase guard, concurrent start, endedAt, and exact boundaries', async () => {
  const env = await startTestServer()
  try {
    const tab1 = await registerUser(env, 'alarm_an')
    const tab2 = env.client()
    await tab2.call({ op: 'login', name: 'alarm_an', password: 'safe_password_123' })
    await tab1.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]) })

    // Cannot arm in the past, > 26h, invalid hz, or ineligible hz without room
    assert.equal((await tab1.call({ op: 'arm', due: env.getNow() - 10, hz: 800 })).status, 400)
    assert.equal((await tab1.call({ op: 'arm', due: env.getNow() + 27 * 3600000, hz: 800 })).status, 400)
    assert.equal((await tab1.call({ op: 'arm', due: env.getNow() + 5000, hz: 999 })).status, 400)
    assert.equal((await tab1.call({ op: 'arm', due: env.getNow() + 5000, hz: 1800 })).status, 400)

    // 1. Arm + erase guard + double-arm guard + cancel
    const due1 = env.getNow() + 5000
    const a1 = await tab1.call({ op: 'arm', due: due1, hz: 800 })
    assert.equal(a1.status, 200)
    const id1 = a1.data.alarm.id
    assert.equal((await tab1.call({ op: 'arm', due: env.getNow() + 10000, hz: 800 })).status, 409)
    assert.equal((await tab1.call({ op: 'erase' })).status, 409)
    assert.equal((await tab1.call({ op: 'logout' })).status, 409)

    const c1 = await tab1.call({ op: 'cancel', alarm: id1 })
    assert.equal(c1.data.alarm.phase, 'cancelled')
    assert.equal(c1.data.alarm.endedAt, env.getNow())

    // 2. Missed at exact +15000ms (still due at +14999ms)
    const due2 = env.getNow() + 5000
    const id2 = (await tab1.call({ op: 'arm', due: due2, hz: 800 })).data.alarm.id
    env.advance(5000 + 14999)
    assert.equal((await tab1.call({ op: 'state' })).data.alarm.phase, 'due')
    env.advance(1)
    const missed = (await tab1.call({ op: 'state' })).data.alarm
    assert.equal(missed.phase, 'missed')
    assert.equal(missed.endedAt, due2 + 15000)

    // 3. Other tab cannot start; ack before start -> 409; concurrent start -> 1 winner; ack records endedAt
    const due3 = env.getNow() + 5000
    const id3 = (await tab1.call({ op: 'arm', due: due3, hz: 800 })).data.alarm.id
    env.advance(5000)
    assert.equal((await tab2.call({ op: 'start', alarm: id3 })).status, 403)
    assert.equal((await tab1.call({ op: 'ack', alarm: id3 })).status, 409)

    const [rA, rB] = await Promise.all([
      tab1.call({ op: 'start', alarm: id3 }),
      tab1.call({ op: 'start', alarm: id3 })
    ])
    assert.deepEqual([rA.status, rB.status].sort(), [200, 409])

    env.advance(3000)
    const acked = await tab1.call({ op: 'ack', alarm: id3 })
    assert.equal(acked.status, 200)
    assert.equal(acked.data.alarm.phase, 'ack')
    assert.equal(acked.data.alarm.endedAt, env.getNow())

    // 4. Blocked state records endedAt
    const due4 = env.getNow() + 5000
    const id4 = (await tab1.call({ op: 'arm', due: due4, hz: 800 })).data.alarm.id
    env.advance(5000)
    const blk = await tab1.call({ op: 'blocked', alarm: id4 })
    assert.equal(blk.data.alarm.phase, 'blocked')
    assert.equal(blk.data.alarm.endedAt, env.getNow())

    // 5. Unanswered at exact +60000ms (still ringing at +59999ms)
    const due5 = env.getNow() + 5000
    const id5 = (await tab1.call({ op: 'arm', due: due5, hz: 800 })).data.alarm.id
    env.advance(5000)
    assert.equal((await tab1.call({ op: 'start', alarm: id5 })).status, 200)
    env.advance(59999)
    assert.equal((await tab1.call({ op: 'state' })).data.alarm.phase, 'ringing')
    env.advance(1)
    const unans = (await tab1.call({ op: 'state' })).data.alarm
    assert.equal(unans.phase, 'unanswered')
    assert.equal(unans.endedAt, due5 + 60000)

    // Armed alarm keeps original hz even after preference changes
    const due6 = env.getNow() + 5000
    const armed6 = await tab1.call({ op: 'arm', due: due6, hz: 800 })
    assert.equal(armed6.data.alarm.hz, 800)
    await tab1.call({ op: 'preference', hz: 1200 })
    const afterPref = await tab1.call({ op: 'state' })
    assert.equal(afterPref.data.alarm.hz, 800)
    assert.equal(afterPref.data.profile.tone, 1200)

    // Logout right after missed boundary persists missed + endedAt and clears cookie
    env.advance(5000 + 15000)
    const out = await tab1.call({ op: 'logout' })
    assert.equal(out.status, 200)
    assert.ok(out.setCookie?.includes('Max-Age=0'))
    const tab3 = env.client()
    await tab3.call({ op: 'login', name: 'alarm_an', password: 'safe_password_123' })
    const afterLogout = await tab3.call({ op: 'state' })
    assert.equal(afterLogout.data.alarm.phase, 'missed')
    assert.equal(afterLogout.data.alarm.endedAt, due6 + 15000)
  } finally {
    await env.close()
  }
})
