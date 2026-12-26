import { useEffect, useRef, useState } from 'react'
import { MAX_STEP, REPEATS, TONE_HZ, stepForGain } from '../logic/levels.js'
import {
  MAX_PEERS, NORMAL, NORMAL_GAIN, ROOM_TURNS, SAVED, buildRoomTrial, countRoomTrial, peerTotal, verifyAgainstNormal,
} from '../logic/room-trial.js'
import { TURN_SECONDS, startListening } from '../audio/player.js'
import { newTrialId } from '../data/store.js'
import { Actions, Button, ErrorNote, Note, Screen, TurnGrid } from './parts.jsx'

const field = 'mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 font-medium'
const TAG = 'Thử trong phòng'
// Chuông reo giữa chừng sẽ làm hỏng lần thử, nên không cho bắt đầu khi sắp tới giờ.
const QUIET_MS = 10 * 60_000

// Tách riêng để màn chính chỉ mở khi đã có người đặt chuông, kể cả khi hồ sơ đó vừa được lưu ở tab khác.
export default function RoomTrial(props) {
  if (props.users.length >= 2 && props.users.some((u) => u.profile)) return <Trial {...props} />
  return (
    <Screen key="empty" tag={TAG} title="Cần ít nhất hai người">
      <p className="text-soft">
        Cần một người đã tự nghe thử để làm người đặt chuông, và ít nhất một bạn cùng phòng có hồ sơ trên máy này. Bạn cùng phòng chưa cần đo.
      </p>
    </Screen>
  )
}

