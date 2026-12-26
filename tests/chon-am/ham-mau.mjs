// Hàm mẫu, chỉ để kiểm tra chính bộ ca. KHÔNG phải code sản phẩm, đừng import vào src.

const sum = (numbers) => numbers.reduce((total, n) => total + n, 0)
const others = (row, setterId) => Object.keys(row).filter((id) => id !== setterId).map((id) => row[id])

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

export function verifyAgainstNormal(counts, candidateId, setterId) {
  const saved = counts[candidateId]
  const normal = counts.NORMAL
  const passed =
    saved[setterId] >= 4 &&
    saved[setterId] >= normal[setterId] &&
    sum(others(saved, setterId)) < sum(others(normal, setterId))
  return { passed, finalSoundId: passed ? candidateId : 'NORMAL' }
}

export function suggestForRoom({ userId, room, profiles, soundCatalog }) {
  const missingIds = room.members.filter((id) => !profiles[id])
  if (missingIds.length || room.members.length < 2) return { suggestedSampleId: null, missingIds }

  const counts = Object.fromEntries(
    soundCatalog.map(({ id }) => [id, Object.fromEntries(room.members.map((member) => [member, profiles[member].counts[id]]))]))
  const total = (sampleId) => sum(others(counts[sampleId], userId))
  const savedTotal = total(profiles[userId].savedSampleId)
  const { candidateSampleId } = selectBestSound(counts, userId, soundCatalog)
  if (candidateSampleId === null || total(candidateSampleId) >= savedTotal) return { suggestedSampleId: null, savedTotal, missingIds }
  return { suggestedSampleId: candidateSampleId, savedTotal, suggestedTotal: total(candidateSampleId), missingIds }
}
