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
      return { status: res.status, headers: res.headers, data, setCookie }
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

function assertSecurityHeaders(headers, label) {
  assert.equal(headers.get('cache-control'), 'no-store', `${label}: Cache-Control`)
  assert.ok(headers.get('content-security-policy'), `${label}: Content-Security-Policy`)
  assert.equal(headers.get('x-content-type-options'), 'nosniff', `${label}: X-Content-Type-Options`)
  assert.equal(headers.get('referrer-policy'), 'no-referrer', `${label}: Referrer-Policy`)
  assert.equal(headers.get('permissions-policy'), 'microphone=()', `${label}: Permissions-Policy`)
}

test('security headers on / and /api, query string static files, and UTF-8 body byte limit', async () => {
  const env = await startTestServer()
  try {
    const home = await fetch(`${env.baseUrl}/?v=1`)
    assert.equal(home.status, 200)
    assertSecurityHeaders(home.headers, 'GET /?v=1')

    const appJs = await fetch(`${env.baseUrl}/app.js?t=1`)
    assert.equal(appJs.status, 200)
    assertSecurityHeaders(appJs.headers, 'GET /app.js?t=1')

    const introJs = await fetch(`${env.baseUrl}/intro.js`)
    assert.equal(introJs.status, 200)
    assertSecurityHeaders(introJs.headers, 'GET /intro.js')

    const apiRes = await env.client().call({ op: 'state' })
    assert.equal(apiRes.status, 401)
    assertSecurityHeaders(apiRes.headers, 'POST /api')

    // UTF-16 length is 9000 (< 16384), while UTF-8 byte length is ~18020 (>= 16384).
    const multibytePad = 'é'.repeat(9000)
    const rawBody = JSON.stringify({ op: 'state', pad: multibytePad })
    assert.ok(rawBody.length < 16384)
    assert.ok(Buffer.byteLength(rawBody, 'utf8') >= 16384)
    const tooLarge = await env.client().call(null, { rawBody })
    assert.equal(tooLarge.status, 413)
    assertSecurityHeaders(tooLarge.headers, 'POST /api 413')
  } finally {
    await env.close()
  }
})

test('measure guards: active alarm 409, rate limit 6/min counting failures, and private meta', async () => {
  const env = await startTestServer()
  try {
    const an = await registerUser(env, 'meas_an')
    const binh = await registerUser(env, 'meas_binh')

    const m1 = await an.call({
      op: 'measure',
      events: makeEvents([5, 4, 0, 0]),
      meta: { speaker: '  Loa USB An  ', systemVolume: 62 }
    })
    assert.equal(m1.status, 200)
    assert.deepEqual(m1.data.profile.meta, { speaker: 'Loa USB An', systemVolume: 62 })

    // Armed alarm blocks re-measure and keeps old profile
    const due1 = env.getNow() + 5000
    const arm1 = await an.call({ op: 'arm', due: due1, hz: 800 })
    assert.equal(arm1.status, 200)
    const blockedArmed = await an.call({ op: 'measure', events: makeEvents([0, 0, 5, 5]) })
    assert.equal(blockedArmed.status, 409)
    assert.deepEqual((await an.call({ op: 'state' })).data.profile.scores, [5, 4, 0, 0])

    // Ringing alarm also blocks re-measure and keeps old profile
    env.advance(5000)
    assert.equal((await an.call({ op: 'start', alarm: arm1.data.alarm.id })).status, 200)
    const blockedRinging = await an.call({ op: 'measure', events: makeEvents([0, 0, 5, 5]) })
    assert.equal(blockedRinging.status, 409)
    assert.deepEqual((await an.call({ op: 'state' })).data.profile.scores, [5, 4, 0, 0])
    assert.equal((await an.call({ op: 'ack', alarm: arm1.data.alarm.id })).status, 200)

    // Meta must not leak to peer roomView even when share is true
    await an.call({ op: 'share', enabled: true })
    const roomId = (await an.call({ op: 'create', title: 'Meta Room' })).data.rooms[0].id
    const inv = await an.call({ op: 'invite', room: roomId, target: 'meas_binh' })
    const tok = inv.data.rooms[0].pending[0].token
    const binhJoined = await binh.call({ op: 'accept', room: roomId, token: tok })
    assert.equal(binhJoined.status, 200)
    const peerRoom = binhJoined.data.rooms[0]
    const serializedRoom = JSON.stringify(peerRoom)
    assert.equal(serializedRoom.includes('Loa USB An'), false)
    assert.equal('meta' in peerRoom, false)
    assert.equal('speaker' in peerRoom, false)
    assert.equal('systemVolume' in peerRoom, false)

    // Rate limit 6/min counts both 400 and 422 errors (fresh 60s window below).
    env.advance(60000)
    const outcomes = [
      (await an.call({ op: 'measure', events: 'bad' })).status,
      (await an.call({ op: 'measure', events: makeEvents([3, 2, 1, 0]) })).status,
      (await an.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]), meta: { systemVolume: 101 } })).status,
      (await an.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]) })).status,
      (await an.call({ op: 'measure', events: makeEvents([0, 0, 0, 0]) })).status,
      (await an.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]) })).status
    ]
    assert.deepEqual(outcomes, [400, 422, 400, 200, 422, 200])
    assert.equal((await an.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]) })).status, 429)
    env.advance(60000)
    assert.equal((await an.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]) })).status, 200)
  } finally {
    await env.close()
  }
})