// Cả phòng cùng nghe một máy, rồi lần lượt từng người nhập riêng. Đủ người mới tính và lưu.
function Trial({ users, activeUser, history, pending, onTurnChange, onLock, onSave, onRaise }) {
  const setters = users.filter((u) => u.profile)
  const [step, setStep] = useState('setup')
  const [setterId, setSetterId] = useState(activeUser.profile ? activeUser.id : setters[0]?.id)
  const [peerIds, setPeerIds] = useState([])
  const [distances, setDistances] = useState({})
  const setter = users.find((u) => u.id === setterId)
  const [device, setDevice] = useState(setter?.profile.device ?? '')
  const [systemVolume, setSystemVolume] = useState(setter?.profile.systemVolume ?? '')
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [turn, setTurn] = useState(0)
  const [responses, setResponses] = useState({})
  const [entering, setEntering] = useState(null)
  const [heard, setHeard] = useState([])
  const [result, setResult] = useState(null)
  const session = useRef(null)
  const run = useRef(null)
  const alive = useRef(true)
  const nameOf = (id) => users.find((u) => u.id === id)?.displayLabel ?? 'Hồ sơ đã xóa'

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      run.current?.stop()
    }
  }, [])
  useEffect(() => onTurnChange(step === 'running' ? turn : 0), [step, turn])
  useEffect(() => onLock(busy || step === 'running' || step === 'entry'), [step, busy])

  const chooseSetter = (id) => {
    const { profile } = users.find((u) => u.id === id)
    setSetterId(id)
    setPeerIds((list) => list.filter((x) => x !== id))
    setDevice(profile.device)
    setSystemVolume(profile.systemVolume ?? '')
  }
  const togglePeer = (id) => setPeerIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
  const participants = [setterId, ...peerIds]

  async function start(e) {
    e.preventDefault()
    if (!peerIds.length) return setError('Chọn ít nhất một bạn cùng phòng.')
    if (pending.some((alarm) => alarm.triggerAtMs - Date.now() < QUIET_MS)) {
      return setError('Có báo thức sẽ reo trong 10 phút tới. Hủy báo thức đó rồi thử, để chuông không làm hỏng kết quả.')
    }
    setBusy(true)
    setError('')
    const trials = buildRoomTrial()
    const { level, gain } = setter.profile
    session.current = {
      setterId,
      participants,
      distancesCm: Object.fromEntries(participants.map((id) => [id, +distances[id]])),
      device: device.trim(),
      systemVolume: +systemVolume,
      level,
      savedGain: gain,
      normalGain: NORMAL_GAIN,
      toneHz: TONE_HZ,
      trials,
    }
    try {
      const started = await startListening({
        gains: trials.map((t) => (t.sampleId === SAVED ? gain : NORMAL_GAIN)),
        onTurn: setTurn,
        onDone: () => setStep('entry'),
        onInterrupted: () => backToSetup('Âm thanh bị ngắt giữa chừng nên lần thử này không được tính. Hãy thử lại.'),
      })
      if (!alive.current) return started.stop()
      run.current = started
      session.current.startedAt = new Date().toISOString()
      setTurn(0)
      setResponses({})
      setStep('running')
    } catch (err) {
      setError(err.message)
    }
    setBusy(false)
  }
  function backToSetup(message = '') {
    setError(message)
    setEntering(null)
    setStep('setup')
  }

  function submit() {
    const next = { ...responses, [entering]: [...heard].sort((a, b) => a - b) }
    setResponses(next)
    setEntering(null)
    if (Object.keys(next).length < session.current.participants.length) return
    const counts = countRoomTrial({ trials: session.current.trials, responses: next })
    const verdict = verifyAgainstNormal({ saved: counts[SAVED], normal: counts[NORMAL], setterId: session.current.setterId })
    const trial = { id: newTrialId(), roomId: null, ...session.current, completedAt: new Date().toISOString(), responses: next, counts, ...verdict }
    onSave(trial)
    setResult(trial)
    setStep('result')
  }

  if (step === 'setup') {
    const { profile } = setter
    const changed = profile.device !== device.trim() || (systemVolume !== '' && profile.systemVolume !== +systemVolume)
    return (
      <Screen key="setup" tag={TAG} title="Cả phòng cùng nghe">
        <p className="text-soft">
          Máy phát {ROOM_TURNS} lượt, trộn mức đã lưu của người đặt chuông với chuông thường. Mỗi người ở đúng chỗ mình ngủ và nhớ lượt nào nghe thấy.
        </p>
        <form onSubmit={start}>
          <label className="mt-5 block text-sm font-semibold">
            Người đặt chuông
            <select value={setterId} onChange={(e) => chooseSetter(e.target.value)} disabled={busy} className={field}>
              {setters.map((u) => (
                <option key={u.id} value={u.id}>{u.displayLabel} · {u.profile.level}, mức {stepForGain(u.profile.gain)}/{MAX_STEP}</option>
              ))}
            </select>
          </label>
          <fieldset className="mt-5" disabled={busy}>
            <legend className="text-sm font-semibold">Bạn cùng phòng, từ 1 đến {MAX_PEERS} người</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {users.filter((u) => u.id !== setterId).map((u) => {
                const picked = peerIds.includes(u.id)
                return (
                  <Button key={u.id} kind={picked ? 'primary' : 'plain'} aria-pressed={picked} disabled={!picked && peerIds.length >= MAX_PEERS} onClick={() => togglePeer(u.id)}>
                    {u.displayLabel}
                  </Button>
                )
              })}
            </div>
          </fieldset>
          <fieldset className="mt-5" disabled={busy}>
            <legend className="text-sm font-semibold">Khoảng cách tới máy (cm)</legend>
            <div className="mt-1 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {participants.map((id) => (
                <label key={id} className="text-sm">
                  {nameOf(id)}
                  <input type="number" required min="1" max="2000" value={distances[id] ?? ''} onChange={(e) => setDistances({ ...distances, [id]: e.target.value })} className={field} />
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Thiết bị phát
              <input required maxLength={60} pattern=".*\S.*" title="Nhập tên thiết bị phát" value={device} onChange={(e) => setDevice(e.target.value)} className={field} />
            </label>
            <label className="text-sm font-semibold">
              Âm lượng máy (%)
              <input type="number" required min="0" max="100" value={systemVolume} onChange={(e) => setSystemVolume(e.target.value)} className={field} />
            </label>
          </div>
          {changed && (
            <ErrorNote>
              Khác lúc {setter.displayLabel} tự nghe thử ({profile.device}, {profile.systemVolume === null ? 'không ghi âm lượng máy' : `âm lượng máy ${profile.systemVolume}%`}). Mức đã lưu có thể không còn đúng.
            </ErrorNote>
          )}
          <label className="mt-5 flex items-start gap-3">
            <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-5 accent-teal" />
            <span>Mọi người đã đồng ý tham gia và biết có thể dừng bất cứ lúc nào.</span>
          </label>
          <Note>Đặt máy gần người đặt chuông. Lần thử dài khoảng {ROOM_TURNS * TURN_SECONDS} giây. Không nói hay ra hiệu cho nhau trong lúc nghe.</Note>
          {error && <ErrorNote>{error}</ErrorNote>}
          <Actions><Button kind="primary" type="submit" disabled={busy}>Bắt đầu phát</Button></Actions>
        </form>
        <History history={history} nameOf={nameOf} />
      </Screen>
    )
  }

  if (step === 'running') {
    return (
      <Screen key="running" tag={TAG} title="Lắng nghe">
        <p className="text-soft">Nhớ hoặc khoanh vào phiếu số của lượt bạn nghe thấy.</p>
        <div className="my-4 text-center text-[clamp(160px,28vw,360px)] leading-none font-bold tabular-nums">{turn || '–'}</div>
        <p className="text-center text-xl text-soft">trên {ROOM_TURNS} lượt</p>
        <Actions>
          <Button kind="danger" onClick={() => { run.current.stop(); backToSetup('Đã dừng. Lần thử này không được lưu.') }}>Dừng ngay</Button>
        </Actions>
      </Screen>
    )
  }

  if (step === 'entry' && entering) {
    return (
      <Screen key={`entry-${entering}`} tag={TAG} title={`${nameOf(entering)} nhập một mình`}>
        <p className="text-soft">Chọn những lượt bạn nghe thấy. Không nghe thấy lượt nào vẫn nộp được. Nộp rồi thì không sửa được nữa.</p>
        <TurnGrid total={ROOM_TURNS} heard={heard} onChange={setHeard} />
        <Actions>
          <Button kind="primary" onClick={submit}>Nộp {heard.length} lượt nghe thấy</Button>
          <Button onClick={() => setEntering(null)}>Quay lại, chưa nộp</Button>
        </Actions>
      </Screen>
    )
  }

  if (step === 'entry') {
    const waiting = session.current.participants.filter((id) => !responses[id])
    return (
      <Screen key="entry" tag={TAG} title={`Còn ${waiting.length} người chưa nhập`}>
        <p className="text-soft">Lần lượt đưa máy cho từng người. Người khác không nhìn màn hình. Đủ người thì Sona mới hiện kết quả.</p>
        <ul className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white px-5">
          {session.current.participants.map((id) => (
            <li key={id} className="flex items-center justify-between gap-3 py-3.5">
              <b className="font-semibold">{nameOf(id)}</b>
              {responses[id] ? <span className="text-sm font-semibold text-teal">Đã nộp</span> : <Button onClick={() => { setHeard([]); setEntering(id) }}>{nameOf(id)} nhập</Button>}
            </li>
          ))}
        </ul>
        <Actions><Button kind="danger" onClick={() => backToSetup('Đã bỏ lần thử vừa rồi, không lưu.')}>Bỏ lần thử này</Button></Actions>
      </Screen>
    )
  }

  const current = users.find((u) => u.id === result.setterId)
  const setterFailed = !result.checks.setterHeard || !result.checks.setterNotWorse
  const canRaise = setterFailed && current?.profile?.level === result.level && result.level !== 'M4'
  return (
    <Screen key="result" tag={TAG} title={result.passed ? 'Mức đã lưu đạt cả ba điều kiện' : 'Mức đã lưu chưa đạt'}>
      <TrialResult trial={result} nameOf={nameOf} />
      {!result.passed && (
        <Note>
          {setterFailed
            ? canRaise ? 'Nên tăng một mức rồi thử lại, hoặc dùng chuông thường.' : 'Nên dùng chuông thường, hoặc tự nghe thử lại để tìm mức to hơn.'
            : 'Người đặt chuông vẫn nghe tốt, nhưng các bạn không nghe ít hơn. Nên dùng chuông thường, hoặc đặt máy gần người đặt chuông hơn rồi thử lại.'}
          {' '}Hồ sơ của {nameOf(result.setterId)} chưa bị thay đổi.
        </Note>
      )}
      <Actions>
        {canRaise && <Button kind="primary" onClick={() => { onRaise(result.setterId); backToSetup() }}>Tăng {nameOf(result.setterId)} lên một mức</Button>}
        <Button kind={canRaise ? 'plain' : 'primary'} onClick={() => backToSetup()}>Thử lần nữa</Button>
      </Actions>
    </Screen>
  )
}

