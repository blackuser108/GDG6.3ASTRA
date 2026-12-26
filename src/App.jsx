import { useEffect, useState } from 'react'
import { FREQUENCIES, REPEATS, assessScores } from './logic/listening.js'
import { MAX_LEVEL, levelForGain } from './audio/player.js'
import {
  STORAGE_KEY, loadStore, saveStore, addUser, setActiveUser, saveUserProfile, setDefaultTone, addCalibrationSession,
} from './data/store.js'
import Sidebar, { NameForm } from './ui/Sidebar.jsx'
import ListeningTest from './ui/ListeningTest.jsx'
import { AlarmNotices, AlarmScreen, EnableSound, RingScreen } from './ui/Alarm.jsx'
import { useAlarms } from './ui/useAlarms.js'
import { Actions, Button, ErrorNote, Note, Screen, ToneList } from './ui/parts.jsx'

// Trình duyệt chặn lưu trữ thì vẫn dùng được trong tab, và giao diện báo rõ hồ sơ sẽ mất.
function openStore() {
  try {
    return { store: loadStore(), blocked: false }
  } catch {
    return { store: loadStore({ getItem: () => null }), blocked: true }
  }
}

export default function App() {
  const [{ store, blocked }, setState] = useState(openStore)
  // Mỗi tab tự nhớ hồ sơ đang mở, nên đổi hồ sơ ở tab khác không làm nhảy tab này.
  const [activeId, setActiveId] = useState(store.activeUserId)
  const [view, setView] = useState('profile') // 'profile' | 'alarm' | 'test'
  const [interrupted, setInterrupted] = useState(false)
  const [turn, setTurn] = useState(0)
  const [locked, setLocked] = useState(false)
  const users = Object.values(store.users)
  const user = store.users[activeId] ?? users[0]
  const profile = user?.profile

  useEffect(() => {
    const refresh = (e) => (e.key === STORAGE_KEY || e.key === null) && setState(openStore())
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])

  // Đọc lại bản mới nhất trước khi sửa, để hai tab đang mở không ghi đè hồ sơ của nhau.
  function commit(change) {
    let next
    try {
      if (blocked) throw new Error('blocked')
      next = change(loadStore())
      saveStore(next)
      setState({ store: next, blocked: false })
    } catch {
      next = change(store)
      setState({ store: next, blocked: true })
    }
    return next
  }
  function add(name) {
    setActiveId(commit((s) => addUser(s, name)).activeUserId)
    setView('profile')
  }
  function switchTo(id) {
    commit((s) => setActiveUser(s, id))
    setActiveId(id)
    if (view === 'test') setView('profile')
  }
  function startTest() {
    setInterrupted(false)
    setView('test')
  }
  function endTest() {
    setView('profile')
    setTurn(0)
    setLocked(false)
  }
  function saveTest(result) {
    commit((s) => saveUserProfile(addCalibrationSession(s, user.id, result), user.id, { ...result, scores: result.counts }))
    endTest()
  }

  const alarms = useAlarms(store, commit)
  const isRinging = alarms.ringing.length > 0
  // Chuông quan trọng hơn lần nghe thử, và hai âm chồng nhau thì kết quả thử không dùng được.
  useEffect(() => {
    if (!isRinging || view !== 'test') return
    endTest()
    setInterrupted(true)
  }, [isRinging])

  const nextAlarm = alarms.pending.find((a) => a.user.id === user?.id && a.kind === 'alarm')
  const badges = Object.fromEntries(alarms.pending.map((a) => [a.user.id, alarms.ringing.includes(a) ? 'Reo' : 'Hẹn']))
  const dial = turn
    ? [`${turn}/${FREQUENCIES.length * REPEATS}`, 'Đang nghe thử']
    : nextAlarm
      ? [user.alarm.timeHHMM, `Báo thức của ${user.displayLabel}`]
      : [profile ? `${profile.defaultToneHz} Hz` : 'Chưa có âm', user ? `Âm của ${user.displayLabel}` : 'Tạo hồ sơ để bắt đầu']

  // Người mới trên cùng laptop khỏi gõ lại tên thiết bị. Mức phát thì không mượn của người khác.
  const lastProfile = profile ?? users.findLast((u) => u.profile)?.profile
  const defaults = lastProfile
    ? {
        deviceInfo: lastProfile.deviceInfo,
        systemVolume: lastProfile.volumeLevel.replace('%', ''),
        level: profile ? levelForGain(profile.gain) : undefined,
      }
    : {}

  return (
    <main className="min-h-screen lg:grid lg:grid-cols-[38%_62%]">
      <Sidebar
        users={users}
        activeId={user?.id}
        dial={dial[0]}
        caption={dial[1]}
        badges={badges}
        locked={locked}
        onSwitch={switchTo}
        onAdd={add}
      />
      <article className="flex flex-col justify-between gap-8 px-[5%] py-6 lg:px-[5vw] lg:py-[4vh]">
        {blocked && <ErrorNote>Trình duyệt đang chặn lưu. Hồ sơ sẽ mất khi đóng tab này.</ErrorNote>}
        {user && !isRinging && view !== 'test' && <Tabs view={view} onChange={setView} />}
        {alarms.pending.length > 0 && !alarms.ready && !isRinging && (
          <EnableSound
            alarms={alarms}
            text={`Đang hẹn giờ cho ${[...new Set(alarms.pending.map((a) => a.user.displayLabel))].join(', ')}, nhưng tab này chưa phát được chuông. Trình duyệt cần bạn bấm một lần.`}
          />
        )}
        {interrupted && <ErrorNote>Lần nghe thử đã bị hủy vì có chuông reo. Kết quả không được lưu.</ErrorNote>}
        {!isRinging && <AlarmNotices alarms={alarms} />}
        {!user ? (
          <Screen key="new" tag="Bắt đầu" title="Tạo hồ sơ nghe của bạn">
            <p className="text-soft">Bạn tự nghe thử một lần, Sona lưu lại để dùng ở mọi phòng.</p>
            <NameForm users={users} onSubmit={add} />
          </Screen>
        ) : isRinging ? (
          <RingScreen alarms={alarms} />
        ) : view === 'test' ? (
          <ListeningTest
            key={user.id}
            user={user}
            defaults={defaults}
            onTurnChange={setTurn}
            onLock={setLocked}
            onSave={saveTest}
            onExit={endTest}
          />
        ) : view === 'alarm' ? (
          <AlarmScreen
            key={user.id}
            user={user}
            logs={store.alarmLogs.filter((log) => log.userId === user.id)}
            alarms={alarms}
            commit={commit}
            onTest={startTest}
          />
        ) : (
          <Profile key={user.id} user={user} onTest={startTest} onAlarm={() => setView('alarm')} onPick={(hz) => commit((s) => setDefaultTone(s, user.id, hz))} />
        )}
        <footer className="border-t border-line pt-4 text-[13px] text-soft">
          Hồ sơ chỉ lưu trong trình duyệt này. Sona không thu mic và không gửi dữ liệu đi đâu. Việc quan trọng thì đặt thêm một báo thức dự phòng.
        </footer>
      </article>
    </main>
  )
}

