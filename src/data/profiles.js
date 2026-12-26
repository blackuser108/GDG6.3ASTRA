// Hồ sơ nghe thử, lưu trong trình duyệt. Khóa khác với demo V3 (sona.profiles.v3) để không lẫn dữ liệu.
export const STORAGE_KEY = 'sona_profiles_v1'
const SCHEMA_VERSION = '1.0'
const empty = () => ({ schemaVersion: SCHEMA_VERSION, activeId: null, profiles: [] })

export function createProfileStore(storage) {
  let state = empty()
  let persisted = true

  // Luôn đọc lại trước khi sửa, để hai tab đang mở không ghi đè hồ sơ của nhau.
  function load() {
    if (!persisted) return state
    let raw
    try {
      raw = storage.getItem(STORAGE_KEY)
    } catch {
      persisted = false
      return state
    }
    if (raw === null) return (state = empty())
    try {
      const data = JSON.parse(raw)
      if (data?.schemaVersion !== SCHEMA_VERSION || !Array.isArray(data.profiles)) throw new Error('schema')
      state = data
    } catch {
      // Dữ liệu hỏng: giữ một bản sao rồi mới bắt đầu lại, không xóa âm thầm.
      try {
        storage.setItem(`${STORAGE_KEY}_hong`, raw)
      } catch {
        persisted = false
      }
      state = empty()
    }
    return state
  }

  function update(change) {
    state = change(load())
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      persisted = false
    }
    return state
  }

  const updateProfile = (id, change) =>
    update((data) => ({ ...data, profiles: data.profiles.map((p) => (p.id === id ? { ...p, ...change } : p)) }))

  return {
    load,
    isPersisted: () => persisted,
    setActive: (id) => update((data) => ({ ...data, activeId: id })),
    addProfile(name) {
      const id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
      const profile = { id, name: name.trim(), createdAt: new Date().toISOString(), toneId: null, test: null }
      return update((data) => ({ ...data, activeId: id, profiles: [...data.profiles, profile] }))
    },
    // test và toneId luôn ghi cùng nhau, nên không có hồ sơ dở dang.
    saveTest: (id, test, toneId) => updateProfile(id, { test, toneId }),
    setTone: (id, toneId) => updateProfile(id, { toneId }),
  }
}
