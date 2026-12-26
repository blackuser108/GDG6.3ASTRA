// Hàm mẫu, chỉ để kiểm tra chính bộ ca. KHÔNG phải code sản phẩm, đừng import vào src.

const sum = (numbers) => numbers.reduce((total, n) => total + n, 0)
const others = (row, setterId) => Object.keys(row).filter((id) => id !== setterId).map((id) => row[id])

export function computeUserCounts(trials, heardTurns, freqList) {
  const heardAt = (freqHz) => trials.filter((trial) => trial.freqHz === freqHz && heardTurns.includes(trial.turn)).length
  return Object.fromEntries(freqList.map((freqHz) => [freqHz, heardAt(freqHz)]))
}

export function computeCounts(trials, responses, participants) {
  const counts = {}
  for (const { turn, sampleId } of trials) {
    counts[sampleId] ??= Object.fromEntries(participants.map((id) => [id, 0]))
    for (const id of participants) if (responses[id].includes(turn)) counts[sampleId][id] += 1
  }
  return counts
}

export function selectBestSound(counts, setterId, soundCatalog) {
  const ranked = soundCatalog
    .filter(({ id }) => id !== 'NORMAL')
    .map(({ id, gain }, order) => {
      const peers = others(counts[id], setterId)
      // Thứ tự so sánh: tổng, rồi bốn mức xử lý hòa. Nhỏ hơn thì tốt hơn.
      return { id, owner: counts[id][setterId], keys: [sum(peers), -counts[id][setterId], Math.max(0, ...peers), gain, order] }
    })
    .filter(({ owner }) => owner >= 4)
    .sort((a, b) => a.keys.map((key, i) => key - b.keys[i]).find((diff) => diff !== 0) ?? 0)
  const [best, second] = ranked
  const step = second ? best.keys.findIndex((key, i) => key !== second.keys[i]) : 0
  return { candidateSampleId: best?.id ?? null, tieBreakStep: step || null }
}

export function computeRoomRecommendation({ users, rooms, soundCatalog }, { roomId, userId }) {
  const peers = Object.values(rooms[roomId].memberships)
    .filter((member) => member.status === 'joined' && member.userId !== userId)
    .map((member) => member.userId)
  const comparedPeerIds = peers.filter((id) => users[id].profile)
  const missingProfilePeerIds = peers.filter((id) => !users[id].profile)

  const samples = soundCatalog.filter(({ id }) => id !== 'NORMAL')
  const counts = Object.fromEntries(samples.map(({ id, freqHz }) =>
    [id, Object.fromEntries([userId, ...comparedPeerIds].map((member) => [member, users[member].profile.scores[freqHz]]))]))
  const total = (freqHz) => sum(comparedPeerIds.map((id) => users[id].profile.scores[freqHz]))

  const savedHz = users[userId].profile.defaultToneHz
  const { candidateSampleId } = selectBestSound(counts, userId, soundCatalog)
  const bestHz = samples.find(({ id }) => id === candidateSampleId)?.freqHz ?? null
  // Chỉ gợi ý đổi khi thấp hơn hẳn âm đang lưu.
  const recommendedToneHz = bestHz !== null && total(bestHz) >= total(savedHz) ? savedHz : bestHz
  return {
    recommendedToneHz,
    peerTotalScore: recommendedToneHz === null ? null : total(recommendedToneHz),
    peerMaxTotal: 5 * comparedPeerIds.length,
    fallbackToNormal: bestHz === null,
    comparedPeerIds,
    missingProfilePeerIds,
  }
}

export function verifyAgainstNormal(counts, candidateId, setterId) {
  const saved = counts[candidateId]
  const normal = counts.NORMAL
  const passed =
    saved[setterId] >= 4 &&
    saved[setterId] >= normal[setterId] &&
    sum(others(saved, setterId)) < sum(others(normal, setterId))
  return { passed, finalSoundId: passed ? candidateId : 'NORMAL' }
}
