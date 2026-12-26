// Chạy từ thư mục gốc của repo: node tests/chon-am/run.mjs
// Mã thoát: 0 = sản phẩm đạt hết, 1 = có ca không đạt, 2 = chưa nối đủ với sản phẩm.
import { isDeepStrictEqual } from 'node:util'
import { countingCases, defaultCatalog, normalCases, roomCases, tieCases } from './cases.mjs'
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
const checkCounting = ({ trials, responses, expected }) => ({
  computeCounts: (fn) => mismatch({ counts: expected }, { counts: fn(...structuredClone([trials, responses, Object.keys(responses)])) }),
})

const checkNormal = ({ saved, normal, expected }) => ({
  verifyAgainstNormal: (fn) =>
    mismatch(
      { passed: expected, finalSoundId: expected ? 'S800' : 'NORMAL' },
      fn(structuredClone({ S800: saved, NORMAL: normal }), 'S800', SETTER)),
})

const checkRoom = ({ steps, profiles, soundCatalog = defaultCatalog }) => ({
  suggestForRoom: (fn) => {
    const shared = structuredClone(profiles)
    for (const [i, { userId, room, expected }] of steps.entries()) {
      const where = steps.length > 1 ? `bước ${i + 1}, ` : ''
      const input = { userId, room: structuredClone(room), profiles: shared, soundCatalog: structuredClone(soundCatalog) }
      const problem = mismatch(expected, fn(input))
      if (problem) return where + problem
      if (!isDeepStrictEqual(shared, profiles)) return `${where}hồ sơ hoặc âm đã lưu bị thay đổi`
      if (!isDeepStrictEqual(input.room, room)) return `${where}danh sách phòng bị thay đổi`
    }
  },
})

const checkTie = (testCase) => ({
  selectBestSound: (fn) => {
    const { profiles, soundCatalog, tie } = testCase
    const counts = Object.fromEntries(
      Object.keys(profiles[SETTER].counts).map((sampleId) =>
        [sampleId, Object.fromEntries(Object.entries(profiles).map(([id, p]) => [id, p.counts[sampleId]]))]))
    return mismatch(tie, fn(counts, SETTER, structuredClone(soundCatalog)))
  },
  ...checkRoom(testCase),
})

const groups = [
  ['Đếm số lượt nghe thấy', countingCases, checkCounting],
  ['Gợi ý theo phòng', roomCases, checkRoom],
  ['Xử lý hòa', tieCases, checkTie],
  ['So với chuông thường', normalCases, checkNormal],
]

function expectedText({ expected, steps }) {
  if (typeof expected === 'boolean') return expected ? 'giữ âm đã lưu' : 'chuông thường'
  if (expected) return show(expected)
  return steps
    .map(({ expected: e }) =>
      e.suggestedSampleId === undefined ? `báo thiếu ${e.missingIds.join(', ')}`
      : e.suggestedSampleId === null ? 'không gợi ý'
      : `gợi ý ${e.suggestedSampleId.slice(1)} Hz (${e.suggestedTotal} thay vì ${e.savedTotal})`)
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
