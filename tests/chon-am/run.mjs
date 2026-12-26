// Chạy từ thư mục gốc của repo: node tests/chon-am/run.mjs
// Mã thoát: 0 = sản phẩm đạt hết, 1 = có ca không đạt, 2 = chưa nối đủ với sản phẩm.
import { isDeepStrictEqual } from 'node:util'
import { defaultCatalog, normalCases, roomCases, roomCountingCases, selfCountingCases, tieCases } from './cases.mjs'
import * as sample from './ham-mau.mjs'
import * as product from './ket-noi.mjs'

const SETTER = 'P1'
const PASS = 'ĐẠT'
const FAIL = 'KHÔNG ĐẠT'
const WAITING = 'CHƯA NỐI VỚI SẢN PHẨM'

const show = (value) => JSON.stringify(value) ?? String(value)
// So các trường có trong expected. Sản phẩm trả thêm trường khác vẫn được.
function mismatch(expected, actual) {
  for (const [key, value] of Object.entries(expected))
    if (!isDeepStrictEqual(actual?.[key], value)) return `${key}: cần ${show(value)}, nhận ${show(actual?.[key])}`
}

const toUserId = (code) => `u-${code.toLowerCase()}`
const toUserIds = (codes) => codes.map(toUserId).sort()

// Dựng store theo T-003 với các trường mà phần gợi ý cần.
function makeStore(profiles, soundCatalog) {
  const users = Object.entries(profiles).map(([code, profile]) => [toUserId(code), {
    id: toUserId(code),
    displayLabel: code,
    profile: profile && { ...profile, gain: 0.15, trialsPerFreq: 5 },
    alarm: { timeHHMM: '05:30', soundToneHz: profile?.defaultToneHz ?? null, triggerAtMs: null, status: 'idle' },
  }])
  return structuredClone({
    schemaVersion: '3.0-profile', activeUserId: 'u-p1', activeRoomId: 'room-402',
    soundCatalog, users: Object.fromEntries(users), rooms: {}, recommendations: [],
  })
}

function makeRoom(id, { joined, pending = [], declined = [] }) {
  const withStatus = (codes, status) => codes.map((code) => [toUserId(code), { userId: toUserId(code), status }])
  return {
    id, name: id, ownerId: toUserId(joined[0]),
    memberships: Object.fromEntries([...withStatus(joined, 'joined'), ...withStatus(pending, 'pending'), ...withStatus(declined, 'declined')]),
  }
}

function recommendationProblem(result, expected, savedHz) {
  const hz = result?.recommendedToneHz
  if (hz === undefined) return `thiếu recommendedToneHz, nhận ${show(result)}`
  // Không gợi ý đổi: trả về null hoặc chính âm đang lưu đều được.
  const change = hz === savedHz ? null : hz
  if (change !== expected.change)
    return expected.change === null ? `không được gợi ý đổi, nhận ${change} Hz` : `cần gợi ý ${expected.change} Hz, nhận ${show(hz)}`
  const fields = {
    peerTotalScore: hz === null ? undefined : expected.total,
    peerMaxTotal: expected.maxTotal,
    fallbackToNormal: expected.fallbackToNormal,
    missingProfilePeerIds: toUserIds(expected.missing),
    comparedPeerIds: expected.compared && toUserIds(expected.compared),
  }
  const wanted = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined))
  const actual = Object.fromEntries(Object.keys(wanted).map((key) => [key, Array.isArray(result[key]) ? [...result[key]].sort() : result[key]]))
  return mismatch(wanted, actual)
}

// Mỗi phần kiểm tra trả về câu báo lỗi, hoặc undefined nếu đạt.
const checkSelfCounting = ({ trials, heardTurns, freqList, expected }) => ({
  computeUserCounts: (fn) => mismatch({ counts: expected }, { counts: fn(...structuredClone([trials, heardTurns, freqList])) }),
})

const checkRoomCounting = ({ trials, responses, expected }) => ({
  computeCounts: (fn) => mismatch({ counts: expected }, { counts: fn(...structuredClone([trials, responses, Object.keys(responses)])) }),
})

const checkNormal = ({ saved, normal, expected }) => ({
  verifyAgainstNormal: (fn) =>
    mismatch(
      { passed: expected, finalSoundId: expected ? 'F800' : 'NORMAL' },
      fn(structuredClone({ F800: saved, NORMAL: normal }), 'F800', SETTER)),
})