function Tabs({ view, onChange }) {
  return (
    <nav aria-label="Màn hình" className="flex gap-2">
      {[['profile', 'Âm cá nhân'], ['alarm', 'Báo thức']].map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-current={view === id ? 'page' : undefined}
          onClick={() => onChange(id)}
          className="rounded-xl px-4 py-2 font-semibold text-soft hover:bg-mint-soft aria-[current]:bg-mint-soft aria-[current]:text-teal"
        >
          {label}
        </button>
      ))}
    </nav>
  )
}

function Profile({ user, onTest, onAlarm, onPick }) {
  const { profile } = user
  if (!profile) {
    return (
      <Screen tag={`Hồ sơ ${user.displayLabel}`} title="Chưa có âm cá nhân">
        <p className="text-soft">Nghe thử bốn mẫu âm để biết mẫu nào bạn nghe rõ. Bạn chỉ cần làm một lần, khoảng 2 phút.</p>
        <Actions><Button kind="primary" onClick={onTest}>Tự nghe thử</Button></Actions>
      </Screen>
    )
  }
  const details = [
    ['Thiết bị', profile.deviceInfo],
    ['Mức phát', `${levelForGain(profile.gain)}/${MAX_LEVEL}`],
    ['Âm lượng máy', profile.volumeLevel || 'Không ghi'],
    ['Ngày thử', new Date(profile.testedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })],
  ]
  return (
    <Screen tag={`Hồ sơ ${user.displayLabel}`} title={`Âm đã lưu: ${profile.defaultToneHz} Hz`}>
      <p className="text-soft">Bấm một hàng để đổi âm mặc định. Mẫu dưới 4/5 lượt không chọn được, vì bạn có thể không nghe thấy báo thức.</p>
      <ToneList scores={profile.scores} eligible={assessScores(profile.scores).eligible} selectedHz={profile.defaultToneHz} onSelect={onPick} />
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {details.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[13px] text-soft">{label}</dt>
            <dd className="font-semibold wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <Note>Kết quả đo lúc bạn đang thức. Đổi loa, âm lượng máy hoặc chỗ đặt laptop thì nên thử lại.</Note>
      <Actions>
        <Button kind="primary" onClick={onAlarm}>Đặt báo thức</Button>
        <Button onClick={onTest}>Nghe thử lại</Button>
      </Actions>
    </Screen>
  )
}
