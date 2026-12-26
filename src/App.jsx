import { useEffect, useState } from 'react'
import { MAX_STEP, TOTAL_TURNS, centerOf, stepForGain } from './logic/levels.js'
import {
  STORAGE_KEY, loadStore, saveStore, addRoomTrial, addUser, raiseStartLevel, saveUserProfile, setActiveUser,
} from './data/store.js'
import { ROOM_TURNS } from './logic/room-trial.js'
import Sidebar, { NameForm } from './ui/Sidebar.jsx'
import ListeningTest from './ui/ListeningTest.jsx'
import { AlarmNotices, AlarmScreen, EnableSound, RingScreen } from './ui/Alarm.jsx'
import Rooms, { invitesOf } from './ui/Rooms.jsx'
import RoomTrial from './ui/RoomTrial.jsx'
import { useAlarms } from './ui/useAlarms.js'
import { Actions, Button, ErrorNote, LevelList, Note, Screen } from './ui/parts.jsx'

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
  const [view, setView] = useState('profile') // 'profile' | 'room' | 'alarm' | 'trial' | 'test'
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
    commit((s) => saveUserProfile(s, user.id, result))
    endTest()
  }

  const alarms = useAlarms(store, commit)
  const isRinging = alarms.ringing.length > 0
  // Chuông quan trọng hơn lần nghe thử, và hai âm chồng nhau thì kết quả thử không dùng được.
  useEffect(() => {
    if (!isRinging || !locked) return
    endTest()
    setInterrupted(true)
  }, [isRinging])

  const nextAlarm = alarms.pending.find((a) => a.user.id === user?.id && a.kind === 'alarm')
  const badges = Object.fromEntries(alarms.pending.map((a) => [a.user.id, alarms.ringing.includes(a) ? 'Reo' : 'Hẹn']))
  const dial = turn
    ? [`${turn}/${view === 'trial' ? ROOM_TURNS : TOTAL_TURNS}`, 'Đang nghe thử']
    : nextAlarm
      ? [user.alarm.timeHHMM, `Báo thức của ${user.displayLabel}`]
      : [profile ? `Mức ${stepForGain(profile.gain)}/${MAX_STEP}` : 'Chưa đo', user ? `Hồ sơ ${user.displayLabel}` : 'Tạo hồ sơ để bắt đầu']

  // Người mới trên cùng laptop khỏi gõ lại tên thiết bị. Mức phát thì không mượn của người khác.
  const lastProfile = profile ?? users.findLast((u) => u.profile)?.profile
  const defaults = lastProfile
    ? {
        device: lastProfile.device,
        systemVolume: lastProfile.systemVolume ?? '',
        center: profile ? centerOf(profile.levelGains) : undefined,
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
        {user && !isRinging && !locked && view !== 'test' && <Tabs view={view} onChange={setView} invites={invitesOf(store, user.id)} />}
        {alarms.pending.length > 0 && !alarms.ready && !isRinging && (
          <EnableSound
            alarms={alarms}
            text={`Đang hẹn giờ cho ${[...new Set(alarms.pending.map((a) => a.user.displayLabel))].join(', ')}, nhưng tab này chưa phát được chuông. Trình duyệt cần bạn bấm một lần.`}
          />
        )}
        {interrupted && <ErrorNote>Lần thử đã bị hủy vì có chuông reo. Kết quả không được lưu.</ErrorNote>}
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
        ) : view === 'room' ? (
          <Rooms key={user.id} store={store} user={user} commit={commit} onTest={startTest} />
        ) : view === 'trial' ? (
          <RoomTrial
            users={users}
            activeUser={user}
            history={store.roomTrials}
            pending={alarms.pending}
            onTurnChange={setTurn}
            onLock={setLocked}
            onSave={(trial) => commit((s) => addRoomTrial(s, trial))}
            onRaise={(id) => commit((s) => raiseStartLevel(s, id))}
          />
        ) : (
          <Profile key={user.id} user={user} onTest={startTest} onAlarm={() => setView('alarm')} />
        )}
        <footer className="border-t border-line pt-4 text-[13px] text-soft">
          Hồ sơ chỉ lưu trong trình duyệt này. Sona không thu mic và không gửi dữ liệu đi đâu. Việc quan trọng thì đặt thêm một báo thức dự phòng.
        </footer>
      </article>
    </main>
  )
}

function Tabs({ view, onChange, invites }) {
  return (
    <nav aria-label="Màn hình" className="flex flex-wrap gap-2">
      {[['profile', 'Mức nghe'], ['room', invites ? `Phòng · ${invites} lời mời` : 'Phòng'], ['alarm', 'Báo thức'], ['trial', 'Thử trong phòng']].map(([id, label]) => (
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

const PROFILE_TEXT = {
  ok: 'Đây là mức nhỏ nhất bạn nghe rõ. Chuông bắt đầu từ mức này rồi to dần.',
  'at-min': 'Bạn nghe được cả mức nhỏ nhất đã thử, nên có thể còn mức nhỏ hơn. Nên giảm mức và thử lại.',
  raised: 'Bạn đã tự tăng một mức sau khi thử trong phòng. Chuông bắt đầu từ mức này rồi to dần.',
  uneven: 'Kết quả không đều giữa các mức. Nên thử lại lúc phòng yên hơn.',
}

function Profile({ user, onTest, onAlarm }) {
  const { profile } = user
  if (!profile) {
    return (
      <Screen tag={`Hồ sơ ${user.displayLabel}`} title="Tìm mức nhỏ nhất bạn nghe được">
        {user.outdated && <ErrorNote>Hồ sơ này được đo bằng cách cũ nên không dùng được nữa. Hãy nghe thử lại.</ErrorNote>}
        <p className="text-soft">Nghe thử bốn mức to nhỏ khác nhau, khoảng 2 phút. Chuông của bạn sẽ bắt đầu từ mức tìm được rồi to dần.</p>
        <Actions><Button kind="primary" onClick={onTest}>Tự nghe thử</Button></Actions>
      </Screen>
    )
  }
  const details = [
    ['Mức bắt đầu', `${stepForGain(profile.gain)}/${MAX_STEP}`],
    ['Thiết bị', profile.device],
    ['Âm lượng máy', profile.systemVolume === null ? 'Không ghi' : `${profile.systemVolume}%`],
    ['Ngày thử', new Date(profile.testedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })],
  ]
  return (
    <Screen tag={`Hồ sơ ${user.displayLabel}`} title={`Mức bắt đầu: ${profile.level}`}>
      <p className="text-soft">{PROFILE_TEXT[profile.status]}</p>
      <LevelList counts={profile.counts} levelGains={profile.levelGains} startLevel={profile.level} />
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
