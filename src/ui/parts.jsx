import { useEffect, useRef, useState } from 'react'
import { LEVELS, MAX_STEP, REPEATS, stepForGain } from '../logic/levels.js'

const base = 'rounded-xl border px-4 py-3 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 '
const kinds = {
  primary: 'border-teal bg-teal px-6 text-white enabled:hover:bg-teal-dark',
  plain: 'border-line bg-white enabled:hover:border-teal enabled:hover:bg-mint-soft',
  danger: 'border-rust bg-white text-rust enabled:hover:bg-rust enabled:hover:text-white',
}

export const Button = ({ kind = 'plain', className = '', ...props }) => (
  <button type="button" className={base + kinds[kind] + ' ' + className} {...props} />
)

export const Note = ({ children }) => (
  <div className="my-6 rounded-2xl bg-mint-soft px-5 py-4 text-[15px] text-[#09594f]">{children}</div>
)

export const ErrorNote = ({ children }) => (
  <p role="alert" className="my-4 rounded-2xl border border-rust px-5 py-3 text-rust">{children}</p>
)

export const Actions = ({ children }) => <div className="mt-6 flex flex-wrap gap-3">{children}</div>

// Hai cú bấm cách nhau ít hơn mức này được coi là nhấn đúp.
export const DOUBLE_CLICK_MS = 400

// Mỗi màn hình đưa con trỏ về tiêu đề, để người dùng bàn phím và trình đọc màn hình biết đã đổi màn.
export function Screen({ tag, title, children }) {
  const heading = useRef(null)
  const [shownAt] = useState(() => performance.now())
  // Nhấn đúp một nút làm đổi màn thì cú bấm thứ hai rơi vào nút khác vừa hiện đúng chỗ đó, ví dụ hẹn giờ
  // xong bị hủy ngay. Màn vừa hiện chưa ai kịp đọc, nên bỏ qua mọi cú bấm trong khoảng ngắn này.
  const ignoreEarlyClick = (e) => {
    if (e.timeStamp - shownAt > DOUBLE_CLICK_MS) return
    e.preventDefault()
    e.stopPropagation()
  }
  useEffect(() => heading.current.focus({ preventScroll: true }), [])
  return (
    <section className="m-auto w-full max-w-[620px]" onClickCapture={ignoreEarlyClick}>
      <div className="text-[13px] font-semibold tracking-[1.6px] text-teal uppercase">{tag}</div>
      <h1 ref={heading} tabIndex={-1} className="my-3 text-[clamp(32px,3vw,48px)] leading-[1.14] font-bold tracking-[-0.045em] wrap-anywhere">
        {title}
      </h1>
      {children}
    </section>
  )
}

// Lưới số lượt để người dùng đánh dấu lượt nào nghe thấy. onChange nhận một hàm tính từ danh sách mới nhất,
// nên bấm rất nhanh nhiều ô cũng không mất ô nào.
export function TurnGrid({ total, heard, onChange }) {
  const toggle = (n) => onChange((list) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n]))
  return (
    <div className="mt-5 grid grid-cols-5 gap-2.5">
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
        const marked = heard.includes(n)
        return <Button key={n} kind={marked ? 'primary' : 'plain'} aria-pressed={marked} aria-label={`Lượt ${n}`} onClick={() => toggle(n)} className="px-0!">{n}</Button>
      })}
    </div>
  )
}

// Số lượt nghe thấy ở từng mức, từ nhỏ tới to.
export function LevelList({ counts, levelGains, startLevel }) {
  return (
    <ul className="mt-4">
      {LEVELS.map((level, i) => {
        const isStart = level === startLevel
        const note = i === 0 ? ', nhỏ nhất' : i === LEVELS.length - 1 ? ', to nhất' : ''
        return (
          <li key={level} className={`my-2.5 rounded-xl border px-4 py-3 font-semibold ${isStart ? 'border-teal bg-mint-soft' : 'border-line bg-white'}`}>
            <div className="flex justify-between gap-3">
              <span>
                {level}{note} <span className="text-sm font-normal text-soft">mức {stepForGain(levelGains[level])}/{MAX_STEP}</span>
              </span>
              <span className="text-sm">{counts[level]}/{REPEATS} lượt{isStart && ' · Mức bắt đầu'}</span>
            </div>
            <div className="mt-2.5 h-[9px] rounded-full bg-[#e6edf0]">
              <div className="h-full rounded-full bg-[#008672]" style={{ width: `${(100 * counts[level]) / REPEATS}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
