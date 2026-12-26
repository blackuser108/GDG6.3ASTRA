// Số trong file này là dữ liệu giả lập để kiểm tra code, không phải số đo thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createProfileStore, STORAGE_KEY } from '../../src/data/profiles.js'

function fakeStorage() {
  const data = new Map()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
}

test('Mở lại vẫn còn đủ hồ sơ', () => {
  const storage = fakeStorage()
  const id = createProfileStore(storage).addProfile('P1').activeId
  createProfileStore(storage).saveTest(id, { counts: { T800: 5 } }, 'T800')
  const [profile] = createProfileStore(storage).load().profiles
  assert.equal(profile.toneId, 'T800')
  assert.equal(profile.test.counts.T800, 5)
})

test('Hai hồ sơ không ghi đè nhau, kể cả khi mở hai tab', () => {
  const storage = fakeStorage()
  const tab1 = createProfileStore(storage)
  const tab2 = createProfileStore(storage)
  tab1.load()
  tab2.load()
  const p1 = tab1.addProfile('P1').activeId
  const p2 = tab2.addProfile('P2').activeId
  tab1.saveTest(p1, { counts: {} }, 'T800')
  tab2.saveTest(p2, { counts: {} }, 'T2400')
  const { profiles } = createProfileStore(storage).load()
  assert.deepEqual(profiles.map((p) => [p.name, p.toneId]), [['P1', 'T800'], ['P2', 'T2400']])
})

test('Dữ liệu hỏng được giữ bản sao, ứng dụng vẫn mở', () => {
  const storage = fakeStorage()
  storage.setItem(STORAGE_KEY, '{hỏng')
  assert.deepEqual(createProfileStore(storage).load().profiles, [])
  assert.equal(storage.getItem(`${STORAGE_KEY}_hong`), '{hỏng')
})

test('Trình duyệt chặn lưu thì vẫn dùng được trong tab', () => {
  const blocked = () => { throw new Error('chặn') }
  const store = createProfileStore({ getItem: blocked, setItem: blocked })
  store.addProfile('P1')
  assert.equal(store.load().profiles.length, 1)
  assert.equal(store.isPersisted(), false)
})
