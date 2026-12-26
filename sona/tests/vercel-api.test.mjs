import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createApiHandler, createMemoryStore } from '../../api/index.mjs'

const origin = 'https://sona-v3.vercel.app'

function makeEvents(counts) {
  const freqs = [800, 1200, 1800, 2400]
  const events = [{ hz: 0, heard: false }, { hz: 0, heard: false }]
  freqs.forEach((hz, i) => {
    for (let k = 0; k < 5; k++) events.push({ hz, heard: k < counts[i] })
  })
  return events
}

const ENV_KEYS = [
  'VERCEL',
  'ALLOWED_HOSTS',
  'VERCEL_BRANCH_URL',
  'VERCEL_PROJECT_PRODUCTION_URL',
  'VERCEL_URL'
]

async function withEnv(overrides, fn) {
  const saved = {}
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key]
    if (Object.hasOwn(overrides, key)) {
      if (overrides[key] === undefined) delete process.env[key]
      else process.env[key] = overrides[key]
    }
  }
  try {
    return await fn()
  } finally {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key]
      else process.env[key] = saved[key]
    }
  }
}

function assertSecurityHeaders(headers, label) {
  assert.equal(headers.get('cache-control'), 'no-store', `${label}: Cache-Control`)
  assert.ok(headers.get('content-security-policy'), `${label}: Content-Security-Policy`)
  assert.equal(headers.get('x-content-type-options'), 'nosniff', `${label}: X-Content-Type-Options`)
  assert.equal(headers.get('referrer-policy'), 'no-referrer', `${label}: Referrer-Policy`)
  assert.equal(headers.get('permissions-policy'), 'microphone=()', `${label}: Permissions-Policy`)
}

function createClient(handler, opts = {}) {
  const baseOrigin = opts.origin || origin
  const host = opts.host || new URL(baseOrigin).host
  const proto = opts.proto || new URL(baseOrigin).protocol.replace(':', '')
  let cookie = ''
  return {
    get cookie() { return cookie },
    async post(body, extraHeaders = {}, pathname = '/api') {
      const headers = {
        origin: baseOrigin,
        host,
        'x-forwarded-proto': proto,
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
        ...extraHeaders
      }
      const req = new Request(`${baseOrigin}${pathname}`, {
        method: 'POST',
        headers,
        body: typeof body === 'string' ? body : JSON.stringify(body)
      })
      const res = await handler.POST(req)
      const setCookie = res.headers.get('set-cookie')
      if (setCookie) {
        if (setCookie.includes('Max-Age=0')) cookie = ''
        else cookie = setCookie.split(';')[0]
      }
      const json = await res.json()
      return { status: res.status, headers: res.headers, json }
    }
  }
}

test('GET handles favicon 204 and rejects direct GET /api', async () => {
  const handler = createApiHandler(createMemoryStore())
  const fav = handler.GET(new Request(`${origin}/api/index?favicon=1`))
  assert.equal(fav.status, 204)
  assert.equal(fav.headers.get('cache-control'), 'no-store')

  const apiGet = handler.GET(new Request(`${origin}/api`))
  assert.equal(apiGet.status, 404)
  assert.equal((await apiGet.json()).error, 'Đường dẫn không hợp lệ.')
})

test('Origin guard, HTTPS Secure cookie, prototype-key safety, and rate limit', async () => {
  let now = 1_700_000_000_000
  const handler = createApiHandler(createMemoryStore(), () => now)
  const badOrigin = await handler.POST(
    new Request(`${origin}/api`, {
      method: 'POST',
      headers: {
        origin: 'https://evil.example',
        host: 'sona-v3.vercel.app',
        'x-forwarded-proto': 'https',
        'content-type': 'application/json'
      },
      body: JSON.stringify({ op: 'state' })
    })
  )
  assert.equal(badOrigin.status, 403)

  const c = createClient(handler)
  const reg = await c.post({ op: 'register', name: 'constructor', password: 'password123456' })
  assert.equal(reg.status, 200)
  assert.equal(reg.json.name, 'constructor')
  assert.match(reg.headers.get('set-cookie') || '', /;\s*Secure/)
  assert.match(reg.headers.get('set-cookie') || '', /HttpOnly/)
  assert.match(reg.headers.get('set-cookie') || '', /SameSite=Strict/)

  const st = await c.post({ op: 'state' })
  assert.equal(st.status, 200)
  assert.equal(st.json.me, 'constructor')

  for (let i = 0; i < 7; i++) {
    const fail = await createClient(handler).post({ op: 'login', name: 'constructor', password: 'wrongpassword1' })
    assert.equal(fail.status, 401)
  }
  const limited = await createClient(handler).post({ op: 'login', name: 'constructor', password: 'wrongpassword1' })
  assert.equal(limited.status, 429)
})

