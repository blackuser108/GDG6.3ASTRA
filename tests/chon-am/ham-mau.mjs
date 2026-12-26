// Hàm mẫu, chỉ để kiểm tra chính bộ ca. KHÔNG phải code sản phẩm, đừng import vào src.

const roommatesOf = (heard, ownerId) =>
  Object.entries(heard).filter(([id]) => id !== ownerId).map(([, n]) => n)
const sum = (numbers) => numbers.reduce((total, n) => total + n, 0)

export function countHeard({ schedule, heard }) {
  const counts = Object.fromEntries(schedule.map((toneId) => [toneId, 0]))
  for (const round of heard) counts[schedule[round - 1]] += 1
  return counts
}

export function selectTone({ ownerId, tones, counts }) {
  const ranked = tones
    .map((tone, order) => {
      const others = roommatesOf(counts[tone.id], ownerId)
      return { ...tone, order, owner: counts[tone.id][ownerId], total: sum(others), loudest: Math.max(...others) }
    })
    .filter((tone) => tone.owner >= 4)
    .sort((a, b) =>
      a.total - b.total || b.owner - a.owner || a.loudest - b.loudest || a.gain - b.gain || a.order - b.order)
  return { toneId: ranked[0]?.id ?? null }
}

export function verifyTone({ ownerId, selected, normal }) {
  return {
    keep:
      selected[ownerId] >= 4 &&
      selected[ownerId] >= normal[ownerId] &&
      sum(roommatesOf(selected, ownerId)) < sum(roommatesOf(normal, ownerId)),
  }
}
