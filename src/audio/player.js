// Phát âm bằng Web Audio API. Phải gọi openOutput() trong một cú bấm của người dùng,
// nếu không trình duyệt sẽ chặn âm.

import { CEILING_GAIN } from '../logic/alarm.js'

export const TONE_SECONDS = 1
export const TURN_SECONDS = 5
const FADE_SECONDS = 0.02
export const STOP_FADE_SECONDS = 0.015

// Mức phát 1–10. Cùng một mức thì cả bốn mẫu có cùng độ lớn tín hiệu.
export const MAX_LEVEL = 10
export const DEFAULT_LEVEL = 4
export const gainForLevel = (level) => CEILING_GAIN * 10 ** ((level - MAX_LEVEL) / 5)
export const levelForGain = (gain) => Math.round(MAX_LEVEL + 5 * Math.log10(gain / CEILING_GAIN))

// To dần và nhỏ dần theo đường cong mượt ở hai đầu để không có tiếng lách tách.
const fadeCurve = (gain, rising) =>
  Float32Array.from({ length: 65 }, (_, i) => {
    const x = rising ? i / 64 : 1 - i / 64
    return (gain * (1 - Math.cos(Math.PI * x))) / 2
  })

export function scheduleTone(ctx, destination, { hz, gain, at, seconds = TONE_SECONDS }) {
  const oscillator = ctx.createOscillator()
  const envelope = ctx.createGain()
  oscillator.frequency.value = hz
  envelope.gain.value = 0
  envelope.gain.setValueCurveAtTime(fadeCurve(gain, true), at, FADE_SECONDS)
  envelope.gain.setValueCurveAtTime(fadeCurve(gain, false), at + seconds - FADE_SECONDS, FADE_SECONDS)
  oscillator.connect(envelope).connect(destination)
  oscillator.start(at)
  oscillator.stop(at + seconds)
}

export async function openOutput() {
  const ctx = new AudioContext()
  await Promise.race([ctx.resume(), new Promise((done) => setTimeout(done, 1500))])
  if (ctx.state !== 'running') {
    ctx.close()
    throw new Error('Trình duyệt chưa cho phát âm. Kiểm tra loa rồi bấm lại.')
  }
  const master = ctx.createGain()
  master.connect(ctx.destination)
  let closed = false
  return {
    ctx,
    master,
    // Tắt trong 15 ms: đủ nhanh để coi là ngay lập tức, đủ chậm để không lách tách.
    close() {
      if (closed) return
      closed = true
      const now = ctx.currentTime
      master.gain.setValueAtTime(1, now)
      master.gain.linearRampToValueAtTime(0, now + STOP_FADE_SECONDS)
      setTimeout(() => ctx.close(), 200)
    },
  }
}

// Âm để chỉnh mức trước khi thử. 1000 Hz, không trùng mẫu nào.
export async function playPreview(level) {
  const output = await openOutput()
  scheduleTone(output.ctx, output.master, {
    hz: 1000,
    gain: gainForLevel(level),
    at: output.ctx.currentTime + 0.05,
  })
  await new Promise((done) => setTimeout(done, TONE_SECONDS * 1000 + 150))
  output.close()
}

// Đặt lịch cả 20 lượt trên đồng hồ của bộ phát âm, nên tab bị chậm cũng không làm lệch âm.
// Mỗi lượt dài 5 giây, âm bắt đầu ở thời điểm ngẫu nhiên để không đoán được theo nhịp.
export async function startListening({ frequencies, gain, onTurn, onDone, onInterrupted }) {
  const output = await openOutput()
  const { ctx, master } = output
  const startAt = ctx.currentTime + 0.5
  frequencies.forEach((hz, i) => {
    scheduleTone(ctx, master, { hz, gain, at: startAt + i * TURN_SECONDS + 0.5 + Math.random() * 1.5 })
  })

  let turn = 0
  const finish = (notify) => {
    clearInterval(timer)
    ctx.onstatechange = null
    output.close()
    notify?.()
  }
  const timer = setInterval(() => {
    const next = Math.floor((ctx.currentTime - startAt) / TURN_SECONDS) + 1
    if (next > frequencies.length) return finish(onDone)
    if (next > turn) onTurn((turn = next))
  }, 50)
  ctx.onstatechange = () => {
    if (ctx.state !== 'running') finish(onInterrupted)
  }
  return { stop: () => finish() }
}
