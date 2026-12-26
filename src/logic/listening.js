// Luật của phần nghe thử, tên hàm theo docs/T-003-data-schema.md.
// Không dùng React, window hay localStorage, chạy được bằng Node.

export const FREQUENCIES = [800, 1200, 1800, 2400]
export const REPEATS = 5
export const PASS_COUNT = 4

// Trả về [{ turn: 1, freqHz: 1800 }, ...], mỗi tần số đúng repeatsPerFreq lượt, đã xáo trộn.
export function buildShuffledTrials(freqList, repeatsPerFreq = REPEATS, random = Math.random) {
  const order = freqList.flatMap((freqHz) => Array(repeatsPerFreq).fill(freqHz))
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order.map((freqHz, i) => ({ turn: i + 1, freqHz }))
}

// heardTurns: số thứ tự các lượt nghe thấy, có thể rỗng. Một lượt ghi hai lần chỉ tính một.
// Trả về { "800": 5, ... }. Tần số không nghe thấy lượt nào vẫn có số 0.
export function computeUserCounts(trials, heardTurns, freqList = FREQUENCIES) {
  const heard = new Set(heardTurns)
  return Object.fromEntries(
    freqList.map((freqHz) => [String(freqHz), trials.filter((t) => t.freqHz === freqHz && heard.has(t.turn)).length]),
  )
}

// Chọn âm mặc định từ kết quả của chính một người. Trả về status:
//   'suggest'     có mẫu đạt, suggestedHz là âm gợi ý
//   'none'        không mẫu nào đạt 4/5, không gợi ý
//   'all-perfect' mẫu nào cũng nghe đủ, chưa phân biệt được nên không gợi ý
// Gợi ý mẫu nghe được nhiều lượt nhất. Hòa thì lấy mẫu đứng trước trong danh sách.
export function assessScores(scores, freqList = FREQUENCIES, repeats = REPEATS) {
  const eligible = freqList.filter((hz) => scores[hz] >= PASS_COUNT)
  if (!eligible.length) return { status: 'none', suggestedHz: null, eligible }
  if (freqList.every((hz) => scores[hz] === repeats)) return { status: 'all-perfect', suggestedHz: null, eligible }
  return { status: 'suggest', suggestedHz: eligible.reduce((a, b) => (scores[b] > scores[a] ? b : a)), eligible }
}
