import { useEffect, useRef, useState } from 'react'
import { alarmPhase, ringGain } from '../logic/alarm.js'
import { openOutput } from '../audio/player.js'
import { createAlarmPlayer } from '../audio/alarm-player.js'
import { cancelAlarm, markRinging, markSilent, stopAlarm } from '../data/store.js'

const LOCK = 'sona.alarm'

// Mọi lần hẹn còn hiệu lực của mọi hồ sơ, gồm giờ đã đặt và "Thử sau 5 giây".
export const pendingAlarms = (store) =>
  Object.values(store.users).flatMap((user) =>
    ['alarm', 'quickTest']
      .filter((kind) => user[kind].status !== 'idle')
      .map((kind) => ({ id: `${user.id}:${kind}`, kind, user, ...user[kind] })),
  )

// Theo dõi giờ và phát chuông cho cả trang, dù đang mở hồ sơ nào.
// ready: tab này giữ quyền phát chuông và bộ phát âm đang chạy. Chỉ có được sau một cú bấm.
export function useAlarms(store, commit) {
  const [now, setNow] = useState(Date.now)
  const [audioOn, setAudioOn] = useState(false)
  const [owner, setOwner] = useState(!navigator.locks)
  const [notices, setNotices] = useState([])
  const player = useRef(null)
  const context = useRef(null)
  const holdLock = useRef(null)
  const ready = audioOn && owner
  const pending = pendingAlarms(store)
  const latest = useRef(null)
  latest.current = { pending, ready, owner, commit }

  // Mở hai tab thì chỉ một tab phát chuông. Tab nào được bấm hẹn giờ hoặc bật âm sau cùng thì giữ quyền.
  useEffect(() => {
    if (!navigator.locks) return
    let release = () => {}
    let closed = false
    const hold = (steal) =>
      navigator.locks
        .request(LOCK, { steal }, () => {
          if (closed) return
          setOwner(true)
          return new Promise((done) => (release = done))
        })
        .catch(() => {
          if (closed) return
          setOwner(false)
          hold(false)
        })
    holdLock.current = () => hold(true)
    hold(false)
    return () => {
      closed = true
      release()
    }
  }, [])

  const notify = (alarm, status, details) =>
    setNotices((list) => [...list.filter((n) => n.id !== alarm.id), { id: alarm.id, alarm, status, ...details }])

  function finish(alarm, status, details = {}) {
    player.current?.stop(alarm.id)
    latest.current.commit((s) => stopAlarm(s, alarm.user.id, alarm.kind, { triggerAtMs: alarm.triggerAtMs, status, ...details }))
    notify(alarm, status, details)
  }

  useEffect(() => {
    const worker = new Worker(new URL('../audio/ticker.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = () => {
      const { pending, ready, owner, commit } = latest.current
      const time = Date.now()
      const playing = player.current?.ids() ?? []
      // Chuông đã được tắt ở tab khác, hoặc tab khác vừa giữ quyền phát.
      for (const id of playing) if (!ready || !pending.some((a) => a.id === id)) player.current.stop(id)
      for (const alarm of pending) {
        const phase = alarmPhase(alarm, time)
        if (phase === 'over') finish(alarm, alarm.rangAt ? 'no_response' : 'missed')
        if (phase === 'ringing' && ready && !playing.includes(alarm.id)) {
          player.current.start(alarm.id, { hz: alarm.soundToneHz, startGain: alarm.startGain })
          commit((s) => markRinging(s, alarm.user.id, alarm.kind, time))
        }
        // Tab này giữ quyền phát mà chưa bật được âm thì không tab nào đang kêu.
        if (phase === 'ringing' && owner && !ready && alarm.soundAt) commit((s) => markSilent(s, alarm.user.id, alarm.kind))
      }
      player.current?.tick()
      if (pending.length) setNow(time)
    }
    return () => worker.terminate()
  }, [])

  const ringing = pending.filter((alarm) => alarmPhase(alarm, now) === 'ringing')
  const ringingNames = ringing.map((alarm) => alarm.user.displayLabel).join(', ')
  useEffect(() => {
    document.title = ringingNames ? `Đang reo: ${ringingNames}` : 'Sona'
  }, [ringingNames])

  // Phải gọi trong một cú bấm, nếu không trình duyệt chặn âm.
  async function enable() {
    if (!player.current) {
      const output = await openOutput()
      player.current = createAlarmPlayer(output)
      context.current = output.ctx
      output.ctx.onstatechange = () => {
        setAudioOn(output.ctx.state === 'running')
        if (output.ctx.state !== 'running') output.ctx.resume().catch(() => {})
      }
      setAudioOn(true)
    }
    await context.current.resume()
    if (!latest.current.ready) holdLock.current?.()
  }

  return {
    now,
    ready,
    pending,
    ringing,
    notices,
    enable,
    dismissNotice: (id) => setNotices((list) => list.filter((n) => n.id !== id)),
    cancel: (alarm) => commit((s) => cancelAlarm(s, alarm.user.id, alarm.kind)),
    heard(alarm) {
      const stoppedAt = Date.now()
      // Chuông đang phát ở tab khác thì tính mức theo thời gian đã phát. Đang im thì để trống.
      const elsewhere = alarm.soundAt ? ringGain(alarm.startGain, (stoppedAt - alarm.soundAt) / 1000) : null
      finish(alarm, 'heard', { stoppedAt, stoppedGain: player.current?.stop(alarm.id) ?? elsewhere })
    },
  }
}
