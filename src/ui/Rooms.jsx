import { useState } from 'react'
import { MAX_NAME, countPeersAtOrBelow, roomNameProblem } from '../logic/rooms.js'
import { createRoom, setActiveRoom, setShare, updateRoom } from '../data/store.js'
import { Actions, Button, ErrorNote, Note, Screen } from './parts.jsx'

const field = 'mt-1.5 w-full rounded-xl border border-line bg-white px-4 py-3 font-medium'

export const roomsOf = (store, userId) =>
  Object.values(store.rooms).filter((r) => r.members.includes(userId) || r.pending.includes(userId))
export const invitesOf = (store, userId) => Object.values(store.rooms).filter((r) => r.pending.includes(userId)).length

// Mọi thao tác ở đây chỉ sửa store.rooms, trừ công tắc chia sẻ. Hồ sơ và báo thức giữ nguyên.
export default function Rooms({ store, user, commit, onTest }) {
  const rooms = roomsOf(store, user.id)
  const [creating, setCreating] = useState(false)
  const [confirming, setConfirming] = useState(null)
  const room = rooms.find((r) => r.id === store.activeRoomId) ?? rooms[0]
  const nameOf = (id) => store.users[id].displayLabel
  const act = (action, targetId, name) => {
    commit((s) => updateRoom(s, room.id, action, { actorId: user.id, targetId, name }))
    setConfirming(null)
  }

  if (!room || creating) {
    return (
      <Screen key="create" tag={`Hồ sơ ${user.displayLabel} / Phòng`} title="Tạo phòng chung">
        <p className="text-soft">Bạn là chủ phòng và có thể mời các hồ sơ khác trên máy này. Mức đã đo dùng lại ở mọi phòng, không phải đo lại.</p>
        <RoomNameForm
          rooms={store.rooms}
          ownerId={user.id}
          initial={freeName(store.rooms, user.id)}
          action="Tạo phòng"
          onSubmit={(name) => { commit((s) => createRoom(s, { ownerId: user.id, name })); setCreating(false) }}
        />
        {room && <Actions><Button onClick={() => setCreating(false)}>Quay lại phòng</Button></Actions>}
      </Screen>
    )
  }

  const picker = (
    <div className="mt-2 flex flex-wrap items-end gap-3">
      <label className="min-w-0 grow text-sm font-semibold">
        Chuyển phòng
        <select value={room.id} onChange={(e) => { setConfirming(null); commit((s) => setActiveRoom(s, e.target.value)) }} className={field}>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>{r.pending.includes(user.id) ? 'Lời mời: ' : ''}{r.name} · chủ phòng {nameOf(r.ownerId)}</option>
          ))}
        </select>
      </label>
      <Button onClick={() => setCreating(true)}>+ Tạo phòng mới</Button>
    </div>
  )

  if (confirming) {
    return (
      <Screen key="confirm" tag={room.name} title={confirming.title}>
        <p className="text-soft">{confirming.text} Hồ sơ và báo thức của mọi người vẫn giữ nguyên.</p>
        <Actions>
          <Button kind="primary" onClick={() => act(confirming.action, confirming.targetId)}>{confirming.label}</Button>
          <Button onClick={() => setConfirming(null)}>Quay lại</Button>
        </Actions>
      </Screen>
    )
  }

  if (room.pending.includes(user.id)) {
    return (
      <Screen key={`invite-${room.id}`} tag={`Lời mời cho ${user.displayLabel}`} title={`Mời bạn vào ${room.name}`}>
        {picker}
        <Note>{nameOf(room.ownerId)} mời bạn tham gia. Vào phòng không tự chia sẻ mức nghe của bạn.</Note>
        <Actions>
          <Button kind="primary" onClick={() => act('accept', user.id)}>Tham gia phòng</Button>
          <Button onClick={() => act('decline', user.id)}>Từ chối</Button>
        </Actions>
      </Screen>
    )
  }

  const isOwner = room.ownerId === user.id
  const outsiders = Object.values(store.users).filter((u) => !room.members.includes(u.id) && !room.pending.includes(u.id))
  const ask = (action, targetId, title, text, label) => setConfirming({ action, targetId, title, text, label })

  return (
    <Screen key={room.id} tag={`${room.members.length} thành viên`} title={room.name}>
      {picker}
      <Comparison result={countPeersAtOrBelow({ userId: user.id, room, users: store.users })} peers={room.members.length - 1} />
      {user.profile ? (
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={user.share === true} onChange={(e) => commit((s) => setShare(s, user.id, e.target.checked))} className="mt-1 size-5 shrink-0 accent-teal" />
          <span>
            Cho phép dùng mức nghe của tôi để so trong mọi phòng tôi tham gia.
            <small className="block text-sm text-soft">Các bạn chỉ thấy tổng số người, không thấy tên hay kết quả của bạn. Đo lại thì mục này tự tắt.</small>
          </span>
        </label>
      ) : (
        <Actions><Button onClick={onTest}>Tự nghe thử</Button></Actions>
      )}

      <ul className="mt-6 divide-y divide-line rounded-2xl border border-line bg-white px-5">
        {room.members.map((id) => (
          <Person key={id} name={nameOf(id)} note={`${id === room.ownerId ? 'Chủ phòng' : 'Thành viên'}${id === user.id ? ' · Bạn' : ''}`}>
            {isOwner && id !== user.id && (
              <>
                <Button className="px-3! py-2! text-sm" onClick={() => ask('transfer', id, `Chuyển quyền cho ${nameOf(id)}?`, 'Bạn sẽ thành thành viên thường. Chủ phòng mới quản lý lời mời và thành viên.', 'Chuyển quyền')}>Chuyển quyền</Button>
                <Button className="px-3! py-2! text-sm" onClick={() => ask('remove', id, `Gỡ ${nameOf(id)}?`, 'Muốn thêm lại thì phải mời lần nữa.', 'Gỡ khỏi phòng')}>Gỡ {nameOf(id)}</Button>
              </>
            )}
          </Person>
        ))}
        {room.pending.map((id) => (
          <Person key={id} name={nameOf(id)} note="Đang chờ trả lời">
            {isOwner && <Button className="px-3! py-2! text-sm" onClick={() => act('cancel', id)}>Hủy mời {nameOf(id)}</Button>}
          </Person>
        ))}
      </ul>

      {isOwner && (
        <>
          {outsiders.length > 0 && (
            <section className="mt-6">
              <h2 className="font-semibold">Mời thêm người</h2>
              <p className="text-sm text-soft">Mời xong, chuyển sang hồ sơ đó để trả lời lời mời.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {outsiders.map((u) => <Button key={u.id} onClick={() => act('invite', u.id)}>Mời {u.displayLabel}</Button>)}
              </div>
            </section>
          )}
          <details className="mt-6">
            <summary className="cursor-pointer font-semibold">Đổi tên phòng</summary>
            <RoomNameForm key={room.name} rooms={store.rooms} ownerId={user.id} exceptId={room.id} initial={room.name} action="Lưu tên" onSubmit={(name) => act('rename', user.id, name)} />
          </details>
        </>
      )}
      <Actions>
        {!isOwner && <Button kind="danger" onClick={() => ask('leave', user.id, 'Rời phòng?', 'Muốn vào lại thì phải được mời lần nữa.', 'Rời phòng')}>Rời phòng</Button>}
        {isOwner && room.members.length === 1 && <Button kind="danger" onClick={() => ask('delete', user.id, `Xóa ${room.name}?`, 'Các lời mời đang chờ cũng bị hủy. Không hoàn tác được.', 'Xóa phòng')}>Xóa phòng</Button>}
      </Actions>
      {isOwner && room.members.length > 1 && <p className="mt-3 text-sm text-soft">Muốn rời phòng thì chuyển quyền trước. Muốn xóa phòng thì gỡ hết thành viên trước.</p>}
    </Screen>
  )
}