const checkRoom = ({ steps, profiles, soundCatalog = defaultCatalog }) => ({
  computeRoomRecommendation: (fn) => {
    const store = makeStore(profiles, soundCatalog)
    const usersBefore = structuredClone(store.users)
    for (const [i, step] of steps.entries()) {
      const { userId, joined, roomId = 'room-402', expected } = step
      const where = steps.length > 1 ? `bước ${i + 1}, ` : ''
      const savedHz = profiles[userId].defaultToneHz
      if (expected.savedTotal !== undefined) {
        const savedTotal = joined.filter((code) => code !== userId && profiles[code])
          .reduce((total, code) => total + profiles[code].scores[savedHz], 0)
        if (savedTotal !== expected.savedTotal) return `${where}ca ghi sai tổng của âm đang lưu: ${expected.savedTotal}, tính ra ${savedTotal}`
      }
      store.rooms[roomId] = makeRoom(roomId, step)
      const roomsBefore = structuredClone(store.rooms)
      const problem = recommendationProblem(fn(store, { roomId, userId: toUserId(userId) }), expected, savedHz)
      if (problem) return where + problem
      if (!isDeepStrictEqual(store.users, usersBefore)) return `${where}hồ sơ, âm đã lưu hoặc báo thức bị thay đổi`
      if (!isDeepStrictEqual(store.rooms, roomsBefore)) return `${where}danh sách phòng bị thay đổi`
    }
  },
})

const checkTie = (testCase) => ({
  selectBestSound: (fn) => {
    const { profiles, soundCatalog, tie } = testCase
    const counts = Object.fromEntries(
      Object.keys(profiles[SETTER].scores).map((hz) =>
        [`F${hz}`, Object.fromEntries(Object.entries(profiles).map(([code, p]) => [code, p.scores[hz]]))]))
    return mismatch(tie, fn(counts, SETTER, structuredClone(soundCatalog)))
  },
  ...checkRoom(testCase),
})

const groups = [
  ['Đếm khi tự nghe', selfCountingCases, checkSelfCounting],
  ['Đếm khi thử trong phòng', roomCountingCases, checkRoomCounting],
  ['Gợi ý theo phòng', roomCases, checkRoom],
  ['Xử lý hòa', tieCases, checkTie],
  ['So với chuông thường', normalCases, checkNormal],
]

function expectedText({ expected, steps }) {
  if (typeof expected === 'boolean') return expected ? 'giữ âm đã lưu' : 'chuông thường'
  if (expected) return show(expected)
  return steps
    .map(({ expected: e }) => {
      const result = e.change === null ? `không gợi ý đổi${e.total === undefined ? '' : ` (tổng ${e.total})`}` : `gợi ý ${e.change} Hz (${e.total} thay vì ${e.savedTotal})`
      return e.missing.length ? `${result}, chưa tính ${e.missing.join(', ')}` : result
    })
    .join(' > ')
}

function runCase(parts, fns) {
  const absent = []
  for (const [name, check] of Object.entries(parts)) {
    if (!fns[name]) {
      absent.push(name)
      continue
    }
    try {
      const problem = check(fns[name])
      if (problem) return { status: FAIL, detail: `${name}: ${problem}` }
    } catch (error) {
      return { status: FAIL, detail: `${name} báo lỗi: ${error?.message ?? error}` }
    }
  }
  return absent.length ? { status: WAITING, detail: `còn thiếu ${absent.join(', ')}` } : { status: PASS }
}

function runAll(title, fns) {
  console.log(`\n${title}`)
  const statuses = []
  for (const [groupName, cases, toParts] of groups) {
    console.log(`  ${groupName}`)
    for (const testCase of cases) {
      const { status, detail } = runCase(toParts(testCase), fns)
      console.log(`    [${testCase.data}] Ca ${testCase.id}. ${testCase.name} | kết quả đúng: ${expectedText(testCase)} | ${status}`)
      if (detail) console.log(`        ${detail}`)
      if (status === FAIL) console.log(`        Vì sao: ${testCase.why}`)
      statuses.push(status)
    }
  }
  return statuses
}

const unlabeled = groups.flatMap(([, cases]) => cases).filter(({ data }) => data !== 'giả lập')
if (unlabeled.length) {
  console.error(`Ca ${unlabeled.map(({ id }) => id).join(', ')} thiếu nhãn "giả lập".`)
  process.exit(1)
}

const count = (statuses, status) => statuses.filter((s) => s === status).length

const sampleStatuses = runAll('1. Kiểm tra bộ ca bằng hàm mẫu (không phải sản phẩm)', sample)
const productStatuses = runAll('2. Kiểm tra hàm của sản phẩm', product)

const total = productStatuses.length
const passed = count(productStatuses, PASS)
const failed = count(productStatuses, FAIL)
const waiting = count(productStatuses, WAITING)

console.log('\nTóm tắt')
console.log(`  Bộ ca:    ${count(sampleStatuses, PASS)}/${total} khớp với hàm mẫu`)
console.log(
  waiting === total
    ? '  Sản phẩm: chưa nối với sản phẩm, chưa có kết luận'
    : `  Sản phẩm: ${passed} đạt, ${failed} không đạt, ${waiting} chưa nối với sản phẩm`,
)
process.exitCode = failed || count(sampleStatuses, FAIL) ? 1 : waiting ? 2 : 0
