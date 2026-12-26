// Luật của phần nghe thử. Không dùng React, window hay localStorage, chạy được bằng Node.

export const TONES = [
  { id: 'T800', hz: 800 },
  { id: 'T1200', hz: 1200 },
  { id: 'T1800', hz: 1800 },
  { id: 'T2400', hz: 2400 },
]
export const REPEATS = 5
export const PASS_COUNT = 4

// Trả về mảng mã mẫu đã xáo trộn. Vị trí đầu tiên là lượt 1.
export function buildSchedule(toneIds, repeats = REPEATS, random = Math.random) {
  const schedule = toneIds.flatMap((id) => Array(repeats).fill(id))
  for (let i = schedule.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[schedule[i], schedule[j]] = [schedule[j], schedule[i]]
  }
  return schedule
}

// heard: các số lượt nghe thấy, đếm từ 1, có thể rỗng.
// Mẫu không nghe thấy lượt nào vẫn có số 0. Một lượt ghi hai lần chỉ tính một.
export function countHeard({ schedule, heard }) {
  const counts = Object.fromEntries(schedule.map((id) => [id, 0]))
  for (const turn of new Set(heard)) {
    const id = schedule[turn - 1]
    if (id !== undefined) counts[id] += 1
  }
  return counts
}

// status:
//   'suggest'     có mẫu đạt, suggestedId là âm gợi ý
//   'none'        không mẫu nào đạt 4/5, không gợi ý
//   'all-perfect' mẫu nào cũng nghe đủ, chưa phân biệt được nên không gợi ý
// Gợi ý mẫu nghe được nhiều lượt nhất. Hòa thì lấy mẫu đứng trước trong danh sách.
export function assessCounts(counts, tones = TONES, repeats = REPEATS) {
  const eligible = tones.filter((tone) => counts[tone.id] >= PASS_COUNT)
  const eligibleIds = eligible.map((tone) => tone.id)
  if (!eligible.length) return { status: 'none', suggestedId: null, eligibleIds }
  if (tones.every((tone) => counts[tone.id] === repeats)) {
    return { status: 'all-perfect', suggestedId: null, eligibleIds }
  }
  const best = eligible.reduce((a, b) => (counts[b.id] > counts[a.id] ? b : a))
  return { status: 'suggest', suggestedId: best.id, eligibleIds }
}
