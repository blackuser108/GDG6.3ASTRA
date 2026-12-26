// Chạy từ thư mục gốc của repo: node tests/chon-am/run.mjs
// Mã thoát: 0 = sản phẩm đạt hết, 1 = có ca không đạt, 2 = chưa nối đủ với sản phẩm.
import { isDeepStrictEqual } from 'node:util'
import { countingCases, selectionCases } from './cases.mjs'
import * as sample from './ham-mau.mjs'
import * as product from './ket-noi.mjs'

const OWNER = 'P1'
const TONES = ['A', 'B', 'C'].map((id) => ({ id, gain: 0.1 })) // độ lớn giả lập, như nhau
const NOT_CONNECTED = 'CHƯA NỐI VỚI SẢN PHẨM'

const label = (toneId) => (toneId === 'normal' ? 'chuông thường' : toneId === null ? 'không có âm phù hợp' : `âm ${toneId}`)
const show = (value) => JSON.stringify(value) ?? String(value)
const pass = { status: 'ĐẠT' }
const fail = (detail) => ({ status: 'KHÔNG ĐẠT', detail })
const missing = (names) => ({ status: NOT_CONNECTED, detail: `còn thiếu ${names.join(', ')}` })

function checkCounting(testCase, fns) {
  if (!fns.countHeard) return missing(['countHeard'])
  const actual = fns.countHeard(structuredClone({ schedule: testCase.schedule, heard: testCase.heard }))
  return isDeepStrictEqual({ ...actual }, testCase.expected)
    ? pass
    : fail(`cần ${show(testCase.expected)}, nhận ${show(actual)}`)
}

function checkSelection(testCase, fns) {
  const { counts, recheck, expected } = testCase
  const needed = recheck ? ['selectTone', 'verifyTone'] : ['selectTone']

  if (fns.selectTone) {
    const result = fns.selectTone(structuredClone({ ownerId: OWNER, tones: TONES, counts }))
    if (result?.toneId === undefined) return fail(`selectTone phải trả về { toneId }, nhận ${show(result)}`)
    if (result.toneId !== expected.selected)
      return fail(`vòng thử: cần ${label(expected.selected)}, nhận ${label(result.toneId)}`)
  }

  let final = 'normal'
  if (recheck && fns.verifyTone) {
    const result = fns.verifyTone(structuredClone({ ownerId: OWNER, ...recheck }))
    if (typeof result?.keep !== 'boolean') return fail(`verifyTone phải trả về { keep: true/false }, nhận ${show(result)}`)
    if (result.keep) final = expected.selected
  }

  const absent = needed.filter((name) => !fns[name])
  if (absent.length && !(recheck && fns.verifyTone && final !== expected.final)) return missing(absent)
  return final === expected.final ? pass : fail(`kết quả cuối: cần ${label(expected.final)}, nhận ${label(final)}`)
}

function runAll(title, fns) {
  console.log(`\n${title}`)
  const all = [
    ...countingCases.map((testCase) => [testCase, checkCounting]),
    ...selectionCases.map((testCase) => [testCase, checkSelection]),
  ]
  return all.map(([testCase, check]) => {
    let result
    try {
      result = check(testCase, fns)
    } catch (error) {
      result = fail(`hàm báo lỗi: ${error?.message ?? error}`)
    }
    const expected = testCase.expected.final ? label(testCase.expected.final) : show(testCase.expected)
    console.log(`  [${testCase.data}] Ca ${testCase.id}. ${testCase.name} | kết quả đúng: ${expected} | ${result.status}`)
    if (result.detail) console.log(`      ${result.detail}`)
    if (result.status === 'KHÔNG ĐẠT') console.log(`      Vì sao: ${testCase.why}`)
    return result.status
  })
}

const unlabeled = [...countingCases, ...selectionCases].filter((testCase) => testCase.data !== 'giả lập')
if (unlabeled.length) {
  console.error(`Ca ${unlabeled.map((testCase) => testCase.id).join(', ')} thiếu nhãn "giả lập".`)
  process.exit(1)
}

const count = (statuses, status) => statuses.filter((s) => s === status).length

const sampleStatuses = runAll('1. Kiểm tra bộ ca bằng hàm mẫu (không phải sản phẩm)', sample)
const productStatuses = runAll('2. Kiểm tra hàm của sản phẩm', product)

const total = productStatuses.length
const sampleFailed = count(sampleStatuses, 'KHÔNG ĐẠT')
const failed = count(productStatuses, 'KHÔNG ĐẠT')
const waiting = count(productStatuses, NOT_CONNECTED)

console.log('\nTóm tắt')
console.log(`  Bộ ca:    ${total - sampleFailed}/${total} khớp với hàm mẫu`)
console.log(
  waiting === total
    ? '  Sản phẩm: chưa nối với sản phẩm, chưa có kết luận'
    : `  Sản phẩm: ${count(productStatuses, 'ĐẠT')} đạt, ${failed} không đạt, ${waiting} chưa nối với sản phẩm`,
)
process.exitCode = sampleFailed || failed ? 1 : waiting ? 2 : 0
