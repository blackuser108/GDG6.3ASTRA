// Domain rules shared by the browser and Node tests. No DOM, timers or storage.
'use strict'
const SonaCore = (() => {
  const tones = Object.freeze([800, 1200, 1800, 2400])
  const gain = 0.025
  const validTime = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
  const validScores = s => Array.isArray(s) && s.length === tones.length &&
    s.every(n => Number.isInteger(n) && n >= 0 && n <= 5)

  const eligible = u => validScores(u.scores) && tones.includes(u.tone) && u.scores[tones.indexOf(u.tone)] >= 4

  function validUser(v, now) {
    if (!v || typeof v.name !== 'string' || !/^[\p{L}\p{M}\d ]{1,40}$/u.test(v.name) || !validTime(v.time)) return false
    if (v.tone !== null && !tones.includes(v.tone)) return false
    if (v.scores === null ? v.tone !== null : !validScores(v.scores)) return false
    if (v.at != null && v.at !== 0 &&
      (!Number.isSafeInteger(v.at) || v.at <= 0 || v.at > now + 26 * 3600000 ||
       !tones.includes(v.alarmTone) || v.alarmTone !== v.tone)) return false
    return (v.lastAlarm == null || (typeof v.lastAlarm === 'string' && v.lastAlarm.length <= 120)) &&
      ['share','fast','measured'].every(k => v[k] === undefined || typeof v[k] === 'boolean')
  }

  function validState(d, now) {
    if (!d || !Array.isArray(d.users) || !Array.isArray(d.rooms)) return false
    const valid = i => Number.isInteger(i) && i >= 0 && i < d.users.length
    if (!valid(d.id) || !Number.isInteger(d.current) || d.current < -1 || d.current >= d.rooms.length) return false
    return d.users.every(v => validUser(v, now)) && d.rooms.every(r => {
      if (!r || typeof r.name !== 'string' || !r.name.trim() || r.name.length > 32 ||
        !Array.isArray(r.members) || !r.members.length || !Array.isArray(r.pending)) return false
      const ids = [...r.members, ...r.pending]
      return ids.every(valid) && new Set(ids).size === ids.length
    })
  }

  // No individual peer scores or totals are returned to the presentation layer.
  function recommend(owner, peers) {
    if (!peers.length) return {status:'solo'}
    if (peers.length < 3 || peers.some(p => p.share !== true)) return {status:'private'}
    if (peers.some(p => !validScores(p.scores))) return {status:'missing'}
    if (!validScores(owner.scores)) return {status:'none'}
    const eligible = tones.map((tone,i) => ({
      tone, score:owner.scores[i], cost:peers.reduce((sum,p) => sum + p.scores[i], 0)
    })).filter(x => x.score >= 4)
    eligible.sort((a,b) => a.cost - b.cost || b.score - a.score ||
      Number(b.tone === owner.tone) - Number(a.tone === owner.tone) || a.tone - b.tone)
    const best = eligible[0]
    if (!best) return {status:'none'}
    return {status:best.tone === owner.tone ? 'keep' : 'suggest', tone:best.tone}
  }

  function nextAlarm(time, fast, now) {
    if (!validTime(time) || !Number.isSafeInteger(now)) throw new RangeError('Invalid time')
    if (fast) return now + 5000
    const d = new Date(now)
    d.setHours(...time.split(':').map(Number), 0, 0)
    if (+d <= now) d.setDate(d.getDate() + 1)
    return +d
  }

  function phase(at, now) {
    if (!at) return 'idle'
    if (at > now) return 'waiting'
    return now - at >= 60000 ? 'expired' : 'ring'
  }

  return Object.freeze({tones, gain, eligible, validState, recommend, nextAlarm, phase})
})()
if (typeof module !== 'undefined') module.exports = SonaCore