test('coverage differential guard, trial.hz privacy, and constructor username safety', async () => {
  const env = await startTestServer()
  try {
    const owner = await registerUser(env, 'cov_owner')
    const ctor = await registerUser(env, 'constructor')
    const p2 = await registerUser(env, 'cov_p2')
    const p3 = await registerUser(env, 'cov_p3')

    for (const u of [owner, ctor, p2, p3]) {
      assert.equal((await u.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]) })).status, 200)
    }
    const roomId = (await owner.call({ op: 'create', title: 'Privacy Room' })).data.rooms[0].id

    const joinPeer = async (client, name) => {
      const inv = await owner.call({ op: 'invite', room: roomId, target: name })
      const tok = inv.data.rooms[0].pending[0].token
      return client.call({ op: 'accept', room: roomId, token: tok })
    }

    // 1 peer (shared) -> coverage must be 0
    await ctor.call({ op: 'share', enabled: true })
    await joinPeer(ctor, 'constructor')
    assert.equal((await owner.call({ op: 'state' })).data.rooms[0].coverage, 0)

    // 2 peers (both shared) -> coverage must be 0
    await p2.call({ op: 'share', enabled: true })
    await joinPeer(p2, 'cov_p2')
    assert.equal((await owner.call({ op: 'state' })).data.rooms[0].coverage, 0)

    // 3 peers, 1 not sharing -> coverage must still be 0
    await joinPeer(p3, 'cov_p3')
    assert.equal((await owner.call({ op: 'state' })).data.rooms[0].coverage, 0)

    // 3 peers, all 100% sharing -> coverage is 3
    await p3.call({ op: 'share', enabled: true })
    assert.equal((await owner.call({ op: 'state' })).data.rooms[0].coverage, 3)

    // Trial privacy: owner sees hz/count/heard; peers do NOT receive hz/count/heard
    const tr = await owner.call({ op: 'trial', room: roomId })
    assert.equal(tr.status, 200)
    const ownerTrial = tr.data.rooms[0].trial
    assert.equal(ownerTrial.hz, 800)
    assert.equal(ownerTrial.count, 0)
    assert.equal(ownerTrial.heard, false)

    const p2State = await p2.call({ op: 'state' })
    const p2Trial = p2State.data.rooms[0].trial
    assert.equal(Object.hasOwn(p2Trial, 'hz'), false)
    assert.equal(Object.hasOwn(p2Trial, 'count'), false)
    assert.equal(Object.hasOwn(p2Trial, 'heard'), false)
    assert.equal(p2Trial.replied, false)

    // Username 'constructor' replying must not break prototype checks or flip others' replied flag
    const ctorReply = await ctor.call({ op: 'reply', room: roomId, trial: ownerTrial.id, heard: true })
    assert.equal(ctorReply.status, 200)
    assert.equal(ctorReply.data.rooms[0].trial.replied, true)
    assert.equal(Object.hasOwn(ctorReply.data.rooms[0].trial, 'hz'), false)

    assert.equal((await p2.call({ op: 'state' })).data.rooms[0].trial.replied, false)
    const ownerAfter = (await owner.call({ op: 'state' })).data.rooms[0].trial
    assert.equal(ownerAfter.hz, 800)
    assert.equal(ownerAfter.count, 1)
    assert.equal(ownerAfter.heard, true)
  } finally {
    await env.close()
  }
})

