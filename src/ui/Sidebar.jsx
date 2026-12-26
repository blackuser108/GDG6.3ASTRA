import { useState } from 'react'

const Logo = () => (
  <svg width="29" height="30" viewBox="0 0 30 30" aria-hidden="true">
    <path stroke="#70f0cc" strokeLinecap="round" strokeWidth="3" d="M2 12v6M7 7v16M12 2v26M17 9v12M22 5v20M27 12v6" />
  </svg>
)

export default function Sidebar({ users, activeId, dial, caption, badges, locked, onSwitch, onAdd }) {
  const [adding, setAdding] = useState(false)
  return (
    <aside className="flex flex-col items-center justify-between gap-4 bg-navy px-[5%] py-4 text-white lg:sticky lg:top-0 lg:h-screen lg:px-[4vw] lg:py-[5vh]">
      <div className="flex w-full items-center justify-between">
        <strong className="flex items-center gap-2 text-[27px] tracking-tight"><Logo />Sona</strong>
        <small className="text-sm text-sky">MiniHack 2026</small>
      </div>

      <div className="dial relative hidden aspect-square w-[min(23vw,310px)] shrink-0 place-content-center rounded-full border border-[#325070] text-center lg:grid [@media(max-height:780px)]:w-[190px] [@media(max-height:560px)]:hidden">
        <b className="text-[clamp(22px,2.2vw,34px)] leading-tight tracking-tight tabular-nums">{dial}</b>
        <small className="mt-1 text-sm text-sky">{caption}</small>
      </div>

      <div className="w-full">
        <p className="mb-2 text-[13px] text-sky">
          Mô phỏng nhiều tài khoản trên một laptop. Không có đăng nhập, ai dùng máy này cũng mở được mọi hồ sơ.
        </p>
        <nav aria-label="Chuyển tài khoản mô phỏng" className="grid max-h-[200px] grid-cols-2 gap-1.5 overflow-auto p-1">
          {users.map((user, i) => (
            <button
              key={user.id}
              type="button"
              disabled={locked}
              aria-current={user.id === activeId ? 'page' : undefined}
              onClick={() => { setAdding(false); onSwitch(user.id) }}
              className="truncate rounded-xl px-2 py-2.5 text-left text-sm font-semibold text-sky enabled:hover:bg-navy-2 enabled:hover:text-mint disabled:cursor-not-allowed disabled:opacity-60 aria-[current]:bg-navy-2 aria-[current]:text-mint"
            >
              <span className="mr-2 text-xs opacity-85">{String(i + 1).padStart(2, '0')}</span>
              {user.displayLabel}{badges[user.id] && ` · ${badges[user.id]}`}
            </button>
          ))}
          {users.length > 0 && !adding && (
            <button
              type="button"
              disabled={locked}
              onClick={() => setAdding(true)}
              className="rounded-xl px-2 py-2.5 text-left text-sm font-semibold text-sky enabled:hover:bg-navy-2 enabled:hover:text-mint disabled:cursor-not-allowed disabled:opacity-60"
            >
              + Thêm hồ sơ
            </button>
          )}
        </nav>
        {adding && !locked && (
          <NameForm users={users} onSubmit={(name) => { setAdding(false); onAdd(name) }} onCancel={() => setAdding(false)} />
        )}
        {locked && <p className="mt-2 text-[13px] text-sky">Lưu hoặc bỏ lần thử này để chuyển hồ sơ.</p>}
      </div>
    </aside>
  )
}

export function NameForm({ users, onSubmit, onCancel }) {
  const taken = (name) => users.some((u) => u.displayLabel.toLowerCase() === name.trim().toLowerCase())
  const [name, setName] = useState(() => {
    let n = users.length + 1
    while (taken(`P${n}`)) n++
    return `P${n}`
  })
  const problem = !name.trim() ? 'Nhập tên hồ sơ.' : taken(name) ? 'Tên này đã có. Chọn tên khác.' : ''
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); if (!problem) onSubmit(name) }}>
      <label className="block text-sm font-semibold">
        Tên hồ sơ
        <input
          autoFocus
          maxLength={24}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 text-base font-medium text-ink"
        />
      </label>
      <p className="my-2 text-[13px] opacity-80">{problem || 'Dùng mã hoặc tên gọi, không cần tên thật.'}</p>
      <div className="flex gap-2">
        <button disabled={!!problem} className="rounded-xl bg-teal px-5 py-2.5 font-semibold text-white enabled:hover:bg-teal-dark disabled:cursor-not-allowed disabled:opacity-50">
          Tạo hồ sơ
        </button>
        {onCancel && <button type="button" onClick={onCancel} className="rounded-xl px-4 py-2.5 font-semibold">Hủy</button>}
      </div>
    </form>
  )
}
