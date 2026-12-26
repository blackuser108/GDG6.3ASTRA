// Phát chuông to dần. Nhiều hồ sơ reo cùng lúc thì lần lượt mỗi chuông một tiếng,
// nên âm không chồng lên nhau và không bao giờ vượt mức trần.
import { BEAT_SECONDS, ringGain } from '../logic/alarm.js'
import { STOP_FADE_SECONDS, scheduleTone } from './player.js'

const LOOKAHEAD_SECONDS = 0.6

export function createAlarmPlayer({ ctx, master }) {
  const rings = new Map()
  let nextBeat = 0
  let turn = 0

  // Đặt sẵn tiếng kế tiếp trên đồng hồ của bộ phát âm. Gọi đều đặn vài lần mỗi giây.
  function tick() {
    while (rings.size && nextBeat < ctx.currentTime + LOOKAHEAD_SECONDS) {
      const at = Math.max(nextBeat, ctx.currentTime + 0.05)
      const queue = [...rings.values()]
      const ring = queue[turn++ % queue.length]
      ring.startedAt ??= at
      const gain = ringGain(ring.startGain, at - ring.startedAt)
      ring.beats.push({ at, gain })
      scheduleTone(ctx, ring.bus, { hz: ring.hz, gain, at })
      nextBeat = at + BEAT_SECONDS
    }
  }

  return {
    ids: () => [...rings.keys()],
    tick,
    start(id, { hz, startGain }) {
      const bus = ctx.createGain()
      bus.connect(master)
      rings.set(id, { hz, startGain, bus, beats: [], startedAt: null })
      if (rings.size === 1) nextBeat = 0
      tick()
    },
    // Tắt trong 15 ms. Trả về độ lớn của tiếng gần nhất đã phát.
    stop(id) {
      const ring = rings.get(id)
      if (!ring) return null
      rings.delete(id)
      const now = ctx.currentTime
      ring.bus.gain.setValueAtTime(1, now)
      ring.bus.gain.linearRampToValueAtTime(0, now + STOP_FADE_SECONDS)
      setTimeout(() => ring.bus.disconnect(), 200)
      // Chuông vừa tắt có thể đang chiếm lượt. Chuông còn lại phát ngay khi tiếng trước của nó đã xong.
      const lastBeat = Math.max(0, ...[...rings.values()].map((r) => r.beats.at(-1)?.at ?? 0))
      nextBeat = Math.min(nextBeat, Math.max(now + 0.05, lastBeat + BEAT_SECONDS))
      return ring.beats.findLast((beat) => beat.at <= now)?.gain ?? ring.startGain
    },
  }
}
