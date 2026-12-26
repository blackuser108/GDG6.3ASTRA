// Số trong file này là dữ liệu giả lập để kiểm tra code, không phải số đo thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { changeRoom, countPeersAtOrBelow, roomNameProblem } from '../../src/logic/rooms.js'
import { levelGainsAround } from '../../src/logic/levels.js'
import {
  addUser, createRoom, loadStore, saveStore, saveUserProfile, scheduleAlarm, setShare, updateRoom,
} from '../../src/data/store.js'

const profile = (rest) => ({ gain: 0.04, device: 'Laptop A', systemVolume: 30, ...rest })
const reasonFor = (P4, mine = {}) => {
  const ok = { share: true, profile: profile({ gain: 0.02 }) }
  const users = { P1: { profile: profile(mine) }, P2: ok, P3: ok, P4: { ...ok, ...P4 } }
  return countPeersAtOrBelow({ userId: 'P1', room: { members: Object.keys(users), pending: [] }, users })
}

test('Nói lý do không hiện số', () => {
  assert.deepEqual(reasonFor({}), { count: 3, reason: null })
  assert.equal(reasonFor({ share: false }).reason, 'not-shared')
  assert.equal(reasonFor({ profile: null }).reason, 'peer-missing')
  assert.equal(reasonFor({ profile: profile({ device: 'Laptop B' }) }).reason, 'device')
  assert.equal(reasonFor({ profile: profile({ device: ' laptop a ' }) }).count, 3)
  assert.equal(reasonFor({ profile: profile({ systemVolume: 60 }) }).reason, 'volume')
  assert.equal(reasonFor({ profile: profile({ systemVolume: null }) }).reason, 'volume')
  // Cả hai bên cùng không ghi thì vẫn không biết có giống nhau không.
  const blank = { share: true, profile: profile({ systemVolume: null }) }
  const users = { P1: blank, P2: blank, P3: blank, P4: blank }
  assert.equal(countPeersAtOrBelow({ userId: 'P1', room: { members: Object.keys(users), pending: [] }, users }).reason, 'volume')
})

test('Chỉ đúng người mới làm được từng việc', () => {
  const room = { id: 'r', name: 'Phòng 402', ownerId: 'A', members: ['A', 'B'], pending: ['C'] }
  const run = (action, actorId, targetId) => changeRoom(room, action, { actorId, targetId, name: 'Mới' })
  for (const [action, actor, target] of [
    ['rename', 'B'], ['invite', 'B', 'D'], ['invite', 'A', 'B'], ['invite', 'A', 'C'], ['cancel', 'B', 'C'], ['remove', 'B', 'A'], ['remove', 'A', 'A'],
    ['transfer', 'A', 'C'], ['accept', 'A', 'C'], ['accept', 'D'], ['decline', 'B'], ['leave', 'A'], ['delete', 'A'], ['delete', 'B'],
  ]) assert.equal(run(action, actor, target), room, `${action} ${actor}`)
  assert.equal(run('rename', 'A').name, 'Mới')
  assert.deepEqual(run('invite', 'A', 'D').pending, ['C', 'D'])
  assert.deepEqual(run('accept', 'C').members, ['A', 'B', 'C'])
  assert.deepEqual(run('decline', 'C').pending, [])
  assert.deepEqual(run('cancel', 'A', 'C').pending, [])
  assert.deepEqual(run('remove', 'A', 'B').members, ['A'])
  assert.deepEqual(run('leave', 'B').members, ['A'])
  assert.equal(run('transfer', 'A', 'B').ownerId, 'B')
  assert.equal(changeRoom({ ...room, members: ['A'] }, 'delete', { actorId: 'A' }), null)
})

test('Tên phòng', () => {
  const rooms = { r: { id: 'r', name: 'Phòng 402', ownerId: 'A' } }
  assert.ok(roomNameProblem(rooms, 'A', '  '))
  assert.ok(roomNameProblem(rooms, 'A', 'x'.repeat(33)))
  assert.ok(roomNameProblem(rooms, 'A', ' phòng 402'))
  assert.equal(roomNameProblem(rooms, 'A', 'Phòng 402', 'r'), '')
  assert.equal(roomNameProblem(rooms, 'B', 'Phòng 402'), '')
})

test('Mọi thao tác phòng giữ nguyên hồ sơ và báo thức. Đo lại thì tắt chia sẻ', () => {
  const data = new Map()
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  const measured = {
    level: 'M3', status: 'ok', counts: { M1: 0, M2: 3, M3: 5, M4: 5 }, silentHeard: 0, levelGains: levelGainsAround(11), device: 'Loa giả lập', systemVolume: 25, trials: [], heardTurns: [],
  }
  let store = addUser(loadStore(storage), 'P1')
  const a = store.activeUserId
  store = addUser(store, 'P2')
  const b = store.activeUserId
  store = scheduleAlarm(setShare(saveUserProfile(store, a, measured), a, true), a, { timeHHMM: '05:30', triggerAtMs: 5000 })
  const users = structuredClone(store.users)
  store = createRoom(store, { ownerId: a, name: 'Phòng 402' })
  const id = store.activeRoomId
  for (const [action, options] of [
    ['invite', { actorId: a, targetId: b }], ['accept', { actorId: b }], ['rename', { actorId: a, name: 'Phòng 403' }],
    ['transfer', { actorId: a, targetId: b }], ['transfer', { actorId: b, targetId: a }],
  ]) store = updateRoom(store, id, action, options)
  saveStore(store, storage)
  assert.deepEqual(loadStore(storage).rooms, store.rooms)
  assert.deepEqual([store.rooms[id].name, store.rooms[id].members], ['Phòng 403', [a, b]])
  store = updateRoom(store, id, 'remove', { actorId: a, targetId: b })
  store = updateRoom(store, id, 'delete', { actorId: a })
  assert.deepEqual(store.rooms, {})
  assert.deepEqual(store.users, users)
  assert.equal(saveUserProfile(store, a, measured).users[a].share, false)
  assert.equal(saveUserProfile(store, a, measured).users[a].alarm.status, 'armed')
})