test('auth rate limit 8/min/user and max 20 owned rooms', async () => {
  const env = await startTestServer()
  try {
    const user = await registerUser(env, 'limit_owner')

    // 7 more failed logins reach 8/min for this user; 9th must return 429
    for (let i = 0; i < 7; i++) {
      assert.equal(
        (await env.client().call({ op: 'login', name: 'limit_owner', password: 'wrong_password_1' })).status,
        401
      )
    }
    assert.equal(
      (await env.client().call({ op: 'login', name: 'limit_owner', password: 'wrong_password_1' })).status,
      429
    )

    // Max 20 owned rooms -> 21st returns 409
    for (let i = 1; i <= 20; i++) {
      const res = await user.call({ op: 'create', title: `Phòng ${i}` })
      assert.equal(res.status, 200)
    }
    const over = await user.call({ op: 'create', title: 'Phòng 21' })
    assert.equal(over.status, 409)
  } finally {
    await env.close()
  }
})

test('static Figma assets serve safely with proper Content-Type and block traversal', async () => {
  const env = await startTestServer()
  try {
    const svg = await fetch(`${env.baseUrl}/assets/logo-sona.svg`)
    assert.equal(svg.status, 200)
    assert.match(svg.headers.get('content-type') || '', /^image\/svg\+xml/)
    assert.equal(svg.headers.get('cache-control'), 'public, max-age=86400')
    assert.equal(svg.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(svg.headers.get('permissions-policy'), 'microphone=()')

    const font = await fetch(`${env.baseUrl}/assets/fonts/be-vietnam-pro-400-normal-vietnamese.woff2?v=1`)
    assert.equal(font.status, 200)
    assert.equal(font.headers.get('content-type'), 'font/woff2')

    const traversal = await fetch(`${env.baseUrl}/assets/../server.mjs`)
    assert.equal(traversal.status, 404)

    for (const logo of ['sona-logo-dark.svg', 'sona-logo-light.svg', 'sona-logo-icon.svg']) {
      const res = await fetch(`${env.baseUrl}/assets/${logo}`)
      assert.equal(res.status, 200, `Expected 200 for /assets/${logo}`)
      assert.match(res.headers.get('content-type') || '', /^image\/svg\+xml/)
    }
  } finally {
    await env.close()
  }
})

function makeLevelEvents(toneLevels) {
  const freqs = [800, 1200, 1800, 2400]
  const events = []
  freqs.forEach((hz, idx) => {
    for (let i = 0; i < 5; i++) {
      const level = toneLevels[idx][i]
      events.push({ hz, heard: level > 0, level })
    }
  })
  events.push({ hz: 0, heard: false, level: 0 }, { hz: 0, heard: false, level: 0 })
  return events
}

test('4-level measure breaks [5,5,5,5] room tie without leaking peer loudness', async () => {
  const env = await startTestServer()
  try {
    const owner = await registerUser(env, 'loud_owner')
    const p1 = await registerUser(env, 'loud_p1')
    const p2 = await registerUser(env, 'loud_p2')
    const p3 = await registerUser(env, 'loud_p3')

    const ownerEvents = makeLevelEvents([
      [3, 3, 3, 3, 3], // 15 (800 Hz)
      [3, 3, 3, 3, 2], // 14 (1200 Hz)
      [2, 2, 2, 2, 2], // 10
      [2, 2, 2, 2, 2]  // 10
    ])
    const mOwner = await owner.call({ op: 'measure', events: ownerEvents })
    assert.equal(mOwner.status, 200)
    assert.deepEqual(mOwner.data.profile.scores, [5, 5, 5, 5])
    assert.deepEqual(mOwner.data.profile.loudness, [15, 14, 10, 10])
    assert.equal(mOwner.data.profile.tone, 800)

    const peerLoudness = [
      [[3, 3, 3, 3, 2], [1, 1, 1, 1, 1], [2, 2, 2, 2, 2], [2, 2, 2, 2, 2]], // 14, 5, 10, 10
      [[3, 3, 3, 3, 3], [1, 1, 1, 1, 2], [2, 2, 2, 2, 2], [2, 2, 2, 2, 2]], // 15, 6, 10, 10
      [[3, 3, 3, 2, 2], [1, 1, 1, 1, 1], [2, 2, 2, 2, 2], [2, 2, 2, 2, 2]]  // 13, 5, 10, 10
    ]
    const peers = [[p1, 'loud_p1'], [p2, 'loud_p2'], [p3, 'loud_p3']]
    const roomId = (await owner.call({ op: 'create', title: 'Loudness Room' })).data.rooms[0].id
    for (let i = 0; i < peers.length; i++) {
      const [client, name] = peers[i]
      assert.equal((await client.call({ op: 'measure', events: makeLevelEvents(peerLoudness[i]) })).status, 200)
      assert.equal((await client.call({ op: 'share', enabled: true })).status, 200)
      const inv = await owner.call({ op: 'invite', room: roomId, target: name })
      const tok = inv.data.rooms[0].pending[0].token
      assert.equal((await client.call({ op: 'accept', room: roomId, token: tok })).status, 200)
    }

    const st = await owner.call({ op: 'state' })
    const room = st.data.rooms[0]
    assert.equal(room.recommendationStatus, 'suggest')
    assert.equal(room.recommendation, 1200)
    assert.equal(JSON.stringify(room).includes('14,5,10,10'), false)
    assert.equal(JSON.stringify(room).includes('loudness'), false)
  } finally {
    await env.close()
  }
})

test('room trial supports 4-level replies, rejects invalid levels, and keeps peer summary private', async () => {
  const env = await startTestServer()
  try {
    const owner = await registerUser(env, 'tr_owner')
    const p1 = await registerUser(env, 'tr_p1')
    const p2 = await registerUser(env, 'tr_p2')
    const p3 = await registerUser(env, 'tr_p3')
    const p4 = await registerUser(env, 'tr_p4')

    assert.equal((await owner.call({ op: 'measure', events: makeEvents([5, 4, 0, 0]) })).status, 200)
    const roomId = (await owner.call({ op: 'create', title: 'Trial 4L' })).data.rooms[0].id
    for (const [client, name] of [[p1, 'tr_p1'], [p2, 'tr_p2'], [p3, 'tr_p3'], [p4, 'tr_p4']]) {
      const inv = await owner.call({ op: 'invite', room: roomId, target: name })
      const tok = inv.data.rooms[0].pending[0].token
      assert.equal((await client.call({ op: 'accept', room: roomId, token: tok })).status, 200)
    }

    const started = await owner.call({ op: 'trial', room: roomId })
    assert.equal(started.status, 200)
    const trialId = started.data.rooms[0].trial.id
    assert.deepEqual(started.data.rooms[0].trial.levels, [0, 0, 0, 0])
    assert.equal(started.data.rooms[0].trial.maxLevel, 0)

    // Invalid level values or heard/level mismatch must return 400
    assert.equal((await p1.call({ op: 'reply', room: roomId, trial: trialId, heard: true, level: 4 })).status, 400)
    assert.equal((await p1.call({ op: 'reply', room: roomId, trial: trialId, heard: false, level: 1 })).status, 400)
    assert.equal((await p1.call({ op: 'reply', room: roomId, trial: trialId, heard: true, level: -1 })).status, 400)

    // Mix 4-level replies (3, 1, 0) + legacy boolean reply (heard: true -> level 2)
    assert.equal((await p1.call({ op: 'reply', room: roomId, trial: trialId, heard: true, level: 3 })).status, 200)
    assert.equal((await p2.call({ op: 'reply', room: roomId, trial: trialId, heard: true, level: 1 })).status, 200)
    assert.equal((await p3.call({ op: 'reply', room: roomId, trial: trialId, heard: false, level: 0 })).status, 200)
    const legacyReply = await p4.call({ op: 'reply', room: roomId, trial: trialId, heard: true })
    assert.equal(legacyReply.status, 200)

    // Peer must NOT see hz, count, heard, levels, or maxLevel
    const peerTrial = legacyReply.data.rooms[0].trial
    assert.equal(peerTrial.replied, true)
    assert.equal(Object.hasOwn(peerTrial, 'hz'), false)
    assert.equal(Object.hasOwn(peerTrial, 'count'), false)
    assert.equal(Object.hasOwn(peerTrial, 'heard'), false)
    assert.equal(Object.hasOwn(peerTrial, 'levels'), false)
    assert.equal(Object.hasOwn(peerTrial, 'maxLevel'), false)

    // Sender sees aggregate counts without identities
    const ownerTrial = (await owner.call({ op: 'state' })).data.rooms[0].trial
    assert.equal(ownerTrial.count, 4)
    assert.equal(ownerTrial.heard, true)
    assert.deepEqual(ownerTrial.levels, [1, 1, 1, 1])
    assert.equal(ownerTrial.maxLevel, 3)
  } finally {
    await env.close()
  }
})
