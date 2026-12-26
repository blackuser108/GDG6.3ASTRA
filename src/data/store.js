// Kho dữ liệu trong trình duyệt. Khung ngoài theo docs/T-003-data-schema.md, riêng hồ sơ lưu mức phát thay cho tần số.
// Các hàm sửa dữ liệu trả về bản mới, không sửa bản cũ. Tham số storage chỉ để chạy test bằng Node.
import { LEVELS, REPEATS, TONE_HZ } from '../logic/levels.js'
import { NORMAL_GAIN } from '../logic/room-trial.js'
import { changeRoom } from '../logic/rooms.js'

export const STORAGE_KEY = 'sona.app.v3'
const SCHEMA_VERSION = '4.0-level'
const FREQUENCY_SCHEMA = '3.0-profile'

// Chuông thường khác T-003: cùng âm với Sona và cùng mức trần, để không lợi cho bên nào.
const soundCatalog = [
  { id: 'SONA', freqHz: TONE_HZ, label: 'Âm Sona', durationMs: 1000, type: 'sine' },
  { id: 'NORMAL', freqHz: TONE_HZ, label: 'Chuông thường', gain: NORMAL_GAIN, durationMs: 1000, type: 'sine' },
]

const emptyStore = () => ({
  schemaVersion: SCHEMA_VERSION,
  updatedAt: new Date().toISOString(),
  activeUserId: null,
  activeRoomId: null,
  soundCatalog,
  users: {},
  rooms: {},
  calibrationSessions: [],
  roomTrials: [],
  recommendations: [],
  alarmLogs: [],
})

const isMap = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)

const isProfile = (p) =>
  isMap(p) &&
  LEVELS.includes(p.level) &&
  p.gain > 0 &&
  isMap(p.levelGains) &&
  isMap(p.counts) &&
  LEVELS.every((level) => p.levelGains[level] > 0 && Number.isInteger(p.counts[level])) &&
  typeof p.device === 'string' &&
  (p.systemVolume === null || Number.isFinite(p.systemVolume))

const isAlarm = (a) =>
  isMap(a) &&
  (a.status === 'idle' || (Number.isFinite(a.triggerAtMs) && a.soundToneHz > 0 && a.startGain > 0))

// Phòng phải có chủ là thành viên, và mọi mã người đều có hồ sơ.
const isRoom = (r, users) =>
  isMap(r) &&
  typeof r.name === 'string' &&
  [r.members, r.pending].every((list) => Array.isArray(list) && list.every((id) => isMap(users[id]))) &&
  r.members.includes(r.ownerId)

// Đủ những gì giao diện cần đọc. Thiếu một phần thì coi là hỏng, để ứng dụng không sập giữa chừng.
const isValidStore = (store) =>
  isMap(store) &&
  store.schemaVersion === SCHEMA_VERSION &&
  isMap(store.users) &&
  Array.isArray(store.calibrationSessions) &&
  Array.isArray(store.alarmLogs) &&
  Array.isArray(store.roomTrials) &&
  isMap(store.rooms) &&
  Object.entries(store.rooms).every(([id, r]) => isRoom(r, store.users) && r.id === id) &&
  Object.entries(store.users).every(
    ([id, u]) => isMap(u) && u.id === id && typeof u.displayLabel === 'string' && isAlarm(u.alarm) && /^([01]\d|2[0-3]):[0-5]\d$/.test(u.alarm.timeHHMM) && isAlarm(u.quickTest) && (u.profile === null || isProfile(u.profile)),
  )

// Bản trước đo theo tần số. Giữ tên hồ sơ, bỏ số đo và báo thức cũ để không hiểu nhầm thành mức phát.
function fromFrequencySchema({ activeUserId, users }) {
  const store = emptyStore()
  for (const old of Object.values(users)) {
    if (typeof old?.id !== 'string' || typeof old.displayLabel !== 'string') continue
    store.users[old.id] = { ...newUser(old.id, old.displayLabel), outdated: !!old.profile }
  }
  store.activeUserId = store.users[activeUserId] ? activeUserId : null
  return store
}

