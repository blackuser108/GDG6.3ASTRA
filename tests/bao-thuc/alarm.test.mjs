// Số trong file này là dữ liệu giả lập để kiểm tra code, không phải số đo thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CEILING_GAIN, alarmPhase, formatCountdown, isTomorrow, nextTrigger, ringGain } from '../../src/logic/alarm.js'
import {
  addUser, cancelAlarm, loadStore, markRinging, markSilent, saveStore, saveUserProfile, scheduleAlarm, scheduleQuickTest, stopAlarm,
} from '../../src/data/store.js'

const at = (...args) => new Date(...args).getTime()

test('Giờ chưa tới là hôm nay, giờ đã qua hoặc đúng phút này là ngày mai', () => {
  const now = at(2026, 11, 26, 12, 0, 30)
  assert.equal(nextTrigger('12:02', now), at(2026, 11, 26, 12, 2))
  assert.equal(nextTrigger('05:30', now), at(2026, 11, 27, 5, 30))
  assert.equal(nextTrigger('12:00', now), at(2026, 11, 27, 12, 0))
  assert.equal(nextTrigger('00:00', at(2026, 11, 31, 23, 59)), at(2027, 0, 1, 0, 0))
  assert.equal(isTomorrow(nextTrigger('05:30', now), now), true)
  assert.equal(isTomorrow(nextTrigger('12:02', now), now), false)
  assert.equal(formatCountdown(3_725_000), '01:02:05')
})

test('Chuông to dần đều, không bao giờ vượt mức trần', () => {
  const start = 0.001
  assert.ok(Math.abs(ringGain(start, 0) - start) < 1e-12)
  const steps = Array.from({ length: 41 }, (_, i) => ringGain(start, i * 1.5))
  assert.ok(steps.every((g, i) => g <= CEILING_GAIN + 1e-12 && (i === 0 || g >= steps[i - 1] - 1e-12)))
  const ratios = steps.slice(1, 21).map((g, i) => g / steps[i])
  assert.ok(Math.max(...ratios) - Math.min(...ratios) < 1e-9)
  assert.ok(Math.abs(steps[20] - CEILING_GAIN) < 1e-12)
  assert.equal(ringGain(1, 10), CEILING_GAIN)
})

test('Reo tối đa 60 giây, tính từ lúc âm thật sự phát', () => {
  assert.equal(alarmPhase({ triggerAtMs: 1000, rangAt: null }, 999), 'waiting')
  assert.equal(alarmPhase({ triggerAtMs: 1000, rangAt: null }, 1000), 'ringing')
  assert.equal(alarmPhase({ triggerAtMs: 1000, rangAt: null }, 61_000), 'over')
  assert.equal(alarmPhase({ triggerAtMs: 1000, rangAt: 31_000 }, 61_000), 'ringing')
})

const levelGains = { M1: 0.005, M2: 0.01, M3: 0.02, M4: 0.04 }
const PROFILE = {
  level: 'M2', status: 'ok', counts: { M1: 1, M2: 4, M3: 5, M4: 5 }, silentHeard: 0, levelGains,
  device: 'Loa giả lập', systemVolume: null, trials: [], heardTurns: [],
}
function twoUsers() {
  let store = addUser(loadStore({ getItem: () => null }), 'P1')
  const p1 = store.activeUserId
  store = addUser(store, 'P2')
  const p2 = store.activeUserId
  return { store: saveUserProfile(saveUserProfile(store, p1, PROFILE), p2, { ...PROFILE, level: 'M3' }), p1, p2 }
}

test('Thử nhanh không đụng giờ đã đặt, hai hồ sơ không đụng nhau', () => {
  const { store, p1, p2 } = twoUsers()
  let s = scheduleAlarm(store, p1, { timeHHMM: '05:30', triggerAtMs: 5000 })
  s = scheduleAlarm(s, p2, { timeHHMM: '06:45', triggerAtMs: 9000 })
  const before = s.users[p1].alarm
  s = scheduleQuickTest(s, p1, 100)
  s = stopAlarm(s, p1, 'quickTest', { triggerAtMs: 100, status: 'heard', stoppedAt: 200, stoppedGain: 0.02 })
  s = cancelAlarm(s, p2, 'alarm')
  assert.deepEqual(s.users[p1].alarm, before)
  assert.equal(s.users[p2].alarm.status, 'idle')
  assert.equal(s.users[p2].alarm.timeHHMM, '06:45')
  assert.equal(s.alarmLogs.length, 1)
})

test('Chuông bị ngắt giữa chừng thì biết là đang im, phát lại thì tính từ lúc phát lại', () => {
  const { store, p1 } = twoUsers()
  let s = markRinging(scheduleAlarm(store, p1, { timeHHMM: '05:30', triggerAtMs: 5000 }), p1, 'alarm', 5100)
  assert.equal(s.users[p1].alarm.soundAt, 5100)
  s = markSilent(s, p1, 'alarm')
  assert.equal(s.users[p1].alarm.soundAt, null)
  s = markRinging(s, p1, 'alarm', 20_000)
  assert.equal(s.users[p1].alarm.soundAt, 20_000)
  // Giờ tự dừng vẫn tính từ lần phát đầu.
  assert.equal(s.users[p1].alarm.rangAt, 5100)
  const cancelled = cancelAlarm(s, p1, 'alarm')
  assert.equal(markRinging(cancelled, p1, 'alarm', 30_000), cancelled)
  assert.equal(markSilent(cancelled, p1, 'alarm'), cancelled)
})

test('Phản hồi được lưu đủ và chỉ ghi một lần dù hai tab cùng gọi', () => {
  const { store, p1 } = twoUsers()
  let s = scheduleAlarm(store, p1, { timeHHMM: '05:30', triggerAtMs: 5000 })
  // Sửa hồ sơ sau khi hẹn không làm đổi chuông đã hẹn.
  s = saveUserProfile(s, p1, { ...PROFILE, level: 'M4' })
  s = markRinging(s, p1, 'alarm', 5100)
  const stop = { triggerAtMs: 5000, status: 'heard', stoppedAt: 9000, stoppedGain: 0.03 }
  s = stopAlarm(stopAlarm(s, p1, 'alarm', stop), p1, 'alarm', stop)
  assert.equal(s.alarmLogs.length, 1)
  const { id, ...log } = s.alarmLogs[0]
  assert.deepEqual(log, {
    userId: p1, roomId: null, toneHz: 1200, scheduledTime: '05:30', scheduledAt: new Date(5000).toISOString(), isFastDemo: false,
    rangAt: new Date(5100).toISOString(), stoppedAt: new Date(9000).toISOString(), status: 'heard', startGain: 0.01, stoppedGain: 0.03,
  })
  const data = new Map()
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  saveStore(s, storage)
  assert.deepEqual(loadStore(storage).alarmLogs, s.alarmLogs)
})
