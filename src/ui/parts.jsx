import { useEffect, useRef } from 'react'
import { FREQUENCIES, REPEATS } from '../logic/listening.js'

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

// Mỗi màn hình đưa con trỏ về tiêu đề, để người dùng bàn phím và trình đọc màn hình biết đã đổi màn.
export function Screen({ tag, title, children }) {
  const heading = useRef(null)
  useEffect(() => heading.current.focus({ preventScroll: true }), [])
  return (
    <section className="m-auto w-full max-w-[620px]">
      <div className="text-[13px] font-semibold tracking-[1.6px] text-teal uppercase">{tag}</div>
      <h1 ref={heading} tabIndex={-1} className="my-3 text-[clamp(32px,3vw,48px)] leading-[1.14] font-bold tracking-[-0.045em] wrap-anywhere">
        {title}
      </h1>
      {children}
    </section>
  )
}

// Danh sách bốn mẫu kèm số lượt nghe. Mẫu dưới 4/5 không chọn làm âm báo thức được.
export function ToneList({ scores, eligible, selectedHz, suggestedHz, onSelect }) {
  return (
    <div role="group" aria-label="Chọn âm mặc định">
      {FREQUENCIES.map((hz) => {
        const picked = hz === selectedHz
        const usable = eligible.includes(hz)
        const label = [picked && 'Đang chọn', hz === suggestedHz && 'Gợi ý', !usable && 'Dưới 4/5'].filter(Boolean).join(' · ')
        return (
          <button
            key={hz}
            type="button"
            aria-pressed={picked}
            disabled={!usable}
            onClick={() => onSelect(hz)}
            className={`my-2.5 block w-full rounded-xl border px-4 py-3 text-left font-semibold disabled:cursor-not-allowed disabled:text-soft ${
              picked ? 'border-teal bg-mint-soft' : 'border-line bg-white enabled:hover:border-teal'
            }`}
          >
            <span className="flex justify-between gap-3">
              <span>{hz} Hz</span>
              <span className="text-sm">
                {scores[hz]}/{REPEATS} lượt{label && ` · ${label}`}
              </span>
            </span>
            <span className="mt-2.5 block h-[9px] rounded-full bg-[#e6edf0]">
              <span className="block h-full rounded-full bg-[#008672]" style={{ width: `${(100 * scores[hz]) / REPEATS}%` }} />
            </span>
          </button>
        )
      })}
    </div>
  )
}