// Báo lỗi (throw) khi trình duyệt chặn lưu trữ, để giao diện nói cho người dùng biết.
export function loadStore(storage = window.localStorage) {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return emptyStore()
  let store = null
  try {
    store = JSON.parse(raw)
  } catch {
    // Không đọc được, xử lý như dữ liệu hỏng ở dưới.
  }
  if (isValidStore(store)) return { ...store, soundCatalog }
  // Dữ liệu cũ hoặc hỏng: giữ bản sao, không trộn vào hồ sơ đo thật.
  storage.setItem(`${STORAGE_KEY}.ban-sao`, raw)
  return store?.schemaVersion === FREQUENCY_SCHEMA && isMap(store.users) ? fromFrequencySchema(store) : emptyStore()
}

export function saveStore(store, storage = window.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ ...store, updatedAt: new Date().toISOString() }))
}

// Một lần hẹn. Mức bắt đầu được chép lại lúc hẹn, nên sửa hồ sơ sau đó không làm đổi chuông đã hẹn.
// rangAt: lúc âm thật sự bắt đầu phát, null nếu chưa phát được.
// soundAt: đợt phát hiện tại bắt đầu lúc nào, null nếu đang im, ví dụ vừa tải lại trang mà chưa bật âm.
const idle = { status: 'idle', triggerAtMs: null, soundToneHz: null, startGain: null, rangAt: null, soundAt: null }

const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

const newUser = (id, displayLabel) => ({
  id,
  displayLabel,
  share: false,
  profile: null,
  alarm: { timeHHMM: '07:00', ...idle },
  quickTest: { ...idle },
})

export function addUser(store, displayLabel) {
  const id = newId('u')
  return { ...store, activeUserId: id, users: { ...store.users, [id]: newUser(id, displayLabel.trim()) } }
}

export const setActiveUser = (store, userId) => ({ ...store, activeUserId: userId })

// result: { level, status, counts, silentHeard, levelGains, device, systemVolume, trials, heardTurns }
// Hồ sơ giữ kết quả mới nhất. gain là độ lớn thật của mức bắt đầu: mỗi người có thang M1–M4 riêng,
// nên khi so hai người phải so gain, không so tên mức.
// calibrationSessions giữ thứ tự phát và các lượt đã nghe, để đối chiếu lại được số đếm.
export function saveUserProfile(store, userId, { trials, heardTurns, ...result }) {
  const testedAt = new Date().toISOString()
  const { outdated, ...user } = store.users[userId]
  const profile = { ...result, gain: result.levelGains[result.level], toneHz: TONE_HZ, trialsPerLevel: REPEATS, testedAt }
  const session = { id: newId('cal'), userId, mode: 'self_test', createdAt: testedAt, trials, heardTurns, ...result }
  return {
    ...store,
    // Đo lại thì chia sẻ tự tắt: người dùng phải đồng ý lại với kết quả mới.
    users: { ...store.users, [userId]: { ...user, share: false, profile } },
    calibrationSessions: [...store.calibrationSessions, session],
  }
}

// Người dùng tự tăng một mức sau khi thử trong phòng không đạt. Số đếm của lần đo giữ nguyên.
export function raiseStartLevel(store, userId) {
  const user = store.users[userId]
  const level = LEVELS[LEVELS.indexOf(user.profile.level) + 1]
  if (!level) return store
  const profile = { ...user.profile, level, gain: user.profile.levelGains[level], status: 'raised' }
  return { ...store, users: { ...store.users, [userId]: { ...user, profile } } }
}

export const setShare = (store, userId, share) => ({
  ...store,
  users: { ...store.users, [userId]: { ...store.users[userId], share } },
})

