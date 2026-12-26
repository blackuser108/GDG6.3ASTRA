// Số trong file này là dữ liệu giả lập để kiểm tra code, không phải số đo thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { FREQUENCIES, buildShuffledTrials, computeUserCounts, assessScores } from '../../src/logic/listening.js'

const scores = (...n) => Object.fromEntries(FREQUENCIES.map((hz, i) => [hz, n[i]]))

test('Đúng 20 lượt, mỗi mẫu 5 lượt, đánh số từ 1 đến 20', () => {
  for (let run = 0; run < 200; run++) {
    const trials = buildShuffledTrials(FREQUENCIES)
    assert.deepEqual(trials.map((t) => t.turn), Array.from({ length: 20 }, (_, i) => i + 1))
    for (const hz of FREQUENCIES) assert.equal(trials.filter((t) => t.freqHz === hz).length, 5)
  }
})

test('Hai lần chạy cho thứ tự khác nhau', () => {
  const orders = new Set(Array.from({ length: 200 }, () => buildShuffledTrials(FREQUENCIES).map((t) => t.freqHz).join()))
  assert.equal(orders.size, 200)
})

test('Đếm khớp ví dụ trong docs/T-003-data-schema.md', () => {
  const order = [1800, 800, 1200, 2400, 800, 1800, 1200, 2400, 800, 1200, 1800, 800, 2400, 1200, 1800, 2400, 800, 1200, 2400, 1800]
  const trials = order.map((freqHz, i) => ({ turn: i + 1, freqHz }))
  assert.deepEqual(computeUserCounts(trials, [2, 5, 9, 12, 17, 3, 7]), { 800: 5, 1200: 2, 1800: 0, 2400: 0 })
  assert.deepEqual(computeUserCounts(trials, []), { 800: 0, 1200: 0, 1800: 0, 2400: 0 })
  assert.deepEqual(computeUserCounts(trials, [1, 1, 0, 21]), { 800: 0, 1200: 0, 1800: 1, 2400: 0 })
})

test('Có mẫu từ 4/5 thì gợi ý mẫu nghe được nhiều nhất', () => {
  assert.deepEqual(assessScores(scores(4, 5, 3, 0)), { status: 'suggest', suggestedHz: 1200, eligible: [800, 1200] })
  assert.equal(assessScores(scores(0, 0, 0, 4)).suggestedHz, 2400)
  assert.equal(assessScores(scores(3, 5, 5, 2)).suggestedHz, 1200)
  assert.equal(assessScores(scores(4, 4, 4, 4)).status, 'suggest')
})

test('Không mẫu nào đạt 4/5 thì không gợi ý', () => {
  assert.deepEqual(assessScores(scores(3, 3, 3, 3)), { status: 'none', suggestedHz: null, eligible: [] })
  assert.equal(assessScores(scores(0, 0, 0, 0)).status, 'none')
})

test('Cả bốn mẫu 5/5 thì báo chưa phân biệt được', () => {
  const result = assessScores(scores(5, 5, 5, 5))
  assert.equal(result.status, 'all-perfect')
  assert.equal(result.suggestedHz, null)
})
