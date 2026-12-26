// Kho dữ liệu trong trình duyệt, cấu trúc theo docs/T-003-data-schema.md (3.0-profile).
// Các hàm sửa dữ liệu trả về bản mới, không sửa bản cũ. Tham số storage chỉ để chạy test bằng Node.
import { REPEATS } from '../logic/listening.js'

export const STORAGE_KEY = 'sona.profiles.v3'
const SCHEMA_VERSION = '3.0-profile'

const tone = (freqHz) => ({ id: `F${freqHz}`, freqHz, label: `${freqHz} Hz`, gain: 0.15, durationMs: 1000, type: 'sine' })

const emptyStore = () => ({
  schemaVersion: SCHEMA_VERSION,
  updatedAt: new Date().toISOString(),
  activeUserId: null,
  activeRoomId: null,
  soundCatalog: [
    ...[800, 1200, 1800, 2400].map(tone),
    { id: 'NORMAL', freqHz: 880, label: 'Chuông thường', gain: 0.25, durationMs: 1000, type: 'square' },
  ],
  users: {},
  rooms: {},
  calibrationSessions: [],
  roomTrials: [],
  recommendations: [],
  alarmLogs: [],
})

// Báo lỗi (throw) khi trình duyệt chặn lưu trữ, để giao diện nói cho người dùng biết.
export function loadStore(storage = window.localStorage) {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return emptyStore()
  try {
    const store = JSON.parse(raw)
    if (store.schemaVersion === SCHEMA_VERSION) return store
  } catch {
    // Không đọc được, xử lý như dữ liệu lạ ở dưới.
  }
  // Dữ liệu hỏng hoặc của demo V3 (cùng khóa, khác cấu trúc): giữ bản sao, không trộn vào hồ sơ đo thật.
  storage.setItem(`${STORAGE_KEY}.ban-sao`, raw)
  return emptyStore()
}

export function saveStore(store, storage = window.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ ...store, updatedAt: new Date().toISOString() }))
}

const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export function addUser(store, displayLabel) {
  const id = newId('u')
  const user = {
    id,
    displayLabel: displayLabel.trim(),
    profile: null,
    alarm: { timeHHMM: '07:00', soundToneHz: null, isFastDemo: false, triggerAtMs: null, status: 'idle' },
  }
  return { ...store, activeUserId: id, users: { ...store.users, [id]: user } }
}

export const setActiveUser = (store, userId) => ({ ...store, activeUserId: userId })

const updateProfile = (store, userId, profile) => ({
  ...store,
  users: { ...store.users, [userId]: { ...store.users[userId], profile } },
})

export function saveUserProfile(store, userId, { scores, defaultToneHz, volumeLevel, gain, deviceInfo }) {
  return updateProfile(store, userId, {
    defaultToneHz,
    volumeLevel,
    gain,
    deviceInfo,
    testedAt: new Date().toISOString(),
    trialsPerFreq: REPEATS,
    scores,
  })
}

// Chỉ đổi âm, giữ nguyên số đo.
export const setDefaultTone = (store, userId, defaultToneHz) =>
  updateProfile(store, userId, { ...store.users[userId].profile, defaultToneHz })

// Lưu cả thứ tự phát và các lượt đã nghe, để đối chiếu lại được số đếm trong hồ sơ.
export function addCalibrationSession(store, userId, { trials, heardTurns, counts, volumeLevel, deviceInfo }) {
  const session = {
    id: newId('cal'),
    userId,
    mode: 'self_test',
    status: 'completed',
    stoppedEarly: false,
    volumeLevel,
    deviceInfo,
    createdAt: new Date().toISOString(),
    trials,
    heardTurns,
    counts,
  }
  return { ...store, calibrationSessions: [...store.calibrationSessions, session] }
}
