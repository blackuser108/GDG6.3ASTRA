// Số trong file này là dữ liệu giả lập để kiểm tra code, không phải số đo thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { STORAGE_KEY, addUser, loadStore, saveStore, saveUserProfile } from '../../src/data/store.js'
import { levelGainsAround } from '../../src/logic/levels.js'

function fakeStorage(raw) {
  const data = new Map(raw === undefined ? [] : [[STORAGE_KEY, raw]])
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
}
const levelGains = levelGainsAround(11)
const result = (level) => ({
  level, status: 'ok', counts: { M1: 0, M2: 3, M3: 5, M4: 5 }, silentHeard: 0, levelGains,
  device: 'Loa giả lập', systemVolume: 25, trials: [{ turn: 1, level: 'M3' }], heardTurns: [1],
})

test('Mở lại vẫn còn đủ hồ sơ, gain là độ lớn thật của mức bắt đầu', () => {
  const storage = fakeStorage()
  const added = addUser(loadStore(storage), 'P1')
  const id = added.activeUserId
  saveStore(saveUserProfile(added, id, result('M3')), storage)
  const store = loadStore(storage)
  const { testedAt, ...profile } = store.users[id].profile
  assert.deepEqual(profile, {
    level: 'M3', status: 'ok', counts: { M1: 0, M2: 3, M3: 5, M4: 5 }, silentHeard: 0, levelGains, gain: levelGains.M3,
    device: 'Loa giả lập', systemVolume: 25, toneHz: 1200, trialsPerLevel: 5,
  })
  assert.ok(!Number.isNaN(Date.parse(testedAt)))
  assert.deepEqual(store.calibrationSessions[0].heardTurns, [1])
})

test('Hai hồ sơ không ghi đè nhau', () => {
  const one = addUser(loadStore(fakeStorage()), 'P1')
  const two = addUser(one, 'P2')
  let store = saveUserProfile(two, one.activeUserId, result('M3'))
  store = saveUserProfile(store, two.activeUserId, result('M2'))
  assert.deepEqual(Object.values(store.users).map((u) => [u.displayLabel, u.profile.level]), [['P1', 'M3'], ['P2', 'M2']])
})

test('Dữ liệu theo tần số của bản trước: giữ tên, bỏ số đo và báo thức, có bản sao', () => {
  const alarm = { timeHHMM: '05:30', status: 'armed', triggerAtMs: 5000, soundToneHz: 800, startGain: 0.01, rangAt: null }
  const profile = { defaultToneHz: 800, gain: 0.15, scores: { 800: 5, 1200: 4, 1800: 2, 2400: 3 }, volumeLevel: '25%', deviceInfo: 'Loa giả lập' }
  const raw = JSON.stringify({
    schemaVersion: '3.0-profile', activeUserId: 'u-1', calibrationSessions: [], alarmLogs: [],
    users: { 'u-1': { id: 'u-1', displayLabel: 'P1', profile, alarm }, 'u-2': { id: 'u-2', displayLabel: 'P2', profile: null }, 'u-3': null },
  })
  const storage = fakeStorage(raw)
  const store = loadStore(storage)
  assert.deepEqual(Object.values(store.users).map((u) => [u.displayLabel, u.profile, u.alarm.status, u.outdated]), [
    ['P1', null, 'idle', true], ['P2', null, 'idle', false],
  ])
  assert.equal(storage.getItem(`${STORAGE_KEY}.ban-sao`), raw)
  // Lưu rồi mở lại vẫn hợp lệ, và đo lại thì hết cảnh báo.
  saveStore(saveUserProfile(store, 'u-1', result('M3')), storage)
  assert.equal(loadStore(storage).users['u-1'].profile.level, 'M3')
  assert.equal(loadStore(storage).users['u-1'].outdated, undefined)
})

test('Dữ liệu hỏng, của demo, hoặc thiếu trường: giữ bản sao, ứng dụng vẫn mở', () => {
  const added = addUser(loadStore(fakeStorage()), 'P1')
  const id = added.activeUserId
  const good = saveUserProfile(added, id, result('M3'))
  const withUser = (change) => ({ ...good, users: { [id]: { ...good.users[id], ...change } } })
  const withProfile = (change) => withUser({ profile: { ...good.users[id].profile, ...change } })
  const broken = [
    '{hỏng', 'null', '{"users":[{"name":"An","scores":[5,4,2,3]}],"rooms":[]}', '{"schemaVersion":"3.0-profile","users":null}',
    ...[
      { schemaVersion: good.schemaVersion }, { ...good, users: null }, { ...good, users: [] }, { ...good, users: { [id]: null } },
      { ...good, calibrationSessions: null }, { ...good, alarmLogs: null },
      withUser({ alarm: null }), withUser({ alarm: { ...good.users[id].alarm, timeHHMM: '25:00' } }), withUser({ quickTest: { status: 'armed' } }),
      withProfile({ level: 800 }), withProfile({ gain: null }), withProfile({ counts: undefined }), withProfile({ systemVolume: '25%' }),
    ].map((data) => JSON.stringify(data)),
  ]
  for (const raw of broken) {
    const storage = fakeStorage(raw)
    assert.deepEqual(loadStore(storage).users, {}, raw)
    assert.equal(storage.getItem(`${STORAGE_KEY}.ban-sao`), raw)
  }
})
