import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'

import * as domain from '../../domain.mjs'
import { create } from '../../server.mjs'
import { hzMapToArray, arrayToHzMap, buildMeasureEvents } from './adapter.mjs'
import {
  FIXTURE_NOTICE,
  CATEGORIES,
  CASE_CLASSIFICATION,
  DEMO_PROFILES_HZ,
  ADAPTED_CASES,
  SYNTHETIC_CASES
} from './fixtures.mjs'

function httpRequest({ port, method = 'POST', path = '/api', headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers }, res => {
      let raw = ''
      res.setEncoding('utf8')
      res.on('data', chunk => { raw += chunk })
      res.on('end', () => {
        let json = null
        try { json = JSON.parse(raw) } catch {}
        resolve({ status: res.statusCode, headers: res.headers, raw, json })
      })
    })
    req.on('error', reject)
    if (body !== undefined) req.write(body)
    req.end()
  })
}

async function startTestServer(initialNow = 1_760_000_000_000) {
  let now = initialNow
  const server = create(':memory:', () => now)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const host = `127.0.0.1:${port}`

  function client() {
    let cookie = ''
    return {
      async api(payload) {
        const res = await httpRequest({
          port,
          method: 'POST',
          path: '/api',
          headers: {
            host,
            origin: `http://${host}`,
            'content-type': 'application/json',
            ...(cookie ? { cookie } : {})
          },
          body: JSON.stringify(payload)
        })
        const setCookie = res.headers['set-cookie']
        if (setCookie) {
          const first = Array.isArray(setCookie) ? setCookie[0] : setCookie
          const match = first.match(/sona=[a-f0-9]{64}/)
          if (match) cookie = match[0]
        }
        return res
      }
    }
  }

  return {
    port,
    host,
    client,
    getNow: () => now,
    setNow: ts => { now = ts },
    close: () => new Promise(resolve => server.close(resolve))
  }
}

async function inviteAndAccept(ownerClient, peerClient, roomId, targetName) {
  const inv = await ownerClient.api({ op: 'invite', room: roomId, target: targetName })
  assert.equal(inv.status, 200)
  const token = inv.json.rooms.find(r => r.id === roomId).pending.find(i => i.name === targetName).token
  const acc = await peerClient.api({ op: 'accept', room: roomId, token })
  assert.equal(acc.status, 200)
}

