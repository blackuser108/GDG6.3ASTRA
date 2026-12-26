export const tones = Object.freeze([800, 1200, 1800, 2400])

export function validScores(scores) {
  return (
    Array.isArray(scores) &&
    scores.length === tones.length &&
    scores.every(n => Number.isInteger(n) && n >= 0 && n <= 5)
  )
}

export function validLoudness(loudness) {
  return (
    Array.isArray(loudness) &&
    loudness.length === tones.length &&
    loudness.every(n => Number.isInteger(n) && n >= 0 && n <= 15)
  )
}

export function check(ok, message = 'Không được phép.', status = 403) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

export function profile(events) {
  check(Array.isArray(events) && events.length === 22, 'Cần đủ 22 lượt.', 400)
  const scores = tones.map(() => 0)
  const counts = [0, 0, 0, 0, 0]
  let guesses = 0
  for (const event of events) {
    check(event && typeof event === 'object', 'Lượt không hợp lệ.', 400)
    const k = tones.indexOf(event.hz)
    check((k >= 0 || event.hz === 0) && typeof event.heard === 'boolean', 'Lượt không hợp lệ.', 400)
    if (event.level !== undefined) {
      check(
        Number.isInteger(event.level) && event.level >= 0 && event.level <= 3 && (event.level > 0) === event.heard,
        'Mức nghe không hợp lệ.',
        400
      )
    }
    counts[k + 1]++
    if (event.heard) {
      if (k < 0) guesses++
      else scores[k]++
    }
  }
  check(counts.every((n, i) => n === (i ? 5 : 2)), 'Sai số lượt.', 400)
  check(guesses < 2, 'Bạn đánh dấu cả hai lượt im lặng. Hãy thử lại.', 400)
  return scores
}

export function profileLoudness(events) {
  profile(events)
  const withLevel = events.filter(e => e.level !== undefined).length
  if (withLevel === 0) return undefined
  check(withLevel === events.length, 'Cần gửi đủ mức nghe cho cả 22 lượt.', 400)
  const loudness = tones.map(() => 0)
  for (const event of events) {
    const k = tones.indexOf(event.hz)
    if (k >= 0) loudness[k] += event.level
  }
  return loudness
}

export function parseMeasureMeta(meta) {
  if (meta === undefined || meta === null) return undefined
  check(typeof meta === 'object' && !Array.isArray(meta), 'Thông tin điều kiện đo không hợp lệ.', 400)
  const out = {}
  if (Object.hasOwn(meta, 'speaker') && meta.speaker !== undefined) {
    check(typeof meta.speaker === 'string', 'Tên loa không hợp lệ.', 400)
    const speaker = meta.speaker.trim()
    check(speaker.length <= 80, 'Tên loa tối đa 80 ký tự.', 400)
    if (speaker.length > 0) out.speaker = speaker
  }
  if (Object.hasOwn(meta, 'systemVolume') && meta.systemVolume !== undefined) {
    check(
      Number.isInteger(meta.systemVolume) && meta.systemVolume >= 0 && meta.systemVolume <= 100,
      'Âm lượng hệ thống phải là số nguyên 0–100.',
      400
    )
    out.systemVolume = meta.systemVolume
  }
  return Object.keys(out).length > 0 ? out : undefined
}

export function eligible(scores) {
  return validScores(scores) ? tones.filter((_, i) => scores[i] >= 4) : []
}

// Never expose peer scores or totals; only return status and optional Hz value.
export function recommendRoom({
  ownerScores,
  preferred,
  peerCount,
  comparablePeerScores,
  ownerLoudness,
  comparablePeerLoudness
}) {
  if (!Number.isInteger(peerCount) || peerCount <= 0) {
    return { status: 'solo', recommendation: null }
  }
  if (peerCount < 3) {
    return { status: 'insufficient', recommendation: null }
  }
  if (
    !validScores(ownerScores) ||
    !tones.includes(preferred) ||
    !eligible(ownerScores).includes(preferred) ||
    !Array.isArray(comparablePeerScores) ||
    comparablePeerScores.length !== peerCount ||
    !comparablePeerScores.every(validScores)
  ) {
    return { status: 'incomplete', recommendation: null }
  }
  const options = eligible(ownerScores)
  const useLoudness =
    validLoudness(ownerLoudness) &&
    Array.isArray(comparablePeerLoudness) &&
    comparablePeerLoudness.length === peerCount &&
    comparablePeerLoudness.every(validLoudness)
  const cost = useLoudness
    ? hz => comparablePeerLoudness.reduce((sum, p) => sum + p[tones.indexOf(hz)], 0)
    : hz => comparablePeerScores.reduce((sum, p) => sum + p[tones.indexOf(hz)], 0)
  options.sort(
    (a, b) =>
      cost(a) - cost(b) ||
      (useLoudness ? ownerLoudness[tones.indexOf(b)] - ownerLoudness[tones.indexOf(a)] : 0) ||
      ownerScores[tones.indexOf(b)] - ownerScores[tones.indexOf(a)] ||
      Number(b === preferred) - Number(a === preferred) ||
      a - b
  )
  const best = options[0]
  if (best !== preferred && cost(best) < cost(preferred)) {
    return { status: 'suggest', recommendation: best }
  }
  return { status: 'keep', recommendation: null }
}

export function suggest(scores, peers, preferred) {
  const peerList = Array.isArray(peers) ? peers : []
  return recommendRoom({
    ownerScores: scores,
    preferred,
    peerCount: peerList.length,
    comparablePeerScores: peerList
  }).recommendation
}

export function phase(a, now) {
  if (!a || a.result) return a?.result || 'idle'
  if (now < a.due) return 'armed'
  if (now >= a.due + 60000) return a.started ? 'unanswered' : 'missed'
  if (!a.started && now >= a.due + 15000) return 'missed'
  return a.started ? 'ringing' : 'due'
}
