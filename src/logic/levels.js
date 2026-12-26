// Luật nghe thử theo mức phát. Không dùng React, window hay localStorage, chạy được bằng Node.
import { CEILING_GAIN } from './alarm.js'

// Mọi mức dùng cùng một âm, chỉ khác độ lớn. Báo thức cũng dùng âm này.
export const TONE_HZ = 1200

export const LEVELS = ['M1', 'M2', 'M3', 'M4'] // M1 nhỏ nhất
export const SILENT = 'SILENT'
export const REPEATS = 5
export const SILENT_TURNS = 2
export const PASS_COUNT = 4
export const TOTAL_TURNS = LEVELS.length * REPEATS + SILENT_TURNS

// Thang mức phát 1–21, mỗi nấc 3 dB tín hiệu, nấc 21 là mức trần.
export const MAX_STEP = 21
const STEP_DB = 3
export const gainForStep = (step) => CEILING_GAIN * 10 ** (((step - MAX_STEP) * STEP_DB) / 20)
export const stepForGain = (gain) =>
  Math.min(MAX_STEP, Math.max(1, Math.round(MAX_STEP + (20 * Math.log10(gain / CEILING_GAIN)) / STEP_DB)))

// Người dùng chỉnh tới nấc vừa đủ nghe. Bốn mức nằm quanh nấc đó và cách đều nhau 2 nấc, tức 6 dB tín hiệu.
const OFFSETS = [-3, -1, 1, 3]
export const MIN_CENTER = 1 - OFFSETS[0]
export const MAX_CENTER = MAX_STEP - OFFSETS[3]
export const DEFAULT_CENTER = 11
export const clampCenter = (step) => Math.min(MAX_CENTER, Math.max(MIN_CENTER, step))
export const levelGainsAround = (center) =>
  Object.fromEntries(LEVELS.map((level, i) => [level, gainForStep(center + OFFSETS[i])]))
export const centerOf = (levelGains) => clampCenter(stepForGain(levelGains.M1) - OFFSETS[0])

// Trả về [{ turn: 1, level: 'M3' }, ...]: mỗi mức 5 lượt, thêm 2 lượt 'SILENT', đã xáo trộn.
export function buildSelfTest(random = Math.random) {
  const order = [...LEVELS.flatMap((level) => Array(REPEATS).fill(level)), ...Array(SILENT_TURNS).fill(SILENT)]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order.map((level, i) => ({ turn: i + 1, level }))
}

// heardTurns: số thứ tự các lượt nghe thấy, có thể rỗng. Một lượt ghi hai lần chỉ tính một.
export function countSelfTest({ trials, heardTurns }) {
  const heard = new Set(heardTurns)
  const heardAt = (level) => trials.filter((t) => t.level === level && heard.has(t.turn)).length
  return { counts: Object.fromEntries(LEVELS.map((level) => [level, heardAt(level)])), silentHeard: heardAt(SILENT) }
}

// Mức bắt đầu là mức nhỏ nhất nghe từ 4/5 mà mọi mức to hơn cũng từ 4/5. Trả về { level, status }:
//   'ok'      tìm được
//   'at-min'  M1 cũng đạt, có thể còn mức nhỏ hơn. Mời giảm rồi thử lại, vẫn lưu được
//   'uneven'  tìm được, nhưng có mức nhỏ hơn đạt trong khi mức ở giữa không đạt. Khuyên thử lại
//   'none'    M4 không đạt nên không có mức bắt đầu. Mời tăng rồi thử lại, không lưu
//   'invalid' bấm nghe thấy ở cả 2 lượt im lặng. Không tính, không lưu
export function findStartLevel({ counts, silentHeard }) {
  if (silentHeard >= SILENT_TURNS) return { level: null, status: 'invalid' }
  const passes = LEVELS.map((level) => counts[level] >= PASS_COUNT)
  const start = passes.lastIndexOf(false) + 1
  if (start === LEVELS.length) return { level: null, status: 'none' }
  const status = start === 0 ? 'at-min' : passes.slice(0, start).includes(true) ? 'uneven' : 'ok'
  return { level: LEVELS[start], status }
}