describe('1. Adapter (T-003 Hz map <-> 4-element array & 22-event builder)', () => {
  test('round-trips valid maps and arrays bidirectionally', () => {
    const mapNumeric = { 800: 5, 1200: 4, 1800: 2, 2400: 3 }
    const arr = hzMapToArray(mapNumeric)
    assert.deepEqual(arr, [5, 4, 2, 3])
    assert.deepEqual(arrayToHzMap(arr), { '800': 5, '1200': 4, '1800': 2, '2400': 3 })

    assert.deepEqual(hzMapToArray({ '800': 0, '1200': 0, '1800': 0, '2400': 0 }), [0, 0, 0, 0])
    assert.deepEqual(hzMapToArray({ '800': 5, '1200': 5, '1800': 5, '2400': 5 }), [5, 5, 5, 5])
  })

  test('rejects missing keys, extra keys, wrong types, and out-of-range values', () => {
    const badMaps = [
      null,
      undefined,
      '800:5',
      [5, 4, 2, 3],
      { 800: 5, 1200: 4, 1800: 2 },
      { 800: 5, 1200: 4, 1800: 2, 2400: 3, 1000: 1 },
      { 800: 5, 1200: 4, 1800: 2, 2400: 3, NORMAL: 5 },
      { 800: '5', 1200: 4, 1800: 2, 2400: 3 },
      { 800: true, 1200: 4, 1800: 2, 2400: 3 },
      { 800: null, 1200: 4, 1800: 2, 2400: 3 },
      { 800: Number.NaN, 1200: 4, 1800: 2, 2400: 3 },
      { 800: 4.5, 1200: 4, 1800: 2, 2400: 3 },
      { 800: -1, 1200: 4, 1800: 2, 2400: 3 },
      { 800: 6, 1200: 4, 1800: 2, 2400: 3 }
    ]
    for (const input of badMaps) {
      assert.throws(() => hzMapToArray(input), TypeError)
    }

    const sparse = [5, 4, , 3]
    const badArrays = [
      null,
      { 800: 5, 1200: 4, 1800: 2, 2400: 3 },
      [5, 4, 2],
      [5, 4, 2, 3, 1],
      sparse,
      ['5', 4, 2, 3],
      [5, 4.2, 2, 3],
      [5, -1, 2, 3],
      [5, 6, 2, 3]
    ]
    for (const input of badArrays) {
      assert.throws(() => arrayToHzMap(input), TypeError)
    }
  })

  test('buildMeasureEvents creates 22 valid events (4x5 tones + 2x0 silent)', () => {
    const ev0 = buildMeasureEvents(DEMO_PROFILES_HZ.P1.scores, 0)
    assert.equal(ev0.length, 22)
    assert.equal(ev0.filter(e => e.hz === 0).length, 2)
    assert.equal(ev0.filter(e => e.hz === 0 && e.heard).length, 0)
    assert.deepEqual(domain.profile(ev0), [5, 4, 2, 3])

    const ev1 = buildMeasureEvents([5, 4, 2, 3], 1)
    assert.equal(ev1.filter(e => e.hz === 0 && e.heard).length, 1)
    assert.deepEqual(domain.profile(ev1), [5, 4, 2, 3])

    const ev2 = buildMeasureEvents([5, 4, 2, 3], 2)
    assert.equal(ev2.filter(e => e.hz === 0 && e.heard).length, 2)

    assert.throws(() => buildMeasureEvents([5, 4, 2, 3], -1), TypeError)
    assert.throws(() => buildMeasureEvents([5, 4, 2, 3], 3), TypeError)
    assert.throws(() => buildMeasureEvents([5, 4, 2, 3], 1.5), TypeError)
  })
})

describe('2. domain.profile(events) — 22-trial protocol & anti-guessing', () => {
  test('accepts 22 events with 0 or 1 silent heard (including all-zero tone scores)', () => {
    assert.deepEqual(domain.profile(buildMeasureEvents([5, 4, 2, 3], 0)), [5, 4, 2, 3])
    assert.deepEqual(domain.profile(buildMeasureEvents([5, 4, 2, 3], 1)), [5, 4, 2, 3])
    assert.deepEqual(domain.profile(buildMeasureEvents([0, 0, 0, 0], 0)), [0, 0, 0, 0])
  })

  test('rejects 2 silent trials marked heard with HTTP 400', () => {
    assert.throws(
      () => domain.profile(buildMeasureEvents([5, 4, 2, 3], 2)),
      err => err.status === 400
    )
  })

  test('rejects wrong event count, wrong per-frequency distribution, bad hz or heard type with 400', () => {
    const valid = buildMeasureEvents([5, 4, 2, 3], 0)
    assert.throws(() => domain.profile(valid.slice(0, 21)), err => err.status === 400)
    assert.throws(() => domain.profile([...valid, { hz: 800, heard: true }]), err => err.status === 400)
    assert.throws(() => domain.profile(valid.filter(e => e.hz !== 0)), err => err.status === 400)

    const skewed = valid.map((e, i) => (i === 5 ? { hz: 800, heard: false } : e))
    assert.throws(() => domain.profile(skewed), err => err.status === 400)

    const badHz = valid.map((e, i) => (i === 0 ? { hz: 1000, heard: true } : e))
    assert.throws(() => domain.profile(badHz), err => err.status === 400)

    const badHeard = valid.map((e, i) => (i === 0 ? { hz: 800, heard: 1 } : e))
    assert.throws(() => domain.profile(badHeard), err => err.status === 400)

    const badEntry = valid.map((e, i) => (i === 0 ? null : e))
    assert.throws(() => domain.profile(badEntry), err => err.status === 400)

    assert.throws(() => domain.profile(null), err => err.status === 400)
  })
})

