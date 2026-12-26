// Số trong file này là dữ liệu giả lập để kiểm tra code, không phải số đo thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { STORAGE_KEY, loadStore, saveStore, addUser, saveUserProfile, setDefaultTone } from '../../src/data/store.js'

function fakeStorage() {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
}
const result = (defaultToneHz) => ({
  scores: { 800: 5, 1200: 4, 1800: 2, 2400: 3 }, defaultToneHz, volumeLevel: '25%', gain: 0.01, deviceInfo: 'Loa giả lập',
})

test('Mở lại vẫn còn đủ hồ sơ', () => {
  const storage = fakeStorage()
  const added = addUser(loadStore(storage), 'P1')
  saveStore(saveUserProfile(added, added.activeUserId, result(800)), storage)
  const user = loadStore(storage).users[added.activeUserId]
  assert.equal(user.displayLabel, 'P1')
  const { testedAt, ...profile } = user.profile
  assert.deepEqual(profile, { ...result(800), trialsPerFreq: 5 })
  assert.ok(!Number.isNaN(Date.parse(testedAt)))
})

test('Hai hồ sơ không ghi đè nhau', () => {
  const one = addUser(loadStore(fakeStorage()), 'P1')
  const two = addUser(one, 'P2')
  let store = saveUserProfile(two, one.activeUserId, result(800))
  store = saveUserProfile(store, two.activeUserId, result(1200))
  store = setDefaultTone(store, two.activeUserId, 800)
  store = setDefaultTone(store, one.activeUserId, 1200)
  assert.deepEqual(Object.values(store.users).map((u) => [u.displayLabel, u.profile.defaultToneHz]), [['P1', 1200], ['P2', 800]])
  assert.deepEqual(store.users[one.activeUserId].profile.scores, result(800).scores)
})

test('Dữ liệu hỏng hoặc của demo V3 được giữ bản sao, không lẫn vào hồ sơ', () => {
  for (const raw of ['{hỏng', 'null', '{"users":[{"name":"An","scores":[5,4,2,3]}],"rooms":[]}']) {
    const storage = fakeStorage()
    storage.setItem(STORAGE_KEY, raw)
    assert.deepEqual(loadStore(storage).users, {})
    assert.equal(storage.getItem(`${STORAGE_KEY}.ban-sao`), raw)
  }
})

test('Đúng phiên bản nhưng thiếu nhánh hoặc thiếu trường thì coi là hỏng', () => {
  const added = addUser(loadStore(fakeStorage()), 'P1')
  const id = added.activeUserId
  const good = saveUserProfile(added, id, result(800))
  const withProfile = (change) => ({ ...good, users: { [id]: { ...good.users[id], profile: { ...good.users[id].profile, ...change } } } })
  const broken = [
    { schemaVersion: good.schemaVersion },
    { ...good, users: null },
    { ...good, users: [] },
    { ...good, users: { [id]: null } },
    { ...good, calibrationSessions: null },
    withProfile({ scores: undefined }),
    withProfile({ gain: null }),
    withProfile({ volumeLevel: undefined }),
  ]
  for (const data of broken) {
    const storage = fakeStorage()
    storage.setItem(STORAGE_KEY, JSON.stringify(data))
    assert.deepEqual(loadStore(storage).users, {})
    assert.equal(storage.getItem(`${STORAGE_KEY}.ban-sao`), JSON.stringify(data))
  }
  const storage = fakeStorage()
  saveStore(good, storage)
  assert.deepEqual(loadStore(storage).users, good.users)
})
