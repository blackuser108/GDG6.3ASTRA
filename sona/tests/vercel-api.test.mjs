import test from 'node:test'
import assert from 'node:assert/strict'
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

function createClient(handler) {
  let cookie = ''
  return {
    get cookie() { return cookie },
    async post(body, extraHeaders = {}) {
      const headers = {
        origin,
        host: 'sona-v3.vercel.app',
        'x-forwarded-proto': 'https',
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
        ...extraHeaders
      }
      const req = new Request(`${origin}/api`, {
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