describe('3. domain.eligible(scores) — >=4/5 filter & strict boundary validation', () => {
  test('returns tones scoring >= 4/5 in canonical order', () => {
    assert.deepEqual(domain.eligible([5, 4, 3, 0]), [800, 1200])
    assert.deepEqual(domain.eligible([3, 3, 3, 3]), [])
    assert.deepEqual(domain.eligible([4, 4, 4, 4]), [800, 1200, 1800, 2400])
  })

  test('returns empty array for malformed or out-of-range score inputs (locked contract)', () => {
    assert.equal(typeof domain.validScores, 'function', 'Locked contract requires validScores export')
    const invalidInputs = [
      null,
      undefined,
      [5, 5],
      [5, 5, 5, 5, 5],
      [6, 0, 0, 0],
      [4.5, 0, 0, 0],
      ['5', 0, 0, 0],
      [true, 0, 0, 0]
    ]
    for (const bad of invalidInputs) {
      assert.deepEqual(domain.eligible(bad), [], `Expected [] for invalid input ${JSON.stringify(bad)}`)
    }
  })
})

describe('4. domain.phase(alarm, now) — deterministic alarm state machine', () => {
  const due = 1_760_000_060_000

  test('transitions idle -> armed -> due -> missed (+15s) / ringing -> unanswered (+60s)', () => {
    assert.equal(domain.phase(null, due), 'idle')
    assert.equal(domain.phase(undefined, due), 'idle')

    const armed = { due }
    assert.equal(domain.phase(armed, due - 1), 'armed')
    assert.equal(domain.phase(armed, due), 'due')
    assert.equal(domain.phase(armed, due + 14_999), 'due')
    assert.equal(domain.phase(armed, due + 15_000), 'missed')
    assert.equal(domain.phase(armed, due + 60_000), 'missed')

    const ringing = { due, started: due + 5_000 }
    assert.equal(domain.phase(ringing, due + 5_000), 'ringing')
    assert.equal(domain.phase(ringing, due + 59_999), 'ringing')
    assert.equal(domain.phase(ringing, due + 60_000), 'unanswered')
  })

  test('never reverts a terminal result regardless of clock timestamp', () => {
    for (const result of ['ack', 'cancelled', 'blocked', 'missed', 'unanswered']) {
      const alarm = { due, started: due + 1000, result }
      assert.equal(domain.phase(alarm, due - 10_000), result)
      assert.equal(domain.phase(alarm, due + 5_000), result)
      assert.equal(domain.phase(alarm, due + 120_000), result)
    }
  })
})

describe('5. 25-case classification matrix from 5d259d8 (fixture metadata)', () => {
  test('covers all 25 exact case IDs from 5d259d8 with valid categories and fixture notice', () => {
    assert.match(FIXTURE_NOTICE, /GIẢ LẬP/i)
    assert.equal(CASE_CLASSIFICATION.length, 25)

    const expectedIds = [
      'Đ1', 'Đ2', 'Đ4', 'Đ3', 'Đ5',
      '5', '6', '7', '8', '9', '10',
      'G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10',
      'H1', 'H2', 'H3', 'H4'
    ]
    const actualIds = CASE_CLASSIFICATION.map(c => c.id)
    assert.deepEqual(new Set(actualIds), new Set(expectedIds))
    assert.equal(new Set(actualIds).size, 25)

    for (const item of CASE_CLASSIFICATION) {
      assert.ok(CATEGORIES.includes(item.category), `Invalid category for ${item.id}: ${item.category}`)
      assert.ok(item.note.length > 0, `Missing note for ${item.id}`)
    }

    const g8 = CASE_CLASSIFICATION.find(c => c.id === 'G8')
    assert.equal(g8.category, 'khác chính sách')
    assert.match(g8.v3LockedExpected, /incomplete/i)

    const g10 = CASE_CLASSIFICATION.find(c => c.id === 'G10')
    assert.equal(g10.category, 'khác chính sách')
    assert.match(g10.v3LockedExpected, /keep/i)
  })
})