test('Full 4-user room recommendation, privacy, alarm lifecycle, and CAS retry', async () => {
  let now = 1_700_000_000_000
  const baseStore = createMemoryStore()
  let injectedConflicts = 1
  const flakyStore = {
    load: () => baseStore.load(),
    async save(data, etag) {
      if (injectedConflicts > 0 && etag !== null) {
        injectedConflicts--
        throw Object.assign(new Error('Simulated conflict'), { code: 'CONFLICT' })
      }
      return baseStore.save(data, etag)
    }
  }
  const handler = createApiHandler(flakyStore, () => now)

  const [an, binh, chi, dung] = [createClient(handler), createClient(handler), createClient(handler), createClient(handler)]
  for (const [client, name, scores] of [
    [an, 'an_v3', [5, 5, 0, 0]],
    [binh, 'binh_v3', [5, 0, 0, 0]],
    [chi, 'chi_v3', [5, 0, 0, 0]],
    [dung, 'dung_v3', [5, 0, 0, 0]]
  ]) {
    assert.equal((await client.post({ op: 'register', name, password: 'password123456' })).status, 200)
    assert.equal((await client.post({ op: 'measure', events: makeEvents(scores) })).status, 200)
    assert.equal((await client.post({ op: 'share', enabled: true })).status, 200)
  }
  assert.equal(injectedConflicts, 0, 'CAS retry should have recovered from simulated conflict')

  const created = await an.post({ op: 'create', title: 'P304' })
  assert.equal(created.status, 200)
  const roomId = created.json.rooms[0].id
  assert.equal(created.json.rooms[0].recommendationStatus, 'solo')

  for (const [peer, name] of [[binh, 'binh_v3'], [chi, 'chi_v3'], [dung, 'dung_v3']]) {
    const inv = await an.post({ op: 'invite', room: roomId, target: name })
    assert.equal(inv.status, 200)
    const st = await peer.post({ op: 'state' })
    const token = st.json.invites[0].token
    assert.equal((await peer.post({ op: 'accept', room: roomId, token })).status, 200)
  }

  const anState = await an.post({ op: 'state' })
  const room = anState.json.rooms[0]
  assert.equal(room.coverage, 3)
  assert.equal(room.recommendationStatus, 'suggest')
  assert.equal(room.recommendation, 1200)
  assert.equal(JSON.stringify(room).includes('[5,0,0,0]'), false, 'must never expose peer scores')

  const due = now + 5000
  const armed = await an.post({ op: 'arm', due, hz: 1200, room: roomId, rev: room.rev })
  assert.equal(armed.status, 200)
  assert.equal(armed.json.alarm.phase, 'armed')
  assert.equal(armed.json.alarm.hz, 1200)

  const blockedLogout = await an.post({ op: 'logout' })
  assert.equal(blockedLogout.status, 409)

  now = due + 1000
  const started = await an.post({ op: 'start', alarm: armed.json.alarm.id })
  assert.equal(started.status, 200)
  assert.equal(started.json.alarm.phase, 'ringing')

  now = due + 4000
  const acked = await an.post({ op: 'ack', alarm: armed.json.alarm.id })
  assert.equal(acked.status, 200)
  assert.equal(acked.json.alarm.phase, 'ack')
  assert.equal(acked.json.alarm.endedAt, now)

  const out = await an.post({ op: 'logout' })
  assert.equal(out.status, 200)
  assert.match(out.headers.get('set-cookie') || '', /Max-Age=0/)
})

