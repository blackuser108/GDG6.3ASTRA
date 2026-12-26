// Hàm mẫu, chỉ để kiểm tra chính bộ ca. KHÔNG phải code sản phẩm, đừng import vào src.

const LEVELS = ['M1', 'M2', 'M3', 'M4']
const sum = (numbers) => numbers.reduce((total, n) => total + n, 0)
const others = (row, setterId) => Object.keys(row).filter((id) => id !== setterId).map((id) => row[id])

export function countSelfTest({ trials, heardTurns }) {
  const heardAt = (level) => trials.filter((trial) => trial.level === level && heardTurns.includes(trial.turn)).length
  return { counts: Object.fromEntries(LEVELS.map((level) => [level, heardAt(level)])), silentHeard: heardAt('SILENT') }
}

export function findStartLevel({ counts, silentHeard }) {
  if (silentHeard >= 2) return { level: null, status: 'invalid' }
  const passes = LEVELS.map((level) => counts[level] >= 4)
  const start = passes.lastIndexOf(false) + 1
  if (start === LEVELS.length) return { level: null, status: 'none' }
  const uneven = passes.slice(0, start).includes(true)
  return { level: LEVELS[start], status: uneven ? 'uneven' : start === 0 ? 'at-min' : 'ok' }
}

export function countPeersAtOrBelow({ userId, room, users }) {
  const me = users[userId].profile
  const peers = room.members.filter((id) => id !== userId).map((id) => users[id])
  const comparable = ({ share, profile }) =>
    share === true && profile && profile.device === me.device && profile.systemVolume === me.systemVolume
  if (!me || peers.length < 3 || !peers.every(comparable)) return { count: null }
  return { count: peers.filter(({ profile }) => profile.gain <= me.gain).length }
}

export function countRoomTrial({ trials, responses }) {
  const participants = Object.keys(responses)
  const counts = {}
  for (const { turn, sampleId } of trials) {
    counts[sampleId] ??= Object.fromEntries(participants.map((id) => [id, 0]))
    for (const id of participants) if (responses[id].includes(turn)) counts[sampleId][id] += 1
  }
  return counts
}

export function verifyAgainstNormal({ saved, normal, setterId }) {
  return {
    passed:
      saved[setterId] >= 4 &&
      saved[setterId] >= normal[setterId] &&
      sum(others(saved, setterId)) < sum(others(normal, setterId)),
  }
}
