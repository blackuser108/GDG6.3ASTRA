// Số trong file này là dữ liệu giả lập để kiểm tra code, không phải số đo thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { NORMAL_GAIN, buildRoomTrial, countRoomTrial, verifyAgainstNormal } from '../../src/logic/room-trial.js'
import { levelGainsAround } from '../../src/logic/levels.js'
import { addRoomTrial, addUser, loadStore, raiseStartLevel, saveStore, saveUserProfile } from '../../src/data/store.js'

test('Đúng 10 lượt, mỗi loại 5, thứ tự khác nhau', () => {
  const orders = new Set()
  for (let run = 0; run < 100; run++) {
    const trials = buildRoomTrial()
    assert.deepEqual(trials.map((t) => t.turn), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    assert.equal(trials.filter((t) => t.sampleId === 'SAVED').length, 5)
    assert.equal(trials.filter((t) => t.sampleId === 'NORMAL').length, 5)
    orders.add(trials.map((t) => t.sampleId).join())
  }
  assert.ok(orders.size > 50) // chỉ có 252 thứ tự
  assert.equal(NORMAL_GAIN, 0.15)
})

test('Nói rõ điều kiện nào không đạt', () => {
  const check = (saved, normal) => verifyAgainstNormal({ saved, normal, setterId: 'P1' }).checks
  assert.deepEqual(check({ P1: 3, P2: 0 }, { P1: 5, P2: 5 }), { setterHeard: false, setterNotWorse: false, peersLower: true })
  assert.deepEqual(check({ P1: 5, P2: 5 }, { P1: 5, P2: 5 }), { setterHeard: true, setterNotWorse: true, peersLower: false })
  assert.deepEqual(countRoomTrial({ trials: buildRoomTrial(), responses: { P1: [] } }), { SAVED: { P1: 0 }, NORMAL: { P1: 0 } })
})

test('Kết quả xấu cũng được lưu và không đổi hồ sơ. Tăng mức chỉ khi người dùng yêu cầu', () => {
  const data = new Map()
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  let store = addUser(loadStore(storage), 'P1')
  const id = store.activeUserId
  const levelGains = levelGainsAround(11)
  store = saveUserProfile(store, id, {
    level: 'M3', status: 'ok', counts: { M1: 0, M2: 3, M3: 5, M4: 5 }, silentHeard: 0, levelGains, device: 'Loa giả lập', systemVolume: 25, trials: [], heardTurns: [],
  })
  const before = store.users[id].profile
  store = addRoomTrial(store, { id: 'rt-1', passed: false })
  assert.deepEqual(store.users[id].profile, before)
  store = raiseStartLevel(store, id)
  assert.equal(store.users[id].profile.level, 'M4')
  assert.equal(store.users[id].profile.gain, levelGains.M4)
  assert.deepEqual(raiseStartLevel(store, id), store)
  saveStore(store, storage)
  assert.deepEqual(loadStore(storage).roomTrials, [{ id: 'rt-1', passed: false }])
  assert.equal(loadStore(storage).users[id].profile.level, 'M4')
})
