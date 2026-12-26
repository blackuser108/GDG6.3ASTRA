// Số trong file này là dữ liệu giả lập để kiểm tra code, không phải số đo thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  LEVELS, MAX_CENTER, MAX_STEP, MIN_CENTER, buildSelfTest, centerOf, countSelfTest, findStartLevel,
  gainForStep, levelGainsAround, stepForGain,
} from '../../src/logic/levels.js'
import { CEILING_GAIN } from '../../src/logic/alarm.js'

test('Đúng 22 lượt: mỗi mức 5, im lặng 2, thứ tự khác nhau mỗi lần', () => {
  const orders = new Set()
  for (let run = 0; run < 200; run++) {
    const trials = buildSelfTest()
    assert.deepEqual(trials.map((t) => t.turn), Array.from({ length: 22 }, (_, i) => i + 1))
    for (const level of LEVELS) assert.equal(trials.filter((t) => t.level === level).length, 5)
    assert.equal(trials.filter((t) => t.level === 'SILENT').length, 2)
    orders.add(trials.map((t) => t.level).join())
  }
  assert.equal(orders.size, 200)
})

test('Đếm riêng từng mức và lượt im lặng', () => {
  const trials = ['M3', 'SILENT', 'M1', 'M3', 'SILENT', 'M4'].map((level, i) => ({ turn: i + 1, level }))
  assert.deepEqual(countSelfTest({ trials, heardTurns: [1, 4, 5, 6, 6, 0, 7] }), { counts: { M1: 0, M2: 0, M3: 2, M4: 1 }, silentHeard: 1 })
  assert.deepEqual(countSelfTest({ trials, heardTurns: [] }), { counts: { M1: 0, M2: 0, M3: 0, M4: 0 }, silentHeard: 0 })
})

test('Mức bắt đầu', () => {
  const start = (heard, silentHeard = 0) => {
    const { level, status } = findStartLevel({ counts: Object.fromEntries(LEVELS.map((l, i) => [l, heard[i]])), silentHeard })
    return `${level} ${status}`
  }
  assert.equal(start([0, 3, 5, 5]), 'M3 ok')
  assert.equal(start([0, 0, 0, 4]), 'M4 ok')
  assert.equal(start([4, 5, 5, 5]), 'M1 at-min')
  assert.equal(start([0, 0, 2, 3]), 'null none')
  assert.equal(start([0, 4, 5, 3]), 'null none')
  assert.equal(start([4, 2, 5, 5]), 'M3 uneven')
  assert.equal(start([5, 5, 3, 5]), 'M4 uneven')
  assert.equal(start([0, 3, 5, 5], 1), 'M3 ok')
  assert.equal(start([0, 3, 5, 5], 2), 'null invalid')
  assert.equal(start([5, 5, 5, 5], 2), 'null invalid')
})

test('Bốn mức cách nhau 6 dB, không vượt trần, xuống được thấp hơn mức 1 của bản trước', () => {
  for (let center = MIN_CENTER; center <= MAX_CENTER; center++) {
    const gains = Object.values(levelGainsAround(center))
    for (let i = 1; i < gains.length; i++) assert.ok(Math.abs(20 * Math.log10(gains[i] / gains[i - 1]) - 6) < 1e-9)
    assert.ok(gains[3] <= CEILING_GAIN + 1e-12)
    assert.equal(centerOf(levelGainsAround(center)), center)
  }
  const oldLevel1 = 0.15 * 10 ** (-9 / 5)
  assert.ok(20 * Math.log10(oldLevel1 / levelGainsAround(MIN_CENTER).M1) > 20)
  for (let step = 1; step <= MAX_STEP; step++) assert.equal(stepForGain(gainForStep(step)), step)
})
