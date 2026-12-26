import { tones } from '../../domain.mjs'

const TONE_KEYS = Object.freeze(tones.map(String))
const TONE_KEY_SET = new Set(TONE_KEYS)

function assertValidScore(value, label) {
  if (!Number.isInteger(value) || value < 0 || value > 5) {
    throw new TypeError(`Invalid score for ${label}: expected integer 0..5, got ${String(value)}`)
  }
}

function assertValidScoreArray(scores) {
  if (!Array.isArray(scores) || scores.length !== tones.length) {
    throw new TypeError(`Invalid scores array: expected length ${tones.length}`)
  }
  for (let i = 0; i < tones.length; i++) {
    if (!Object.hasOwn(scores, i)) {
      throw new TypeError(`Invalid scores array: missing index ${i}`)
    }
    assertValidScore(scores[i], `${tones[i]} Hz`)
  }
}

export function hzMapToArray(scoreMap) {
  if (typeof scoreMap !== 'object' || scoreMap === null || Array.isArray(scoreMap)) {
    throw new TypeError('Invalid score map: expected plain object')
  }
  const keys = Object.keys(scoreMap)
  for (const key of keys) {
    if (!TONE_KEY_SET.has(key)) {
      throw new TypeError(`Unexpected frequency key: ${key}`)
    }
  }
  const out = []
  for (const key of TONE_KEYS) {
    if (!Object.hasOwn(scoreMap, key)) {
      throw new TypeError(`Missing frequency key: ${key}`)
    }
    const val = scoreMap[key]
    assertValidScore(val, `${key} Hz`)
    out.push(val)
  }
  return out
}

export function arrayToHzMap(scores) {
  assertValidScoreArray(scores)
  const map = {}
  for (let i = 0; i < tones.length; i++) {
    map[TONE_KEYS[i]] = scores[i]
  }
  return map
}

export function buildMeasureEvents(scores, silentHeard = 0) {
  const arr = Array.isArray(scores) ? (assertValidScoreArray(scores), scores) : hzMapToArray(scores)
  if (!Number.isInteger(silentHeard) || silentHeard < 0 || silentHeard > 2) {
    throw new TypeError(`Invalid silentHeard: expected integer 0..2, got ${String(silentHeard)}`)
  }
  const events = []
  for (let i = 0; i < tones.length; i++) {
    for (let k = 0; k < 5; k++) {
      events.push({ hz: tones[i], heard: k < arr[i] })
    }
  }
  for (let k = 0; k < 2; k++) {
    events.push({ hz: 0, heard: k < silentHeard })
  }
  return events
}
