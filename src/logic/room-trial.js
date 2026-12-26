// Luật thử trong phòng: mức đã lưu so với chuông thường. Chạy được bằng Node.
import { CEILING_GAIN } from './alarm.js'
import { PASS_COUNT, REPEATS } from './levels.js'

export const SAVED = 'SAVED' // mức đã lưu của người đặt chuông
export const NORMAL = 'NORMAL' // chuông thường
export const ROOM_TURNS = 2 * REPEATS
export const MAX_PEERS = 3

// Chuông thường là cùng âm, luôn phát ở mức trần. Giữ nguyên trong mọi lần đo để so công bằng.
export const NORMAL_GAIN = CEILING_GAIN

// Trả về [{ turn: 1, sampleId: 'NORMAL' }, ...]: mỗi loại 5 lượt, đã xáo trộn.
export function buildRoomTrial(random = Math.random) {
  const order = [...Array(REPEATS).fill(SAVED), ...Array(REPEATS).fill(NORMAL)]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order.map((sampleId, i) => ({ turn: i + 1, sampleId }))
}

// responses: { P1: [1, 4], P2: [] }, số thứ tự các lượt từng người nghe thấy.
export function countRoomTrial({ trials, responses }) {
  const heardAt = (sampleId, heard) => trials.filter((t) => t.sampleId === sampleId && heard.includes(t.turn)).length
  const row = (sampleId) =>
    Object.fromEntries(Object.entries(responses).map(([id, heard]) => [id, heardAt(sampleId, heard)]))
  return { [SAVED]: row(SAVED), [NORMAL]: row(NORMAL) }
}

export const peerTotal = (row, setterId) =>
  Object.entries(row).reduce((total, [id, n]) => (id === setterId ? total : total + n), 0)

// Mức đã lưu chỉ đạt khi đủ cả ba điều kiện.
export function verifyAgainstNormal({ saved, normal, setterId }) {
  const checks = {
    setterHeard: saved[setterId] >= PASS_COUNT,
    setterNotWorse: saved[setterId] >= normal[setterId],
    peersLower: peerTotal(saved, setterId) < peerTotal(normal, setterId),
  }
  return { passed: Object.values(checks).every(Boolean), checks }
}
