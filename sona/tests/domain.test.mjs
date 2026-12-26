import test from 'node:test'
import assert from 'node:assert/strict'
import { tones, validScores, profile, parseMeasureMeta, eligible, recommendRoom, suggest, phase } from '../domain.mjs'

function makeEvents(scores, silentHeard = 0) {
  const events = []
  tones.forEach((hz, idx) => {
    for (let i = 0; i < 5; i++) {
      events.push({ hz, heard: i < scores[idx] })
    }
  })
  for (let i = 0; i < 2; i++) {
    events.push({ hz: 0, heard: i < silentHeard })
  }
  return events
}

test('profile validates exact 22 events and silent hit guard', () => {
  assert.deepEqual(profile(makeEvents([5, 4, 2, 3], 0)), [5, 4, 2, 3])
  assert.deepEqual(profile(makeEvents([4, 4, 0, 1], 1)), [4, 4, 0, 1])

  assert.throws(() => profile(makeEvents([5, 4, 2, 3], 2)), e => e.status === 400)
  assert.throws(() => profile(makeEvents([5, 4, 2, 3]).slice(0, 21)), e => e.status === 400)
  assert.throws(() => profile('bad'), e => e.status === 400)

  const wrongFreq = makeEvents([5, 4, 2, 3])
  wrongFreq[0] = { hz: 999, heard: true }
  assert.throws(() => profile(wrongFreq), e => e.status === 400)

  const wrongType = makeEvents([5, 4, 2, 3])
  wrongType[0] = { hz: 800, heard: 'yes' }
  assert.throws(() => profile(wrongType), e => e.status === 400)
})

test('validScores and eligible enforce 4 integers in 0..5', () => {
  assert.equal(validScores([0, 3, 4, 5]), true)
  assert.equal(validScores([0, 3, 4]), false)
  assert.equal(validScores([0, 3, 4, 6]), false)
  assert.equal(validScores([-1, 3, 4, 5]), false)
  assert.equal(validScores([1.5, 3, 4, 5]), false)
  assert.deepEqual(eligible([3, 4, 0, 5]), [1200, 2400])
  assert.deepEqual(eligible([3, 4]), [])
})

test('recommendRoom status contract and tie-break fixtures', () => {
  // solo
  assert.deepEqual(
    recommendRoom({ ownerScores: [5, 4, 2, 3], preferred: 800, peerCount: 0, comparablePeerScores: [] }),
    { status: 'solo', recommendation: null }
  )

  // insufficient (< 3 peers)
  assert.deepEqual(
    recommendRoom({
      ownerScores: [5, 4, 2, 3],
      preferred: 800,
      peerCount: 2,
      comparablePeerScores: [[0, 0, 0, 0], [0, 0, 0, 0]]
    }),
    { status: 'insufficient', recommendation: null }
  )

  // incomplete (missing peer share/profile or invalid owner/preferred)
  assert.deepEqual(
    recommendRoom({
      ownerScores: [5, 4, 2, 3],
      preferred: 800,
      peerCount: 3,
      comparablePeerScores: [[1, 0, 0, 0], [1, 0, 0, 0]]
    }),
    { status: 'incomplete', recommendation: null }
  )
  assert.deepEqual(
    recommendRoom({
      ownerScores: [3, 2, 1, 0],
      preferred: 800,
      peerCount: 3,
      comparablePeerScores: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]
    }),
    { status: 'incomplete', recommendation: null }
  )
  assert.deepEqual(
    recommendRoom({
      ownerScores: [5, 4, 2, 3],
      preferred: 999,
      peerCount: 3,
      comparablePeerScores: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]
    }),
    { status: 'incomplete', recommendation: null }
  )
  // preferred below 4/5 threshold -> incomplete (must not keep ineligible tone)
  assert.deepEqual(
    recommendRoom({
      ownerScores: [2, 5, 0, 0],
      preferred: 800,
      peerCount: 3,
      comparablePeerScores: [[0, 5, 0, 0], [0, 5, 0, 0], [0, 5, 0, 0]]
    }),
    { status: 'incomplete', recommendation: null }
  )
  // extra peer entries beyond peerCount -> incomplete
  assert.deepEqual(
    recommendRoom({
      ownerScores: [5, 4, 0, 0],
      preferred: 800,
      peerCount: 3,
      comparablePeerScores: [[3, 0, 0, 0], [2, 1, 0, 0], [2, 0, 0, 0], [0, 0, 0, 0]]
    }),
    { status: 'incomplete', recommendation: null }
  )

  // suggest (strictly lower peer cost)
  const sug = recommendRoom({
    ownerScores: [5, 4, 0, 0],
    preferred: 800,
    peerCount: 3,
    comparablePeerScores: [[3, 0, 0, 0], [2, 1, 0, 0], [2, 0, 0, 0]]
  })
  assert.deepEqual(sug, { status: 'suggest', recommendation: 1200 })
  assert.deepEqual(Object.keys(sug).sort(), ['recommendation', 'status'])

  // tie-break: equal peer cost never suggests switching from preferred
  assert.deepEqual(
    recommendRoom({
      ownerScores: [4, 5, 0, 0],
      preferred: 800,
      peerCount: 3,
      comparablePeerScores: [[1, 1, 0, 0], [1, 1, 0, 0], [1, 1, 0, 0]]
    }),
    { status: 'keep', recommendation: null }
  )

  // tie-break: among non-preferred options with same lower cost, pick higher owner score
  assert.deepEqual(
    recommendRoom({
      ownerScores: [4, 4, 5, 0],
      preferred: 800,
      peerCount: 3,
      comparablePeerScores: [[3, 1, 1, 0], [3, 0, 0, 0], [3, 0, 0, 0]]
    }),
    { status: 'suggest', recommendation: 1800 }
  )

  // tie-break: equal lower cost & equal owner score -> pick lower Hz
  assert.deepEqual(
    recommendRoom({
      ownerScores: [5, 4, 4, 0],
      preferred: 800,
      peerCount: 3,
      comparablePeerScores: [[3, 1, 1, 0], [3, 0, 0, 0], [3, 0, 0, 0]]
    }),
    { status: 'suggest', recommendation: 1200 }
  )

  // backward-compatible suggest() wrapper
  assert.equal(
    suggest([5, 4, 0, 0], [[3, 0, 0, 0], [2, 1, 0, 0], [2, 0, 0, 0]], 800),
    1200
  )
  assert.equal(
    suggest([5, 4, 0, 0], [[3, 0, 0, 0], [2, 1, 0, 0]], 800),
    null
  )
})