test('allowedHosts allowlist, VERCEL fail-closed, forced Secure cookie, and bad POST pathname headers', async () => {
  await withEnv(
    {
      VERCEL: undefined,
      ALLOWED_HOSTS: undefined,
      VERCEL_BRANCH_URL: 'branch-preview.vercel.app',
      VERCEL_PROJECT_PRODUCTION_URL: undefined,
      VERCEL_URL: undefined
    },
    async () => {
      const handler = createApiHandler(createMemoryStore())
      const allowed = createClient(handler, { origin: 'https://branch-preview.vercel.app' })
      assert.equal((await allowed.post({ op: 'state' })).status, 401)

      const blocked = createClient(handler, { origin: 'https://evil-preview.vercel.app' })
      assert.equal((await blocked.post({ op: 'state' })).status, 403)
    }
  )

  await withEnv(
    {
      VERCEL: '1',
      ALLOWED_HOSTS: undefined,
      VERCEL_BRANCH_URL: undefined,
      VERCEL_PROJECT_PRODUCTION_URL: undefined,
      VERCEL_URL: undefined
    },
    async () => {
      const handler = createApiHandler(createMemoryStore())
      const c = createClient(handler, { origin })
      assert.equal((await c.post({ op: 'state' })).status, 403)
    }
  )

  await withEnv(
    {
      VERCEL: '1',
      ALLOWED_HOSTS: undefined,
      VERCEL_BRANCH_URL: undefined,
      VERCEL_PROJECT_PRODUCTION_URL: 'sona-v3.vercel.app',
      VERCEL_URL: undefined
    },
    async () => {
      const handler = createApiHandler(createMemoryStore())
      // On Vercel, expected proto is forced to https and cookie must carry Secure even if x-forwarded-proto is http.
      const c = createClient(handler, { origin, proto: 'http' })
      const reg = await c.post({ op: 'register', name: 'sec_cookie_u', password: 'password123456' })
      assert.equal(reg.status, 200)
      assert.match(reg.headers.get('set-cookie') || '', /;\s*Secure/)
      assertSecurityHeaders(reg.headers, 'POST /api register')

      const badPath = await c.post({ op: 'state' }, {}, '/sona/domain.mjs')
      assert.equal(badPath.status, 404)
      assertSecurityHeaders(badPath.headers, 'POST /sona/domain.mjs')
    }
  )
})

test('getClientIp ignores spoofed x-forwarded-for outside Vercel', async () => {
  await withEnv(
    {
      VERCEL: undefined,
      ALLOWED_HOSTS: undefined,
      VERCEL_BRANCH_URL: undefined,
      VERCEL_PROJECT_PRODUCTION_URL: undefined,
      VERCEL_URL: undefined
    },
    async () => {
      let now = 1_700_000_000_000
      const handler = createApiHandler(createMemoryStore(), () => now)
      for (let i = 0; i < 30; i++) {
        const res = await createClient(handler).post(
          { op: 'login', name: `ip_user_${i}`, password: 'wrongpassword1' },
          { 'x-forwarded-for': `203.0.113.${i}` }
        )
        assert.equal(res.status, 401, `request ${i + 1} should hit 401 before IP cap`)
      }
      const limited = await createClient(handler).post(
        { op: 'login', name: 'ip_user_30', password: 'wrongpassword1' },
        { 'x-forwarded-for': '198.51.100.99' }
      )
      assert.equal(limited.status, 429)
    }
  )
})

test('streamed chunked body >= 16384 bytes returns 413 and non-numeric content-length returns 400', async () => {
  const handler = createApiHandler(createMemoryStore())
  const badCl = await handler.POST(
    new Request(`${origin}/api`, {
      method: 'POST',
      headers: {
        origin,
        host: 'sona-v3.vercel.app',
        'x-forwarded-proto': 'https',
        'content-type': 'application/json',
        'content-length': 'abc'
      },
      body: '{}'
    })
  )
  assert.equal(badCl.status, 400)
  assertSecurityHeaders(badCl.headers, 'invalid content-length')

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode('{"op":"state","pad":"'))
      controller.enqueue(encoder.encode('x'.repeat(10000)))
      controller.enqueue(encoder.encode('x'.repeat(7000) + '"}'))
      controller.close()
    }
  })
  const tooLarge = await handler.POST(
    new Request(`${origin}/api`, {
      method: 'POST',
      headers: {
        origin,
        host: 'sona-v3.vercel.app',
        'x-forwarded-proto': 'https',
        'content-type': 'application/json'
      },
      body: stream,
      duplex: 'half'
    })
  )
  assert.equal(tooLarge.status, 413)
  assertSecurityHeaders(tooLarge.headers, 'stream 413')
})

test('CAS conflict exceeding maxRetries returns 503', async () => {
  let saveCalls = 0
  const now = 1_700_000_000_000
  const sid = createHash('sha256').update('a'.repeat(64)).digest('hex')
  const seededStore = createMemoryStore({
    auth: {},
    sessions: {
      [sid]: { name: 'cas_user', expires: now + 60000 }
    },
    users: {},
    rooms: [],
    attempts: {}
  })
  const alwaysConflictStore = {
    load: () => seededStore.load(),
    async save() {
      saveCalls++
      throw Object.assign(new Error('Always conflict'), { code: 'CONFLICT' })
    }
  }
  const seededHandler = createApiHandler(alwaysConflictStore, () => now)
  const res = await seededHandler.POST(
    new Request(`${origin}/api`, {
      method: 'POST',
      headers: {
        origin,
        host: 'sona-v3.vercel.app',
        'x-forwarded-proto': 'https',
        'content-type': 'application/json',
        cookie: 'sona=' + 'a'.repeat(64)
      },
      body: JSON.stringify({ op: 'create', title: 'Conflict Room' })
    })
  )
  assert.equal(saveCalls, 10)
  assert.equal(res.status, 503)
  assertSecurityHeaders(res.headers, 'CAS 503')
})