describe('6. Locked room recommendation contract (domain.suggest & domain.recommendRoom)', () => {
  test('domain.suggest handles >=3 peers (keep, suggest, missing peer, no eligible, tie-break order)', () => {
    const p1 = hzMapToArray(DEMO_PROFILES_HZ.P1.scores)
    const p4 = hzMapToArray(DEMO_PROFILES_HZ.P4.scores)
    assert.equal(domain.suggest(p1, [], 800), null)
    assert.equal(domain.suggest(p1, [p4], 800), null)

    const g8 = ADAPTED_CASES.G8_MISSING_PROFILE_V3
    assert.equal(domain.suggest(hzMapToArray(g8.owner.scores), [...g8.peers.map(hzMapToArray), null], g8.owner.preferred), null)

    const g7 = ADAPTED_CASES.G7_NO_ELIGIBLE_V3
    assert.equal(domain.suggest(hzMapToArray(g7.owner.scores), g7.peers.map(hzMapToArray), g7.owner.preferred), null)

    const cases = [
      ADAPTED_CASES.G1,
      ADAPTED_CASES.G10_EQUAL_COST_V3,
      ADAPTED_CASES.H1_OWNER_SCORE_TIE_V3,
      SYNTHETIC_CASES.S1_SUGGEST_3_PEERS,
      SYNTHETIC_CASES.S2_TIE_PREFERRED_WINS,
      SYNTHETIC_CASES.S3_TIE_LOWER_HZ_WINS,
      SYNTHETIC_CASES.S4_FOUR_PEERS_REDUCTION,
      SYNTHETIC_CASES.S6_H2_NO_MINIMAX_IN_V3
    ]
    for (const c of cases) {
      assert.equal(
        domain.suggest(hzMapToArray(c.owner.scores), c.peers.map(hzMapToArray), c.owner.preferred),
        c.expected.recommendation,
        `${c.id} suggest mismatch`
      )
    }
  })

  test('domain.suggest MUST return null for 2 peers (locked >=3 peer privacy threshold: G2, S5)', () => {
    const p1 = hzMapToArray(DEMO_PROFILES_HZ.P1.scores)
    const p3 = hzMapToArray(DEMO_PROFILES_HZ.P3.scores)
    const p4 = hzMapToArray(DEMO_PROFILES_HZ.P4.scores)
    assert.equal(domain.suggest(p1, [p3, p4], 800), null, 'G2 (2 peers) must not suggest under V3 locked contract')

    const s5 = SYNTHETIC_CASES.S5_TWO_PEERS_BLOCKED
    assert.equal(
      domain.suggest(hzMapToArray(s5.owner.scores), s5.peers.map(hzMapToArray), s5.owner.preferred),
      null,
      'S5 (2 peers) must not suggest even when cost drops 10 -> 0'
    )
  })

  test('domain.recommendRoom returns locked status taxonomy (solo, insufficient, incomplete, keep, suggest)', () => {
    assert.equal(typeof domain.recommendRoom, 'function', 'Locked contract requires domain.recommendRoom export')

    const allCases = [
      ADAPTED_CASES.G6_SOLO,
      { id: 'G3-1peer', owner: DEMO_PROFILES_HZ.P1, peerCount: 1, peers: [DEMO_PROFILES_HZ.P4.scores], expected: { status: 'insufficient', recommendation: null } },
      ADAPTED_CASES.G2_UNDER_MIN_PEERS,
      SYNTHETIC_CASES.S5_TWO_PEERS_BLOCKED,
      ADAPTED_CASES.G8_MISSING_PROFILE_V3,
      ADAPTED_CASES.G7_NO_ELIGIBLE_V3,
      ADAPTED_CASES.G1,
      ADAPTED_CASES.G10_EQUAL_COST_V3,
      ADAPTED_CASES.H1_OWNER_SCORE_TIE_V3,
      SYNTHETIC_CASES.S1_SUGGEST_3_PEERS,
      SYNTHETIC_CASES.S2_TIE_PREFERRED_WINS,
      SYNTHETIC_CASES.S3_TIE_LOWER_HZ_WINS,
      SYNTHETIC_CASES.S4_FOUR_PEERS_REDUCTION,
      SYNTHETIC_CASES.S6_H2_NO_MINIMAX_IN_V3
    ]
    for (const c of allCases) {
      assert.deepEqual(
        domain.recommendRoom({
          ownerScores: hzMapToArray(c.owner.scores),
          preferred: c.owner.preferred,
          peerCount: c.peerCount,
          comparablePeerScores: c.peers.map(hzMapToArray)
        }),
        c.expected,
        `${c.id} recommendRoom mismatch`
      )
    }
  })
})

