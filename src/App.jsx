import { useEffect, useState } from 'react'
import { FREQUENCIES, REPEATS, assessScores } from './logic/listening.js'
import { MAX_LEVEL, levelForGain } from './audio/player.js'
import {
  STORAGE_KEY, loadStore, saveStore, addUser, setActiveUser, saveUserProfile, setDefaultTone, addCalibrationSession,
} from './data/store.js'
import Sidebar, { NameForm } from './ui/Sidebar.jsx'
import ListeningTest from './ui/ListeningTest.jsx'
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
  const [testing, setTesting] = useState(false)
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
    setTesting(false)
  }
  function switchTo(id) {
    commit((s) => setActiveUser(s, id))
    setActiveId(id)
    setTesting(false)
  }
  function endTest() {
    setTesting(false)
    setTurn(0)
    setLocked(false)
  }
  function saveTest(result) {
    commit((s) => saveUserProfile(addCalibrationSession(s, user.id, result), user.id, { ...result, scores: result.counts }))
    endTest()
  }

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
        dial={turn ? `${turn}/${FREQUENCIES.length * REPEATS}` : profile ? `${profile.defaultToneHz} Hz` : 'Chưa có âm'}
        caption={turn ? 'Đang nghe thử' : user ? `Âm của ${user.displayLabel}` : 'Tạo hồ sơ để bắt đầu'}
        locked={locked}
        onSwitch={switchTo}
        onAdd={add}
      />
      <article className="flex flex-col justify-between gap-8 px-[5%] py-6 lg:px-[5vw] lg:py-[4vh]">
        {blocked && <ErrorNote>Trình duyệt đang chặn lưu. Hồ sơ sẽ mất khi đóng tab này.</ErrorNote>}
        {!user ? (
          <Screen key="new" tag="Bắt đầu" title="Tạo hồ sơ nghe của bạn">
            <p className="text-soft">Bạn tự nghe thử một lần, Sona lưu lại để dùng ở mọi phòng.</p>
            <NameForm users={users} onSubmit={add} />
          </Screen>
        ) : testing ? (
          <ListeningTest
            key={user.id}
            user={user}
            defaults={defaults}
            onTurnChange={setTurn}
            onLock={setLocked}
            onSave={saveTest}
            onExit={endTest}
          />
        ) : (
          <Profile key={user.id} user={user} onTest={() => setTesting(true)} onPick={(hz) => commit((s) => setDefaultTone(s, user.id, hz))} />
        )}
        <footer className="border-t border-line pt-4 text-[13px] text-soft">
          Hồ sơ chỉ lưu trong trình duyệt này. Sona không thu mic và không gửi dữ liệu đi đâu. Việc quan trọng thì đặt thêm một báo thức dự phòng.
        </footer>
      </article>
    </main>
  )
}

function Profile({ user, onTest, onPick }) {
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
      <Actions><Button onClick={onTest}>Nghe thử lại</Button></Actions>
    </Screen>
  )
}
