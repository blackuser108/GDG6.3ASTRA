import { useEffect, useRef, useState } from 'react'
import {
  DEFAULT_CENTER, MAX_CENTER, MAX_STEP, MIN_CENTER, TOTAL_TURNS,
  buildSelfTest, clampCenter, countSelfTest, findStartLevel, gainForStep, levelGainsAround, stepForGain,
} from '../logic/levels.js'
import { TURN_SECONDS, playPreview, startListening } from '../audio/player.js'
import { Actions, Button, ErrorNote, LevelList, Note, Screen } from './parts.jsx'

const field = 'mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 font-medium'
const DURATION = `${Math.floor((TOTAL_TURNS * TURN_SECONDS) / 60)} phút ${(TOTAL_TURNS * TURN_SECONDS) % 60} giây`

// Một lần thử: chỉnh mức, nghe 22 lượt, xem lại, kết quả. Chỉ gọi onSave khi người dùng bấm lưu.
export default function ListeningTest({ user, defaults, onTurnChange, onLock, onSave, onExit }) {
  const [step, setStep] = useState('setup')
  const [center, setCenter] = useState(defaults.center ?? DEFAULT_CENTER)
  const [device, setDevice] = useState(defaults.device ?? 'Loa laptop')
  const [systemVolume, setSystemVolume] = useState(defaults.systemVolume ?? '')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [turn, setTurn] = useState(0)
  const [heard, setHeard] = useState([])
  const trials = useRef([])
  const levelGains = levelGainsAround(center)
  const run = useRef(null)
  const alive = useRef(true)
  const tag = `Hồ sơ ${user.displayLabel} / Tự nghe thử`

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      run.current?.stop()
    }
  }, [])
  useEffect(() => onTurnChange(step === 'running' ? turn : 0), [step, turn])
  useEffect(() => onLock(step !== 'setup' || !!busy), [step, busy])

  async function preview() {
    setBusy('preview')
    setError('')
    try {
      await playPreview(gainForStep(center))
    } catch (e) {
      setError(e.message)
    }
    if (alive.current) setBusy('')
  }

  async function start(e) {
    e.preventDefault()
    setBusy('start')
    setError('')
    trials.current = buildSelfTest()
    try {
      const started = await startListening({
        gains: trials.current.map((t) => levelGains[t.level] ?? null),
        onTurn: setTurn,
        onDone: () => setStep('review'),
        onInterrupted: () => backToSetup('Âm thanh bị ngắt giữa chừng nên lần thử này không được tính. Hãy thử lại.'),
      })
      if (!alive.current) return started.stop()
      run.current = started
      setTurn(0)
      setHeard([])
      setStep('running')
    } catch (e) {
      setError(e.message)
    }
    setBusy('')
  }

  function backToSetup(message = '') {
    setError(message)
    setStep('setup')
  }

  const toggle = (n) => setHeard((list) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n]))

  if (step === 'setup') {
    return (
      <Screen key="setup" tag={tag} title="Chỉnh tới mức vừa đủ nghe">
        <p className="text-soft">
          Ngồi ở chỗ bạn hay nằm ngủ. Bấm nghe rồi kéo nhỏ dần, tới khi âm chỉ còn vừa đủ nghe. Sona sẽ thử bốn mức quanh mức đó.
        </p>
        <form onSubmit={start}>
          <label className="mt-6 block text-sm font-semibold">
            <span className="flex justify-between">Mức phát <span className="tabular-nums">{center}/{MAX_STEP}</span></span>
            <input type="range" min={MIN_CENTER} max={MAX_CENTER} value={center} disabled={!!busy} onChange={(e) => setCenter(+e.target.value)} className="mt-3 w-full accent-teal" />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button onClick={preview} disabled={!!busy}>{busy === 'preview' ? 'Đang phát…' : 'Nghe mức này'}</Button>
            {center === MIN_CENTER && <small className="text-soft">Vẫn nghe rõ ở mức này thì giảm âm lượng máy.</small>}
            {center === MAX_CENTER && <small className="text-soft">Chưa nghe thấy ở mức này thì tăng âm lượng máy.</small>}
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Thiết bị phát
              <input required maxLength={60} pattern=".*\S.*" title="Nhập tên thiết bị phát" value={device} onChange={(e) => setDevice(e.target.value)} className={field} />
            </label>
            <label className="text-sm font-semibold">
              Âm lượng máy (%), nếu biết
              <input type="number" min="0" max="100" value={systemVolume} onChange={(e) => setSystemVolume(e.target.value)} className={field} />
            </label>
          </div>
          <Note>
            Lần thử có {TOTAL_TURNS} lượt, dài khoảng {DURATION}. Có vài lượt không phát âm, nên chỉ bấm khi thật sự nghe thấy. Giữ nguyên âm lượng máy và chỗ đặt laptop cho tới khi xong.
          </Note>
          {error && <ErrorNote>{error}</ErrorNote>}
          <Actions>
            <Button kind="primary" type="submit" disabled={!!busy}>Bắt đầu nghe thử</Button>
            <Button onClick={onExit} disabled={!!busy}>Về hồ sơ</Button>
          </Actions>
        </form>
      </Screen>
    )
  }

  if (step === 'running') {
    const marked = heard.includes(turn)
    return (
      <Screen key="running" tag={tag} title="Lắng nghe">
        <div className="text-[clamp(54px,6vw,88px)] leading-tight font-semibold tracking-tight tabular-nums">
          {turn || '–'}<span className="text-[0.45em] text-soft">/{TOTAL_TURNS} lượt</span>
        </div>
        <div role="progressbar" aria-label="Tiến độ" aria-valuemin={0} aria-valuemax={TOTAL_TURNS} aria-valuenow={turn} className="my-5 h-[9px] rounded-full bg-[#e6edf0]">
          <div className="h-full rounded-full bg-[#008672]" style={{ width: `${(100 * turn) / TOTAL_TURNS}%` }} />
        </div>
        <Button kind={marked ? 'primary' : 'plain'} aria-pressed={marked} disabled={!turn} onClick={() => toggle(turn)} className="w-full py-7! text-2xl">
          {marked ? 'Đã ghi: có nghe' : 'Tôi nghe thấy'}
        </Button>
        <p className="mt-3 text-soft">Không nghe thấy thì không cần bấm. Bấm nhầm thì bấm lại để bỏ. Xong {TOTAL_TURNS} lượt bạn vẫn sửa được.</p>
        <Actions>
          <Button kind="danger" onClick={() => { run.current.stop(); backToSetup('Đã dừng. Lần thử này không được lưu.') }}>Dừng ngay</Button>
        </Actions>
      </Screen>
    )
  }

  const result = countSelfTest({ trials: trials.current, heardTurns: heard })
  const { level, status } = findStartLevel(result)

  if (step === 'review') {
    return (
      <Screen key="review" tag={tag} title="Xem lại các lượt đã nghe">
        <p className="text-soft">Ô xanh là lượt bạn đã ghi có nghe. Bấm vào ô để sửa. Không nghe thấy lượt nào vẫn nộp được.</p>
        <div className="mt-5 grid grid-cols-5 gap-2.5">
          {trials.current.map((_, i) => {
            const marked = heard.includes(i + 1)
            return (
              <Button key={i} kind={marked ? 'primary' : 'plain'} aria-pressed={marked} aria-label={`Lượt ${i + 1}`} onClick={() => toggle(i + 1)} className="px-0!">
                {i + 1}
              </Button>
            )
          })}
        </div>
        <Actions>
          <Button kind="primary" onClick={() => setStep('result')}>Nộp {heard.length} lượt nghe thấy</Button>
          <Button onClick={() => backToSetup('Đã bỏ lần thử vừa rồi, không lưu.')}>Bỏ, thử lại</Button>
        </Actions>
      </Screen>
    )
  }

  const retry = (change) => {
    setCenter(clampCenter(center + change))
    backToSetup()
  }
  const save = () =>
    onSave({
      level,
      status,
      ...result,
      levelGains,
      device: device.trim(),
      systemVolume: systemVolume === '' ? null : +systemVolume,
      trials: trials.current,
      heardTurns: [...heard].sort((a, b) => a - b),
    })
  const kept = profileKept(user)
  const startText = level && `${level}, mức ${stepForGain(levelGains[level])}/${MAX_STEP}`
  const view = {
    ok: {
      title: `Mức bắt đầu: ${level}`,
      text: 'Đây là mức nhỏ nhất bạn nghe từ 4/5 lượt, và mọi mức to hơn bạn cũng nghe được. Chuông sẽ bắt đầu từ mức này rồi to dần.',
    },
    'at-min': {
      title: 'Có thể còn mức nhỏ hơn',
      text: 'Bạn nghe được cả mức nhỏ nhất của lần thử này, nên Sona chưa tìm được mức nhỏ nhất của bạn.',
      note: center === MIN_CENTER ? 'Mức phát đã thấp nhất. Giảm âm lượng máy rồi thử lại, hoặc lưu tạm M1.' : 'Nên giảm mức rồi thử lại, hoặc lưu tạm M1.',
      retry: ['Giảm mức, thử lại', -4],
    },
    uneven: {
      title: `Mức bắt đầu: ${level}`,
      text: 'Kết quả không đều: bạn nghe được một mức nhỏ nhưng lại bỏ lỡ mức to hơn nó.',
      note: 'Nên thử lại lúc phòng yên hơn. Bạn vẫn có thể lưu kết quả này.',
      retry: ['Thử lại', 0],
    },
    none: {
      title: 'Chưa tìm được mức bạn nghe rõ',
      text: `Mức to nhất chưa đạt 4/5 lượt, nên lần thử này không được lưu.${kept}`,
      note: center === MAX_CENTER ? 'Mức phát đã cao nhất. Tăng nhẹ âm lượng máy hoặc đặt máy gần hơn rồi thử lại.' : 'Tăng mức hoặc đặt máy gần hơn rồi thử lại.',
      retry: ['Tăng mức, thử lại', 4],
    },
    invalid: {
      title: 'Lần thử này không tính',
      text: `Bạn bấm nghe thấy ở cả hai lượt không phát âm, nên số đếm không đáng tin và không được lưu.${kept}`,
      note: 'Thử lại và chỉ bấm khi thật sự nghe thấy.',
      retry: ['Thử lại', 0],
    },
  }[status]

  return (
    <Screen key="result" tag={tag} title={view.title}>
      <p className="text-soft">{view.text}</p>
      {status !== 'invalid' && <LevelList counts={result.counts} levelGains={levelGains} startLevel={level} />}
      <Note>{view.note ?? 'Kết quả chỉ đúng cho lúc bạn đang thức, với thiết bị, âm lượng máy và chỗ đặt này.'}</Note>
      <Actions>
        {view.retry && <Button kind="primary" onClick={() => retry(view.retry[1])}>{view.retry[0]}</Button>}
        {level && <Button kind={view.retry ? 'plain' : 'primary'} onClick={save}>Lưu {startText}</Button>}
        {!view.retry && <Button onClick={() => retry(0)}>Thử lại</Button>}
        <Button onClick={onExit}>{level ? 'Bỏ kết quả' : 'Về hồ sơ'}</Button>
      </Actions>
    </Screen>
  )
}

const profileKept = (user) => (user.profile ? ' Hồ sơ đã lưu trước đó vẫn giữ nguyên.' : '')
