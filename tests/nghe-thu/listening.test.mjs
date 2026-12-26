// Số trong file này là dữ liệu giả lập để kiểm tra code, không phải số đo thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { TONES, buildSchedule, countHeard, assessCounts } from '../../src/logic/listening.js'

const ids = TONES.map((tone) => tone.id)
const counts = (...n) => Object.fromEntries(ids.map((id, i) => [id, n[i]]))

test('Lịch có đúng 20 lượt, mỗi mẫu 5 lượt', () => {
  for (let run = 0; run < 200; run++) {
    const schedule = buildSchedule(ids)
    assert.equal(schedule.length, 20)
    for (const id of ids) assert.equal(schedule.filter((s) => s === id).length, 5)
  }
})

test('Hai lần chạy cho thứ tự khác nhau', () => {
  const orders = new Set(Array.from({ length: 200 }, () => buildSchedule(ids).join()))
  assert.equal(orders.size, 200)
})

test('Đếm đúng các lượt đã ghi', () => {
  const schedule = ['B', 'A', 'C', 'B', 'A', 'C']
  assert.deepEqual(countHeard({ schedule, heard: [1, 2, 4] }), { A: 1, B: 2, C: 0 })
  assert.deepEqual(countHeard({ schedule, heard: [] }), { A: 0, B: 0, C: 0 })
  assert.deepEqual(countHeard({ schedule, heard: [1, 1, 0, 7] }), { A: 0, B: 1, C: 0 })
})

test('Có mẫu từ 4/5 thì gợi ý mẫu nghe được nhiều nhất', () => {
  assert.deepEqual(assessCounts(counts(4, 5, 3, 0)), {
    status: 'suggest', suggestedId: 'T1200', eligibleIds: ['T800', 'T1200'],
  })
  assert.equal(assessCounts(counts(0, 0, 0, 4)).suggestedId, 'T2400')
  assert.equal(assessCounts(counts(3, 5, 5, 2)).suggestedId, 'T1200')
  assert.equal(assessCounts(counts(4, 4, 4, 4)).status, 'suggest')
})

test('Không mẫu nào đạt 4/5 thì không gợi ý', () => {
  assert.deepEqual(assessCounts(counts(3, 3, 3, 3)), { status: 'none', suggestedId: null, eligibleIds: [] })
  assert.equal(assessCounts(counts(0, 0, 0, 0)).status, 'none')
})

test('Cả bốn mẫu 5/5 thì báo chưa phân biệt được', () => {
  const result = assessCounts(counts(5, 5, 5, 5))
  assert.equal(result.status, 'all-perfect')
  assert.equal(result.suggestedId, null)
})