export function createRoom(store, { ownerId, name }) {
  const id = newId('room')
  const room = { id, name: name.trim(), ownerId, members: [ownerId], pending: [], createdAt: new Date().toISOString() }
  return { ...store, activeRoomId: id, rooms: { ...store.rooms, [id]: room } }
}

export const setActiveRoom = (store, roomId) => ({ ...store, activeRoomId: roomId })

// action và options: xem changeRoom trong src/logic/rooms.js. Chỉ sửa store.rooms.
export function updateRoom(store, roomId, action, options) {
  const { [roomId]: room, ...others } = store.rooms
  if (!room) return store
  const next = changeRoom(room, action, options)
  return { ...store, rooms: next ? { ...store.rooms, [roomId]: next } : others }
}

// Lưu mọi lần thử đã đủ câu trả lời, kể cả lần không đạt.
export const addRoomTrial = (store, trial) => ({ ...store, roomTrials: [...store.roomTrials, trial] })
export const newTrialId = () => newId('rt')

// kind: 'alarm' là giờ đã đặt, 'quickTest' là "Thử sau 5 giây". Hai loại lưu riêng nên không ghi đè nhau.
const updateAlarm = (store, userId, kind, change) => {
  const user = store.users[userId]
  return { ...store, users: { ...store.users, [userId]: { ...user, [kind]: { ...user[kind], ...change } } } }
}

const armed = ({ profile }, triggerAtMs) => ({
  status: 'armed',
  triggerAtMs,
  soundToneHz: profile.toneHz,
  startGain: profile.gain,
  rangAt: null,
  soundAt: null,
})

export const scheduleAlarm = (store, userId, { timeHHMM, triggerAtMs }) =>
  updateAlarm(store, userId, 'alarm', { timeHHMM, ...armed(store.users[userId], triggerAtMs) })

export const scheduleQuickTest = (store, userId, triggerAtMs) =>
  updateAlarm(store, userId, 'quickTest', armed(store.users[userId], triggerAtMs))

export const cancelAlarm = (store, userId, kind) => updateAlarm(store, userId, kind, idle)

// Gọi mỗi khi chuông bắt đầu phát, kể cả phát lại. Giờ tự dừng luôn tính từ lần phát đầu.
export const markRinging = (store, userId, kind, time) => {
  const alarm = store.users[userId][kind]
  if (alarm.status === 'idle') return store
  return updateAlarm(store, userId, kind, { status: 'ringing', rangAt: alarm.rangAt ?? time, soundAt: time })
}

export const markSilent = (store, userId, kind) =>
  store.users[userId][kind].soundAt ? updateAlarm(store, userId, kind, { soundAt: null }) : store

// Kết thúc một lần reo và ghi phản hồi. status: 'heard' | 'no_response' | 'missed' (tới giờ mà chưa phát được âm).
// Chỉ ghi khi đúng lần hẹn đó còn hiệu lực, nên hai tab cùng gọi cũng chỉ có một bản ghi.
export function stopAlarm(store, userId, kind, { triggerAtMs, status, stoppedAt = null, stoppedGain = null }) {
  const user = store.users[userId]
  const alarm = user?.[kind]
  if (!alarm || alarm.status === 'idle' || alarm.triggerAtMs !== triggerAtMs) return store
  const log = {
    id: newId('log'),
    userId,
    roomId: null,
    toneHz: alarm.soundToneHz,
    scheduledTime: kind === 'alarm' ? alarm.timeHHMM : null,
    scheduledAt: new Date(triggerAtMs).toISOString(),
    isFastDemo: kind === 'quickTest',
    rangAt: alarm.rangAt === null ? null : new Date(alarm.rangAt).toISOString(),
    stoppedAt: stoppedAt === null ? null : new Date(stoppedAt).toISOString(),
    status,
    startGain: alarm.startGain,
    stoppedGain,
  }
  return updateAlarm({ ...store, alarmLogs: [...store.alarmLogs, log] }, userId, kind, idle)
}
