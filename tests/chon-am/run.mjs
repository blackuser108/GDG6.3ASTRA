// Chạy từ thư mục gốc của repo: node tests/chon-am/run.mjs
// Mã thoát: 0 = sản phẩm đạt hết, 1 = có ca không đạt, 2 = chưa nối đủ với sản phẩm.
import { isDeepStrictEqual } from 'node:util'
import { levelCases, normalCases, roomCases, roomCountingCases, selfCountingCases } from './cases.mjs'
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

// Mỗi phần kiểm tra trả về câu báo lỗi, hoặc undefined nếu đạt.
const checkSelfCounting = ({ trials, heardTurns, expected }) => ({
  countSelfTest: (fn) => mismatch(expected, fn(structuredClone({ trials, heardTurns }))),
})

const checkRoomCounting = ({ trials, responses, expected }) => ({
  countRoomTrial: (fn) => mismatch({ counts: expected }, { counts: fn(structuredClone({ trials, responses })) }),
})

const checkLevel = ({ counts, silentHeard, expected }) => ({
  findStartLevel: (fn) => mismatch(expected, fn(structuredClone({ counts, silentHeard }))),
})

const checkNormal = ({ saved, normal, expected }) => ({
  verifyAgainstNormal: (fn) => mismatch(expected, fn(structuredClone({ saved, normal, setterId: SETTER }))),
})

// Chỉ được trả số người: không mã người, không danh sách, không bảng số lượt.
function leak(result, users) {
  if (Object.values(result ?? {}).some((value) => value !== null && typeof value === 'object')) return `trả thừa chi tiết: ${show(result)}`
  if (Object.keys(users).some((id) => id !== SETTER && show(result).includes(id))) return `để lộ mã người: ${show(result)}`
}

const checkRoom = ({ users, steps }) => ({
  countPeersAtOrBelow: (fn) => {
    const shared = structuredClone(users)
    for (const [i, { members, pending, count }] of steps.entries()) {
      const where = steps.length > 1 ? `bước ${i + 1}, ` : ''
      const result = fn({ userId: SETTER, room: structuredClone({ members, pending }), users: shared })
      const problem = mismatch({ count }, result) ?? leak(result, users)
      if (problem) return where + problem
      if (!isDeepStrictEqual(shared, users)) return `${where}hồ sơ bị thay đổi`
    }
  },
})

const groups = [
  ['Đếm khi tự nghe', selfCountingCases, checkSelfCounting],
  ['Mức bắt đầu', levelCases, checkLevel],
  ['Phòng', roomCases, checkRoom],
  ['Đếm khi thử trong phòng', roomCountingCases, checkRoomCounting],
  ['So với chuông thường', normalCases, checkNormal],
]

const LEVEL_TEXT = {
  ok: '', 'at-min': ', chưa tìm được mức nhỏ nhất', uneven: ', không đều',
  none: 'không đạt', invalid: 'không tính',
}

function expectedText({ expected, steps }) {
  if (steps) return steps.map(({ count }) => (count === null ? 'không hiện số' : `${count} bạn`)).join(' > ')
  if (expected.status) return (expected.level ?? '') + LEVEL_TEXT[expected.status]
  if ('passed' in expected) return expected.passed ? 'đạt, giữ mức đã lưu' : 'không đạt, khuyên tăng mức hoặc dùng chuông thường'
  return show(expected)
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