const Person = ({ name, note, children }) => (
  <li className="flex flex-wrap items-center justify-between gap-3 py-3.5">
    <span><b className="font-semibold wrap-anywhere">{name}</b><small className="block text-sm text-soft">{note}</small></span>
    <span className="flex flex-wrap gap-2">{children}</span>
  </li>
)

// Lý do không hiện số. Không nêu tên, vì nêu tên là để lộ lựa chọn của người đó.
const HIDDEN = {
  'self-missing': 'Bạn chưa có mức nghe. Hãy tự nghe thử để so với phòng.',
  'few-peers': 'Cần từ 3 bạn cùng phòng thì Sona mới hiện số, để không đoán ra kết quả của từng người.',
  'peer-missing': 'Trong phòng có người chưa đo, nên chưa so được.',
  'not-shared': 'Chưa đủ mọi người trong phòng đồng ý chia sẻ, nên Sona không hiện số.',
  device: 'Các hồ sơ được đo trên thiết bị khác nhau, nên không so được.',
  volume: 'Các hồ sơ được đo ở âm lượng máy khác nhau hoặc không ghi âm lượng máy, nên không so được.',
}

function Comparison({ result: { count, reason }, peers }) {
  return (
    <Note>
      <b className="font-semibold">So với các bạn trong phòng</b>
      <br />
      {reason
        ? HIDDEN[reason]
        : count === 0
          ? 'Không bạn nào có mức bắt đầu nhỏ hơn hoặc bằng mức của bạn. Các bạn vẫn có thể nghe thấy khi chuông to dần.'
          : `${count} trên ${peers} bạn có mức bắt đầu nhỏ hơn hoặc bằng mức của bạn, nên có thể cũng nghe thấy chuông nếu ở gần máy.`}
      {!reason && ' Đây chỉ là gợi ý từ lúc đang thức. Muốn biết chắc hơn thì thử trong phòng.'}
    </Note>
  )
}

function freeName(rooms, ownerId) {
  let n = 402
  while (roomNameProblem(rooms, ownerId, `Phòng ${n}`)) n++
  return `Phòng ${n}`
}

function RoomNameForm({ rooms, ownerId, exceptId, initial, action, onSubmit }) {
  const [name, setName] = useState(initial)
  const problem = roomNameProblem(rooms, ownerId, name, exceptId)
  return (
    <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (!problem) onSubmit(name) }}>
      <label className="block text-sm font-semibold">
        Tên phòng
        <input value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      {problem && <ErrorNote>{problem}</ErrorNote>}
      <Actions><Button kind="primary" type="submit" disabled={!!problem}>{action}</Button></Actions>
    </form>
  )
}
