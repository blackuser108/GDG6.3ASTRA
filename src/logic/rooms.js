// Luật phòng và so mức giữa các bạn cùng phòng. Chạy được bằng Node.
// Phòng: { id, name, ownerId, members: [userId], pending: [userId], createdAt }. Phòng không chứa hồ sơ,
// nên mọi thay đổi của phòng không đụng tới hồ sơ hay báo thức.

export const MIN_PEERS = 3
export const MAX_NAME = 32

const sameText = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

// Đếm bạn cùng phòng có mức phát thật nhỏ hơn hoặc bằng mức của mình.
// Trả về { count, reason }. count là null khi không được hiện số, reason nói vì sao và không nêu tên ai.
export function countPeersAtOrBelow({ userId, room, users }) {
  const hidden = (reason) => ({ count: null, reason })
  const mine = users[userId]?.profile
  const peers = room.members.filter((id) => id !== userId).map((id) => users[id])
  if (!mine) return hidden('self-missing')
  if (peers.length < MIN_PEERS) return hidden('few-peers')
  if (peers.some((u) => !u?.profile)) return hidden('peer-missing')
  if (peers.some((u) => u.share !== true)) return hidden('not-shared')
  if (peers.some((u) => !sameText(u.profile.device, mine.device))) return hidden('device')
  // Không ghi âm lượng máy thì không biết có giống nhau không, kể cả khi hai bên cùng bỏ trống.
  if (mine.systemVolume === null || peers.some((u) => u.profile.systemVolume !== mine.systemVolume)) return hidden('volume')
  return { count: peers.filter((u) => u.profile.gain <= mine.gain).length, reason: null }
}

// Trả về câu báo lỗi, hoặc '' nếu tên dùng được. Một chủ phòng không có hai phòng trùng tên.
export function roomNameProblem(rooms, ownerId, name, exceptId) {
  if (!name.trim()) return 'Nhập tên phòng.'
  if (name.trim().length > MAX_NAME) return `Tên phòng tối đa ${MAX_NAME} ký tự.`
  const taken = Object.values(rooms).some((r) => r.id !== exceptId && r.ownerId === ownerId && sameText(r.name, name))
  return taken ? 'Bạn đã có phòng trùng tên. Chọn tên khác.' : ''
}

const without = (list, id) => list.filter((x) => x !== id)

// Ai được làm gì. actorId là hồ sơ đang mở, targetId là người bị tác động.
const RULES = {
  rename: ({ isOwner }) => isOwner,
  invite: ({ isOwner, isMember, isPending }) => isOwner && !isMember && !isPending,
  cancel: ({ isOwner, isPending }) => isOwner && isPending,
  remove: ({ isOwner, isMember, isSelf }) => isOwner && isMember && !isSelf,
  transfer: ({ isOwner, isMember, isSelf }) => isOwner && isMember && !isSelf,
  accept: ({ isPending, isSelf }) => isPending && isSelf,
  decline: ({ isPending, isSelf }) => isPending && isSelf,
  leave: ({ isOwner, isMember, isSelf }) => !isOwner && isMember && isSelf,
  delete: ({ isOwner, room }) => isOwner && room.members.length === 1,
}

const APPLY = {
  rename: (room, _, name) => ({ ...room, name: name.trim() }),
  invite: (room, id) => ({ ...room, pending: [...room.pending, id] }),
  cancel: (room, id) => ({ ...room, pending: without(room.pending, id) }),
  decline: (room, id) => ({ ...room, pending: without(room.pending, id) }),
  accept: (room, id) => ({ ...room, pending: without(room.pending, id), members: [...room.members, id] }),
  remove: (room, id) => ({ ...room, members: without(room.members, id) }),
  leave: (room, id) => ({ ...room, members: without(room.members, id) }),
  transfer: (room, id) => ({ ...room, ownerId: id }),
  delete: () => null,
}

// Trả về phòng mới, null nếu phòng bị xóa, hoặc chính phòng cũ nếu không được phép.
export function changeRoom(room, action, { actorId, targetId = actorId, name }) {
  const allowed = RULES[action]({
    room,
    isOwner: room.ownerId === actorId,
    isSelf: targetId === actorId,
    isMember: room.members.includes(targetId),
    isPending: room.pending.includes(targetId),
  })
  return allowed ? APPLY[action](room, targetId, name) : room
}