describe('7. Real HTTP /api contract (server.mjs on :memory: & ephemeral port)', () => {
  test('enforces Host and Origin guardrails', async () => {
    const srv = await startTestServer()
    try {
      const badHost = await httpRequest({
        port: srv.port,
        method: 'POST',
        path: '/api',
        headers: {
          host: 'evil.example:80',
          origin: `http://${srv.host}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify({ op: 'state' })
      })
      assert.equal(badHost.status, 403)

      const badOrigin = await httpRequest({
        port: srv.port,
        method: 'POST',
        path: '/api',
        headers: {
          host: srv.host,
          origin: 'http://evil.example',
          'content-type': 'application/json'
        },
        body: JSON.stringify({ op: 'state' })
      })
      assert.equal(badOrigin.status, 403)
    } finally {
      await srv.close()
    }
  })

  test('auth, measure retention/share-reset, room membership, privacy, rev stale 409, and alarm lifecycle', async () => {
    const srv = await startTestServer(1_760_000_000_000)
    try {
      const u1 = srv.client()
      const u2 = srv.client()
      const u3 = srv.client()
      const u4 = srv.client()
      const u5 = srv.client()
      const pw = 'sona_test_password_123'

      // 1) Register 5 accounts with isolated cookies + login checks
      for (const [cli, name] of [[u1, 'user_p1'], [u2, 'user_p2'], [u3, 'user_p3'], [u4, 'user_p4'], [u5, 'user_p5']]) {
        const reg = await cli.api({ op: 'register', name, password: pw })
        assert.equal(reg.status, 200)
        assert.equal(reg.json.name, name)
      }
      assert.equal((await u1.api({ op: 'register', name: 'user_p1', password: pw })).status, 409)
      assert.equal((await u1.api({ op: 'login', name: 'user_p1', password: 'wrong_password_123' })).status, 401)
      assert.equal((await u1.api({ op: 'login', name: 'user_p1', password: pw })).status, 200)

      // 2) Measure: keep old on 400 (2 silent) or 422 (<4/5); valid re-measure resets share=false
      const s1 = SYNTHETIC_CASES.S1_SUGGEST_3_PEERS
      const m1 = await u1.api({ op: 'measure', events: buildMeasureEvents(s1.owner.scores, 0) })
      assert.equal(m1.status, 200)
      assert.deepEqual(m1.json.profile.scores, [5, 4, 4, 2])
      assert.equal(m1.json.profile.tone, 800)
      assert.equal(m1.json.profile.share, false)

      assert.equal((await u1.api({ op: 'share', enabled: true })).json.profile.share, true)

      assert.equal((await u1.api({ op: 'measure', events: buildMeasureEvents([0, 5, 0, 0], 2) })).status, 400)
      let st = await u1.api({ op: 'state' })
      assert.deepEqual(st.json.profile.scores, [5, 4, 4, 2])
      assert.equal(st.json.profile.share, true)

      assert.equal((await u1.api({ op: 'measure', events: buildMeasureEvents([3, 2, 1, 3], 0) })).status, 422)
      st = await u1.api({ op: 'state' })
      assert.deepEqual(st.json.profile.scores, [5, 4, 4, 2])
      assert.equal(st.json.profile.share, true)

      const reMeasure = await u1.api({ op: 'measure', events: buildMeasureEvents(s1.owner.scores, 1) })
      assert.equal(reMeasure.status, 200)
      assert.equal(reMeasure.json.profile.share, false)

      // 3) Room with 3 consenting peers (u2, u3, u4) + declined u5
      assert.equal((await u2.api({ op: 'measure', events: buildMeasureEvents(s1.peers[0], 0) })).status, 200)
      assert.equal((await u2.api({ op: 'share', enabled: true })).status, 200)
      assert.equal((await u3.api({ op: 'measure', events: buildMeasureEvents(s1.peers[1], 0) })).status, 200)
      assert.equal((await u3.api({ op: 'share', enabled: true })).status, 200)
      assert.equal((await u4.api({ op: 'measure', events: buildMeasureEvents(s1.peers[2], 0) })).status, 200)
      assert.equal((await u4.api({ op: 'share', enabled: true })).status, 200)

      const created = await u1.api({ op: 'create', title: 'Phong 402' })
      assert.equal(created.status, 200)
      const roomId = created.json.rooms[0].id

      const inv5 = await u1.api({ op: 'invite', room: roomId, target: 'user_p5' })
      const token5 = inv5.json.rooms[0].pending.find(i => i.name === 'user_p5').token
      assert.equal((await u5.api({ op: 'decline', room: roomId, token: token5 })).status, 200)

      await inviteAndAccept(u1, u2, roomId, 'user_p2')
      await inviteAndAccept(u1, u3, roomId, 'user_p3')
      await inviteAndAccept(u1, u4, roomId, 'user_p4')

      // Check suggestion = 1200 and NO peer score / total leakage in JSON
      const stSuggest = await u1.api({ op: 'state' })
      const roomSuggest = stSuggest.json.rooms[0]
      assert.equal(roomSuggest.coverage, 3)
      assert.equal(roomSuggest.recommendation, 1200)
      assert.doesNotMatch(JSON.stringify(roomSuggest), /peerTotal|savedTotal|scores|missing/i)
      assert.equal(roomSuggest.peers, undefined)

      // 4) Stale rev rejected with 409 when room changes
      const staleRev = roomSuggest.rev
      await u4.api({ op: 'share', enabled: false })
      const armStale = await u1.api({ op: 'arm', due: srv.getNow() + 60_000, hz: 1200, room: roomId, rev: staleRev })
      assert.equal(armStale.status, 409)

      // Re-enable share -> arm with fresh rev succeeds
      await u4.api({ op: 'share', enabled: true })
      const freshRev = (await u1.api({ op: 'state' })).json.rooms[0].rev
      assert.ok(freshRev > staleRev)

      const due1 = srv.getNow() + 60_000
      const armed = await u1.api({ op: 'arm', due: due1, hz: 1200, room: roomId, rev: freshRev })
      assert.equal(armed.status, 200)
      assert.equal(armed.json.alarm.phase, 'armed')
      assert.equal(armed.json.alarm.hz, 1200)

      // 5) Alarm lifecycle: due -> start -> ack, cancel, blocked, missed, unanswered
      srv.setNow(due1)
      assert.equal((await u1.api({ op: 'state' })).json.alarm.phase, 'due')
      assert.equal((await u1.api({ op: 'start', alarm: armed.json.alarm.id })).json.alarm.phase, 'ringing')
      assert.equal((await u1.api({ op: 'ack', alarm: armed.json.alarm.id })).json.alarm.phase, 'ack')

      const arm2 = await u1.api({ op: 'arm', due: srv.getNow() + 60_000, hz: 800 })
      assert.equal((await u1.api({ op: 'cancel', alarm: arm2.json.alarm.id })).json.alarm.phase, 'cancelled')

      const due3 = srv.getNow() + 60_000
      const arm3 = await u1.api({ op: 'arm', due: due3, hz: 800 })
      srv.setNow(due3)
      assert.equal((await u1.api({ op: 'blocked', alarm: arm3.json.alarm.id })).json.alarm.phase, 'blocked')

      const due4 = srv.getNow() + 60_000
      await u1.api({ op: 'arm', due: due4, hz: 800 })
      srv.setNow(due4 + 15_000)
      assert.equal((await u1.api({ op: 'state' })).json.alarm.phase, 'missed')

      const due5 = srv.getNow() + 60_000
      const arm5 = await u1.api({ op: 'arm', due: due5, hz: 800 })
      srv.setNow(due5)
      await u1.api({ op: 'start', alarm: arm5.json.alarm.id })
      srv.setNow(due5 + 60_000)
      assert.equal((await u1.api({ op: 'state' })).json.alarm.phase, 'unanswered')

      // 6) Remove peer bumps rev and keeps owner profile untouched
      const revBefore = (await u1.api({ op: 'state' })).json.rooms[0].rev
      const removed = await u1.api({ op: 'remove', room: roomId, target: 'user_p4' })
      assert.equal(removed.status, 200)
      assert.equal(removed.json.rooms[0].rev, revBefore + 1)
      assert.deepEqual(removed.json.profile.scores, [5, 4, 4, 2])
      assert.equal(removed.json.profile.tone, 800)
    } finally {
      await srv.close()
    }
  })

  test('locked HTTP room recommendationStatus & >=3 peer privacy threshold (solo, insufficient, incomplete, keep, suggest)', async () => {
    const srv = await startTestServer(1_760_000_000_000)
    try {
      const u1 = srv.client()
      const u2 = srv.client()
      const u3 = srv.client()
      const u4 = srv.client()
      const pw = 'sona_test_password_123'
      for (const [cli, name] of [[u1, 'rec_p1'], [u2, 'rec_p2'], [u3, 'rec_p3'], [u4, 'rec_p4']]) {
        assert.equal((await cli.api({ op: 'register', name, password: pw })).status, 200)
      }

      const s1 = SYNTHETIC_CASES.S1_SUGGEST_3_PEERS
      assert.equal((await u1.api({ op: 'measure', events: buildMeasureEvents(s1.owner.scores, 0) })).status, 200)
      assert.equal((await u2.api({ op: 'measure', events: buildMeasureEvents(s1.peers[0], 0) })).status, 200)
      assert.equal((await u2.api({ op: 'share', enabled: true })).status, 200)
      assert.equal((await u3.api({ op: 'measure', events: buildMeasureEvents(s1.peers[1], 0) })).status, 200)
      assert.equal((await u3.api({ op: 'share', enabled: true })).status, 200)

      // 0 peers -> solo
      const created = await u1.api({ op: 'create', title: 'Phong Kiem' })
      const roomId = created.json.rooms[0].id
      assert.equal(created.json.rooms[0].recommendationStatus, 'solo')
      assert.equal(created.json.rooms[0].recommendation, null)

      // 1 peer -> insufficient
      await inviteAndAccept(u1, u2, roomId, 'rec_p2')
      let room = (await u1.api({ op: 'state' })).json.rooms[0]
      assert.equal(room.recommendationStatus, 'insufficient')
      assert.equal(room.recommendation, null)

      // 2 peers (even though cost(1200)=3 < cost(800)=7) -> MUST be insufficient / null
      await inviteAndAccept(u1, u3, roomId, 'rec_p3')
      room = (await u1.api({ op: 'state' })).json.rooms[0]
      assert.equal(room.recommendationStatus, 'insufficient')
      assert.equal(room.recommendation, null)

      // 3rd peer joins without profile (G8 V3) -> incomplete / null
      await inviteAndAccept(u1, u4, roomId, 'rec_p4')
      room = (await u1.api({ op: 'state' })).json.rooms[0]
      assert.equal(room.recommendationStatus, 'incomplete')
      assert.equal(room.recommendation, null)

      // 3rd peer measures without share -> still incomplete / null
      await u4.api({ op: 'measure', events: buildMeasureEvents(s1.peers[2], 0) })
      room = (await u1.api({ op: 'state' })).json.rooms[0]
      assert.equal(room.recommendationStatus, 'incomplete')
      assert.equal(room.recommendation, null)

      // 3rd peer shares -> suggest 1200
      await u4.api({ op: 'share', enabled: true })
      room = (await u1.api({ op: 'state' })).json.rooms[0]
      assert.equal(room.recommendationStatus, 'suggest')
      assert.equal(room.recommendation, 1200)

      // Switch owner preference to 1200 -> keep / null
      await u1.api({ op: 'preference', hz: 1200 })
      room = (await u1.api({ op: 'state' })).json.rooms[0]
      assert.equal(room.recommendationStatus, 'keep')
      assert.equal(room.recommendation, null)
    } finally {
      await srv.close()
    }
  })
})