test('measure while alarm active 409, coverage 0 when incomplete, trial hides hz, and array trial.answers normalizes safely', async () => {
  const now = 1_700_000_000_000
  const tokA = 'a'.repeat(64)
  const tokB = 'b'.repeat(64)
  const sidA = createHash('sha256').update(tokA).digest('hex')
  const sidB = createHash('sha256').update(tokB).digest('hex')

  const store = createMemoryStore({
    auth: {
      norm_a: { salt: 's', hash: '00' },
      norm_b: { salt: 's', hash: '00' },
      norm_c: { salt: 's', hash: '00' },
      norm_d: { salt: 's', hash: '00' }
    },
    sessions: {
      [sidA]: { name: 'norm_a', expires: now + 3600000 },
      [sidB]: { name: 'norm_b', expires: now + 3600000 }
    },
    users: {
      norm_a: {
        profile: { scores: [5, 4, 0, 0], tone: 800, share: true, protocol: 1, at: now, device: sidA, gain: 0.025 }
      },
      norm_b: {
        profile: { scores: [5, 4, 0, 0], tone: 800, share: true, protocol: 1, at: now, device: sidB, gain: 0.025 }
      },
      norm_c: {
        profile: { scores: [5, 4, 0, 0], tone: 800, share: false, protocol: 1, at: now, device: 'x', gain: 0.025 }
      }
    },
    rooms: [
      {
        id: 'room_norm',
        title: 'Norm Room',
        owner: 'norm_a',
        people: ['norm_a', 'norm_b', 'norm_c', 'norm_d'],
        invites: [],
        rev: 1,
        trial: {
          id: 'trial_norm',
          by: 'norm_a',
          hz: 800,
          expires: now + 120000,
          answers: ['unexpected-array-entry']
        }
      }
    ],
    attempts: {}
  })
  const handler = createApiHandler(store, () => now)

  const postAs = async (tok, body) => {
    const res = await handler.POST(
      new Request(`${origin}/api`, {
        method: 'POST',
        headers: {
          origin,
          host: 'sona-v3.vercel.app',
          'x-forwarded-proto': 'https',
          'content-type': 'application/json',
          cookie: `sona=${tok}`
        },
        body: JSON.stringify(body)
      })
    )
    return { status: res.status, json: await res.json() }
  }

  // Coverage must be 0 when peers are incomplete, owner sees trial.hz, array answers normalized to empty map
  const stA = await postAs(tokA, { op: 'state' })
  assert.equal(stA.status, 200)
  assert.equal(stA.json.rooms[0].coverage, 0)
  assert.equal(stA.json.rooms[0].trial.hz, 800)
  assert.equal(stA.json.rooms[0].trial.count, 0)
  assert.equal(stA.json.rooms[0].trial.heard, false)

  // Peer does not receive hz/count/heard and can reply after array normalization
  const stB = await postAs(tokB, { op: 'state' })
  assert.equal(stB.status, 200)
  assert.equal(Object.hasOwn(stB.json.rooms[0].trial, 'hz'), false)
  assert.equal(Object.hasOwn(stB.json.rooms[0].trial, 'count'), false)
  assert.equal(stB.json.rooms[0].trial.replied, false)

  const replyB = await postAs(tokB, { op: 'reply', room: 'room_norm', trial: 'trial_norm', heard: true })
  assert.equal(replyB.status, 200)
  assert.equal(replyB.json.rooms[0].trial.replied, true)
  assert.equal(Object.hasOwn(replyB.json.rooms[0].trial, 'hz'), false)

  const stAAfter = await postAs(tokA, { op: 'state' })
  assert.equal(stAAfter.json.rooms[0].trial.count, 1)
  assert.equal(stAAfter.json.rooms[0].trial.heard, true)

  // Arm alarm then verify measure returns 409
  const armed = await postAs(tokA, { op: 'arm', due: now + 60000, hz: 800 })
  assert.equal(armed.status, 200)
  const remeasure = await postAs(tokA, { op: 'measure', events: makeEvents([0, 5, 5, 0]) })
  assert.equal(remeasure.status, 409)
})
