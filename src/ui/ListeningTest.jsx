import { useEffect, useRef, useState } from 'react'
import { FREQUENCIES, REPEATS, buildShuffledTrials, computeUserCounts, assessScores } from '../logic/listening.js'
import { DEFAULT_LEVEL, MAX_LEVEL, gainForLevel, playPreview, startListening } from '../audio/player.js'
import { Actions, Button, ErrorNote, Note, Screen, ToneList } from './parts.jsx'

const TOTAL = FREQUENCIES.length * REPEATS
const field = 'mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 font-medium'

// Một lần thử: chuẩn bị, nghe 20 lượt, xem lại, kết quả. Chỉ gọi onSave khi người dùng bấm lưu.
export default function ListeningTest({ user, defaults, onTurnChange, onLock, onSave, onExit }) {
  const [step, setStep] = useState('setup')
  const [level, setLevel] = useState(defaults.level ?? DEFAULT_LEVEL)
  const [deviceInfo, setDeviceInfo] = useState(defaults.deviceInfo ?? 'Loa laptop')
  const [systemVolume, setSystemVolume] = useState(defaults.systemVolume ?? '')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [turn, setTurn] = useState(0)
  const [heard, setHeard] = useState([])
  const [pickedHz, setPickedHz] = useState(null)
  const trials = useRef([])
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
      await playPreview(level)
    } catch (e) {
      setError(e.message)
    }
    if (alive.current) setBusy('')
  }

  async function start(e) {
    e.preventDefault()
    setBusy('start')
    setError('')
    trials.current = buildShuffledTrials(FREQUENCIES)
    try {
      const started = await startListening({
        frequencies: trials.current.map((t) => t.freqHz),
        gain: gainForLevel(level),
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
      <Screen key="setup" tag={tag} title="Chuẩn bị nghe thử">
        <p className="text-soft">
          Bạn sẽ nghe {TOTAL} lượt trong khoảng 1 phút 40 giây. Âm phát ở thời điểm ngẫu nhiên trong mỗi lượt. Nghe thấy thì bấm nút.
        </p>
        <form onSubmit={start}>
          <label className="mt-6 block text-sm font-semibold">
            <span className="flex justify-between">Mức phát <span className="tabular-nums">{level}/{MAX_LEVEL}</span></span>
            <input type="range" min="1" max={MAX_LEVEL} value={level} disabled={!!busy} onChange={(e) => setLevel(+e.target.value)} className="mt-3 w-full accent-teal" />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button onClick={preview} disabled={!!busy}>{busy === 'preview' ? 'Đang phát…' : 'Nghe mẫu để chỉnh mức'}</Button>
            <small className="text-soft">Phát một âm 1000 Hz, không nằm trong bốn mẫu thử.</small>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold">
              Thiết bị phát
              <input required maxLength={60} pattern=".*\S.*" title="Nhập tên thiết bị phát" value={deviceInfo} onChange={(e) => setDeviceInfo(e.target.value)} className={field} />
            </label>
            <label className="text-sm font-semibold">
              Âm lượng máy (%), nếu biết
              <input type="number" min="0" max="100" value={systemVolume} onChange={(e) => setSystemVolume(e.target.value)} className={field} />
            </label>
          </div>
          <Note>
            Chọn mức vừa đủ nghe, đừng để to. Giữ nguyên âm lượng máy và chỗ đặt laptop trong suốt lần thử. Thấy khó chịu thì bấm dừng ngay.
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
          {turn || '–'}<span className="text-[0.45em] text-soft">/{TOTAL} lượt</span>
        </div>
        <div role="progressbar" aria-label="Tiến độ" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={turn} className="my-5 h-[9px] rounded-full bg-[#e6edf0]">
          <div className="h-full rounded-full bg-[#008672]" style={{ width: `${(100 * turn) / TOTAL}%` }} />
        </div>
        <Button kind={marked ? 'primary' : 'plain'} aria-pressed={marked} disabled={!turn} onClick={() => toggle(turn)} className="w-full py-7! text-2xl">
          {marked ? 'Đã ghi: có nghe' : 'Tôi nghe thấy'}
        </Button>
        <p className="mt-3 text-soft">Không nghe thấy thì không cần bấm. Bấm nhầm thì bấm lại để bỏ. Xong {TOTAL} lượt bạn vẫn sửa được.</p>
        <Actions>
          <Button kind="danger" onClick={() => { run.current.stop(); backToSetup('Đã dừng. Lần thử này không được lưu.') }}>Dừng ngay</Button>
        </Actions>
      </Screen>
    )
  }

  const counts = computeUserCounts(trials.current, heard)
  const verdict = assessScores(counts)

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
          <Button kind="primary" onClick={() => { setPickedHz(verdict.suggestedHz); setStep('result') }}>Nộp {heard.length} lượt nghe thấy</Button>
          <Button onClick={() => backToSetup('Đã bỏ lần thử vừa rồi, không lưu.')}>Bỏ, thử lại</Button>
        </Actions>
      </Screen>
    )
  }

  const retry = (change) => {
    setLevel(Math.min(MAX_LEVEL, Math.max(1, level + change)))
    backToSetup()
  }
  const save = () =>
    onSave({
      trials: trials.current,
      heardTurns: [...heard].sort((a, b) => a - b),
      counts,
      defaultToneHz: pickedHz,
      volumeLevel: systemVolume === '' ? '' : `${+systemVolume}%`,
      gain: gainForLevel(level),
      deviceInfo: deviceInfo.trim(),
    })
  const kept = user.profile ? ' Hồ sơ đã lưu trước đó vẫn giữ nguyên.' : ''
  const list = (
    <ToneList scores={counts} eligible={verdict.eligible} selectedHz={pickedHz} suggestedHz={verdict.suggestedHz} onSelect={setPickedHz} />
  )

  if (verdict.status === 'none') {
    return (
      <Screen key="result" tag={tag} title="Chưa có âm nào bạn nghe đủ rõ">
        <p className="text-soft">Không mẫu nào đạt 4/5 lượt, nên Sona không chọn âm và không lưu lần thử này.{kept}</p>
        {list}
        <Note>
          {level < MAX_LEVEL
            ? 'Tăng mức phát một nấc hoặc ngồi gần laptop hơn, rồi thử lại.'
            : 'Mức phát đã cao nhất. Tăng nhẹ âm lượng máy hoặc ngồi gần laptop hơn, rồi thử lại.'}
        </Note>
        <Actions>
          <Button kind="primary" onClick={() => retry(1)}>Chỉnh mức phát, thử lại</Button>
          <Button onClick={onExit}>Về hồ sơ</Button>
        </Actions>
      </Screen>
    )
  }

  const perfect = verdict.status === 'all-perfect'
  return (
    <Screen key="result" tag={tag} title={perfect ? 'Chưa phân biệt được các mẫu' : `Gợi ý: ${verdict.suggestedHz} Hz`}>
      <p className="text-soft">
        {perfect
          ? 'Bạn nghe đủ 5/5 lượt ở cả bốn mẫu, nên kết quả này chưa cho biết mẫu nào hợp hơn.'
          : 'Đây là mẫu bạn nghe được nhiều lượt nhất. Nếu bằng nhau, Sona lấy mẫu có tần số thấp hơn. Bấm một hàng khác nếu muốn đổi.'}
      </p>
      {list}
      <Note>
        {perfect
          ? `${level > 1 ? 'Nên giảm mức phát' : 'Mức phát đã thấp nhất. Nên giảm âm lượng máy'} rồi thử lại. Nếu vẫn muốn lưu, hãy tự chọn một âm ở trên.`
          : 'Kết quả chỉ đúng cho lúc bạn đang thức, với thiết bị, mức phát và chỗ ngồi này.'}
      </Note>
      <Actions>
        {perfect && <Button kind="primary" onClick={() => retry(-2)}>Giảm mức phát, thử lại</Button>}
        <Button kind={perfect ? 'plain' : 'primary'} disabled={!pickedHz} onClick={save}>
          {pickedHz ? `Lưu hồ sơ với ${pickedHz} Hz` : 'Chọn âm để lưu'}
        </Button>
        {!perfect && <Button onClick={() => retry(0)}>Thử lại</Button>}
        <Button onClick={onExit}>Bỏ kết quả</Button>
      </Actions>
    </Screen>
  )
}
