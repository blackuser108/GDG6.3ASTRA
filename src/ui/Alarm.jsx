import { useState } from 'react'
import { QUICK_TEST_MS, formatCountdown, isTomorrow, nextTrigger } from '../logic/alarm.js'
import { MAX_STEP, stepForGain } from '../logic/levels.js'
import { scheduleAlarm, scheduleQuickTest } from '../data/store.js'
import { Actions, Button, ErrorNote, Note, Screen } from './parts.jsx'

const clock = (at, seconds = false) =>
  new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: seconds ? '2-digit' : undefined })
const day = (at) => `${String(new Date(at).getDate()).padStart(2, '0')}/${String(new Date(at).getMonth() + 1).padStart(2, '0')}`
const dayLabel = (at, now) => `${isTomorrow(at, now) ? 'ngày mai' : 'hôm nay'}, ${day(at)}`
const levelText = (gain) => `mức ${stepForGain(gain)}/${MAX_STEP}`
const titleOf = (alarm) => (alarm.kind === 'quickTest' ? 'Thử nhanh' : alarm.timeHHMM ?? alarm.user.alarm.timeHHMM)

export function AlarmScreen({ user, logs, alarms, commit, onTest }) {
  const [time, setTime] = useState(user.alarm.timeHHMM)
  const [error, setError] = useState('')
  const { now, pending } = alarms
  const mine = pending.filter((alarm) => alarm.user.id === user.id)
  const set = mine.find((alarm) => alarm.kind === 'alarm')
  const quick = mine.find((alarm) => alarm.kind === 'quickTest')
  const tag = `Hồ sơ ${user.displayLabel} / Báo thức`

  if (!user.profile) {
    return (
      <Screen key="empty" tag={tag} title="Cần nghe thử trước">
        <p className="text-soft">Hồ sơ này chưa có mức bắt đầu, nên chưa đặt giờ được. Hãy tự nghe thử để Sona biết bạn nghe được từ mức nào.</p>
        <Actions><Button kind="primary" onClick={onTest}>Tự nghe thử</Button></Actions>
      </Screen>
    )
  }

  // Bật bộ phát âm ngay trong cú bấm này, để tới giờ chuông tự phát được.
  async function arm(change) {
    setError('')
    try {
      await alarms.enable()
      commit(change)
    } catch (e) {
      setError(`Chưa hẹn được. ${e.message}`)
    }
  }
  const quickTest = () => {
    const at = Date.now() + QUICK_TEST_MS
    arm((s) => scheduleQuickTest(s, user.id, at))
  }

  const quickButton = (
    <Button onClick={quickTest} disabled={!!quick}>
      {quick ? `Thử nhanh sau ${formatCountdown(quick.triggerAtMs - now).slice(-2)} giây` : 'Thử sau 5 giây'}
    </Button>
  )
  const reminder = (
    <Note>
      Giữ tab này mở, cắm sạc và tắt chế độ ngủ của máy. Đóng tab hoặc máy ngủ thì chuông không reo. Việc quan trọng thì đặt thêm một báo thức khác.
    </Note>
  )

  if (set) {
    return (
      <Screen key="armed" tag={tag} title={`Đã hẹn ${set.user.alarm.timeHHMM}`}>
        <div className="text-[clamp(54px,6vw,88px)] leading-tight font-semibold tracking-tight tabular-nums">{formatCountdown(set.triggerAtMs - now)}</div>
        <p className="text-soft">
          Reo lúc {clock(set.triggerAtMs)} {dayLabel(set.triggerAtMs, now)}. Bắt đầu từ {levelText(set.startGain)}, rồi to dần.
        </p>
        {error && <ErrorNote>{error}</ErrorNote>}
        {reminder}
        <Actions>
          <Button kind="danger" onClick={() => alarms.cancel(set)}>Hủy hẹn giờ</Button>
          {quickButton}
        </Actions>
        <Logs logs={logs} />
      </Screen>
    )
  }

  const at = time && nextTrigger(time, Date.now())
  return (
    <Screen key="idle" tag={tag} title={`Hẹn giờ cho ${user.displayLabel}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          arm((s) => scheduleAlarm(s, user.id, { timeHHMM: time, triggerAtMs: nextTrigger(time, Date.now()) }))
        }}
      >
        <label className="mt-4 block text-sm font-semibold">
          Giờ báo thức
          <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className="mt-1.5 block w-full rounded-xl border border-line bg-white px-4 py-3 text-4xl font-medium" />
        </label>
        <p className="mt-3 text-soft">
          {at ? `Sẽ reo lúc ${clock(at)} ${dayLabel(at, Date.now())}. ` : 'Chọn giờ để hẹn. '}
          Chuông bắt đầu từ {levelText(user.profile.gain)}, to dần trong 30 giây, tự dừng sau 60 giây.
        </p>
        {error && <ErrorNote>{error}</ErrorNote>}
        {reminder}
        <Actions>
          <Button kind="primary" type="submit">Hẹn giờ</Button>
          {quickButton}
        </Actions>
      </form>
      <Logs logs={logs} />
    </Screen>
  )
}

const outcome = {
  heard: (log) => `Đã nghe lúc ${clock(log.stoppedAt, true)}${log.stoppedGain ? `, ở ${levelText(log.stoppedGain)}` : ''}`,
  no_response: () => 'Không phản hồi, tự dừng sau 60 giây',
  missed: () => 'Bị lỡ, chuông chưa phát được',
}

function Logs({ logs }) {
  if (!logs.length) return null
  return (
    <section className="mt-8">
      <h2 className="font-semibold">Các lần reo gần đây</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {logs.slice(-5).reverse().map((log) => (
          <li key={log.id} className="py-3 text-[15px]">
            <b className="font-semibold">{log.isFastDemo ? 'Thử nhanh' : `Hẹn ${log.scheduledTime}`}</b>
            <span className="text-soft">
              {' '}· {day(log.scheduledAt)} · {log.rangAt ? `Reo lúc ${clock(log.rangAt, true)}` : `Đáng ra reo lúc ${clock(log.scheduledAt, true)}`}
            </span>
            <br />
            {outcome[log.status](log)}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function RingScreen({ alarms }) {
  const { ringing, ready } = alarms
  return (
    <Screen tag="Đang reo" title={ringing.length > 1 ? `${ringing.length} chuông đang reo` : `Dậy thôi, ${ringing[0].user.displayLabel}!`}>
      {!ready && <EnableSound alarms={alarms} text="Chuông đã tới giờ nhưng tab này chưa phát âm. Bấm để nghe chuông." />}
      {ringing.map((alarm) => (
        <div key={alarm.id} className="my-5 rounded-2xl border border-line bg-white p-5">
          <p className="text-sm font-semibold text-teal">Chuông của {alarm.user.displayLabel}</p>
          <p className="text-[clamp(44px,5vw,72px)] leading-tight font-semibold tracking-tight tabular-nums">{titleOf(alarm)}</p>
          <Button kind="primary" onClick={() => alarms.heard(alarm)} className="mt-3 w-full py-6! text-2xl">Đã nghe</Button>
        </div>
      ))}
      <p className="text-soft">Chuông to dần và tự dừng sau 60 giây.</p>
    </Screen>
  )
}

// Trình duyệt chặn âm cho tới khi có một cú bấm, nên sau khi tải lại trang phải hỏi người dùng.
export function EnableSound({ alarms, text }) {
  const [error, setError] = useState('')
  return (
    <div role="alert" className="rounded-2xl border-2 border-rust bg-white px-5 py-4">
      <p className="font-semibold text-rust">{text}</p>
      {error && <p className="mt-1">{error}</p>}
      <Button kind="primary" className="mt-3" onClick={() => alarms.enable().catch((e) => setError(e.message))}>Bật âm cho chuông</Button>
    </div>
  )
}

export function AlarmNotices({ alarms }) {
  const text = ({ alarm, status, stoppedAt, stoppedGain }) =>
    `${alarm.user.displayLabel} · ${titleOf(alarm)}: ${outcome[status]({ stoppedAt, stoppedGain })}.`
  return alarms.notices.map((notice) => (
    <div key={notice.id} role="status" className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-white px-5 py-3">
      <span className={notice.status === 'heard' ? '' : 'font-semibold text-rust'}>{text(notice)}</span>
      <Button className="py-2!" onClick={() => alarms.dismissNotice(notice.id)}>Đóng</Button>
    </div>
  ))
}