const CHECKS = [
  ['setterHeard', 'Người đặt chuông nghe mức đã lưu từ 4/5 lượt'],
  ['setterNotWorse', 'Số đó không thấp hơn chuông thường'],
  ['peersLower', 'Tổng lượt nghe của các bạn thấp hơn chuông thường'],
]

function TrialResult({ trial, nameOf }) {
  const peers = trial.participants.filter((id) => id !== trial.setterId)
  const rows = [['Trước: chuông thường', NORMAL], ['Sau: mức đã lưu', SAVED]]
  const cell = 'border-b border-line px-2 py-3 text-center tabular-nums'
  return (
    <>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-[15px]">
          <thead>
            <tr className="text-sm">
              <th className={cell + ' text-left!'}>Số lượt nghe thấy</th>
              <th className={cell}>{nameOf(trial.setterId)}<br /><span className="font-normal text-soft">đặt chuông<br />{trial.distancesCm[trial.setterId]}&nbsp;cm</span></th>
              {peers.map((id) => <th key={id} className={cell}>{nameOf(id)}<br /><span className="font-normal text-soft">{trial.distancesCm[id]}&nbsp;cm</span></th>)}
              <th className={cell}>Tổng các bạn</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, key]) => (
              <tr key={key} className={key === SAVED ? 'bg-mint-soft' : ''}>
                <th scope="row" className={cell + ' text-left! font-semibold'}>{label}</th>
                {[trial.setterId, ...peers].map((id) => <td key={id} className={cell}>{trial.counts[key][id]}/{REPEATS}</td>)}
                <td className={cell + ' font-semibold'}>{peerTotal(trial.counts[key], trial.setterId)}/{REPEATS * peers.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-5 space-y-1.5">
        {CHECKS.map(([key, label]) => (
          <li key={key} className={trial.checks[key] ? '' : 'font-semibold text-rust'}>{trial.checks[key] ? 'Đạt' : 'Không đạt'}: {label}</li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-soft">
        Thứ tự phát (S là mức đã lưu, T là chuông thường): {trial.trials.map((t) => (t.sampleId === SAVED ? 'S' : 'T')).join(' ')}.
        Mức đã lưu {trial.level}, mức {stepForGain(trial.savedGain)}/{MAX_STEP}. {trial.device}, âm lượng máy {trial.systemVolume}%.
        Đo lúc {new Date(trial.startedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}, khi mọi người đang thức.
      </p>
    </>
  )
}

function History({ history, nameOf }) {
  if (!history.length) return null
  return (
    <section className="mt-10">
      <h2 className="font-semibold">Các lần đã đo</h2>
      {[...history].reverse().map((trial) => (
        <details key={trial.id} className="mt-2.5 rounded-xl border border-line bg-white px-4 py-3">
          <summary className="cursor-pointer font-semibold">
            {new Date(trial.startedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · {nameOf(trial.setterId)} đặt chuông · {trial.passed ? 'Đạt' : 'Chưa đạt'}
          </summary>
          <TrialResult trial={trial} nameOf={nameOf} />
        </details>
      ))}
    </section>
  )
}