test('exhaustive 1296 owner score tuples stay consistent and leak nothing', () => {
  const peerGroups = [
    [[0, 3, 5, 5], [1, 2, 4, 5], [0, 4, 5, 5]],
    [[5, 5, 0, 0], [5, 4, 1, 0], [5, 5, 0, 1]],
    [[2, 2, 2, 2], [2, 2, 2, 2], [2, 2, 2, 2]]
  ]
  const validStatuses = new Set(['solo', 'insufficient', 'incomplete', 'keep', 'suggest'])
  let checked = 0

  for (let a = 0; a <= 5; a++) {
    for (let b = 0; b <= 5; b++) {
      for (let c = 0; c <= 5; c++) {
        for (let d = 0; d <= 5; d++) {
          const ownerScores = [a, b, c, d]
          const options = eligible(ownerScores)
          const preferred = options[0] ?? 800
          for (const peers of peerGroups) {
            const res = recommendRoom({
              ownerScores,
              preferred,
              peerCount: 3,
              comparablePeerScores: peers
            })
            assert.ok(validStatuses.has(res.status))
            assert.deepEqual(Object.keys(res).sort(), ['recommendation', 'status'])
            if (!options.length) {
              assert.equal(res.status, 'incomplete')
              assert.equal(res.recommendation, null)
            } else if (res.status === 'suggest') {
              assert.ok(options.includes(res.recommendation))
              assert.notEqual(res.recommendation, preferred)
              const cost = hz => peers.reduce((s, p) => s + p[tones.indexOf(hz)], 0)
              assert.ok(cost(res.recommendation) < cost(preferred))
            } else {
              assert.equal(res.status, 'keep')
              assert.equal(res.recommendation, null)
            }
          }
          checked++
        }
      }
    }
  }
  assert.equal(checked, 1296)
})

test('phase exact timing boundaries', () => {
  const due = 1000000
  assert.equal(phase(null, due), 'idle')
  assert.equal(phase({ due }, due - 1), 'armed')
  assert.equal(phase({ due }, due), 'due')
  assert.equal(phase({ due }, due + 14999), 'due')
  assert.equal(phase({ due }, due + 15000), 'missed')
  assert.equal(phase({ due, started: due + 100 }, due + 59999), 'ringing')
  assert.equal(phase({ due, started: due + 100 }, due + 60000), 'unanswered')
  assert.equal(phase({ due, started: due + 100, result: 'ack' }, due + 70000), 'ack')
  assert.equal(phase({ due, result: 'cancelled' }, due + 1000), 'cancelled')
  assert.equal(phase({ due, started: due + 100, result: 'blocked' }, due + 5000), 'blocked')
})

test('parseMeasureMeta validates optional speaker and systemVolume', () => {
  assert.equal(parseMeasureMeta(undefined), undefined)
  assert.equal(parseMeasureMeta(null), undefined)
  assert.equal(parseMeasureMeta({}), undefined)
  assert.equal(parseMeasureMeta({ speaker: '   ' }), undefined)
  assert.equal(parseMeasureMeta({ speaker: undefined, systemVolume: undefined }), undefined)

  assert.deepEqual(
    parseMeasureMeta({ speaker: '  Loa bàn USB  ', systemVolume: 65 }),
    { speaker: 'Loa bàn USB', systemVolume: 65 }
  )
  assert.deepEqual(parseMeasureMeta({ speaker: 'Laptop' }), { speaker: 'Laptop' })
  assert.deepEqual(parseMeasureMeta({ systemVolume: 0 }), { systemVolume: 0 })
  assert.deepEqual(parseMeasureMeta({ systemVolume: 100 }), { systemVolume: 100 })
  assert.deepEqual(parseMeasureMeta({ speaker: '   ', systemVolume: 40 }), { systemVolume: 40 })

  const maxSpeaker = 'a'.repeat(80)
  assert.deepEqual(parseMeasureMeta({ speaker: `  ${maxSpeaker}  ` }), { speaker: maxSpeaker })

  for (const invalid of [
    'bad',
    123,
    true,
    [],
    { speaker: 42 },
    { speaker: null },
    { speaker: 'a'.repeat(81) },
    { systemVolume: -1 },
    { systemVolume: 101 },
    { systemVolume: 50.5 },
    { systemVolume: '50' },
    { systemVolume: NaN },
    { systemVolume: null }
  ]) {
    assert.throws(() => parseMeasureMeta(invalid), e => e.status === 400)
  }
})
