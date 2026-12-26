// Luật hẹn giờ và chuông to dần. Không dùng React, window hay localStorage, chạy được bằng Node.

export const QUICK_TEST_MS = 5000
// Chuông tự dừng sau 60 giây. Trễ quá 60 giây mà chưa phát được âm thì tính là lỡ, không reo bù.
export const RING_MS = 60_000
export const RAMP_SECONDS = 30
export const BEAT_SECONDS = 1.5
// Độ lớn tín hiệu cao nhất mà Sona được phép phát, dùng chung cho nghe thử và báo thức.
export const CEILING_GAIN = 0.15

// Lần tới đồng hồ chỉ giờ này. Giờ đã qua, kể cả đúng phút hiện tại, thì tính ngày mai.
export function nextTrigger(timeHHMM, now) {
  const [hours, minutes] = timeHHMM.split(':').map(Number)
  const at = new Date(now)
  at.setHours(hours, minutes, 0, 0)
  if (at.getTime() <= now) at.setDate(at.getDate() + 1)
  return at.getTime()
}

export const isTomorrow = (at, now) => new Date(at).toDateString() !== new Date(now).toDateString()

export function formatCountdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

// Trạng thái của một lần hẹn. rangAt: lúc âm thật sự bắt đầu phát, null nếu chưa phát được.
//   'waiting' chưa tới giờ, 'ringing' đang trong 60 giây reo, 'over' đã hết giờ reo
export function alarmPhase({ triggerAtMs, rangAt }, now) {
  if (now < triggerAtMs) return 'waiting'
  return now - (rangAt ?? triggerAtMs) < RING_MS ? 'ringing' : 'over'
}

// Độ lớn sau một số giây kể từ lúc reo: từ mức đã lưu lên mức trần trong 30 giây, rồi giữ nguyên.
// Tăng theo tỉ lệ đều nhau vì tai nghe theo tỉ lệ, không theo hiệu số.
export function ringGain(startGain, elapsedSeconds, ceiling = CEILING_GAIN) {
  const start = Math.min(startGain, ceiling)
  const progress = Math.min(1, Math.max(0, elapsedSeconds / RAMP_SECONDS))
  return start * (ceiling / start) ** progress
}
