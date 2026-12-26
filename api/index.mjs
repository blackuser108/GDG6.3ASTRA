import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { get, head, put, BlobNotFoundError, BlobPreconditionFailedError } from '@vercel/blob'
import { check, eligible, parseMeasureMeta, profile, profileLoudness, validLoudness, recommendRoom, phase, tones } from '../sona/domain.mjs'

const random = () => randomBytes(32).toString('hex')
const digest = x => createHash('sha256').update(x).digest('hex')
const scryptAsync = promisify(scrypt)
const maxScryptConcurrent = 4
const maxScryptQueue = 16
let scryptActive = 0
const scryptQueue = []

function derive(pw, salt) {
  return new Promise((resolve, reject) => {
    const runTask = () => {
      scryptActive++
      scryptAsync(pw, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
        .then(resolve, reject)
        .finally(() => {
          scryptActive--
          const next = scryptQueue.shift()
          if (next) next()
        })
    }
    if (scryptActive < maxScryptConcurrent) {
      runTask()
    } else if (scryptQueue.length < maxScryptQueue) {
      scryptQueue.push(runTask)
    } else {
      reject(Object.assign(new Error('Hệ thống đang bận, hãy thử lại.'), { status: 503 }))
    }
  })
}

const day = 86400000
const stateKey = 'sona-state.json'
const maxBodyBytes = 16384
const maxRetries = 10
const maxOwnedRooms = 20
const maxPendingInvites = 20
const maxAuthPerUser = 8
const maxAuthPerIp = 30
const maxMeasuresPerUser = 6

const casDelayMs = attempt => Math.min(400, 25 * (attempt + 1)) + Math.floor(Math.random() * 36)

const baseHeaders = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'microphone=()'
}

function toMap(obj) {
  const out = Object.create(null)
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) out[k] = v
  }
  return out
}

function emptyState() {
  return { auth: toMap(), sessions: toMap(), users: toMap(), rooms: [], attempts: toMap() }
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return emptyState()
  const rooms = Array.isArray(raw.rooms) ? raw.rooms : []
  for (const room of rooms) {
    if (room?.trial) {
      room.trial.answers = toMap(room.trial.answers)
    }
  }
  return {
    auth: toMap(raw.auth),
    sessions: toMap(raw.sessions),
    users: toMap(raw.users),
    rooms,
    attempts: toMap(raw.attempts)
  }
}

function pruneTransient(db, now) {
  for (const [id, s] of Object.entries(db.sessions)) {
    if (!s || s.expires <= now) delete db.sessions[id]
  }
  for (const [key, a] of Object.entries(db.attempts)) {
    if (!a || a.until <= now) delete db.attempts[key]
  }
}

function isConflictError(err, etag) {
  if (!err) return false
  if (err instanceof BlobPreconditionFailedError || err.name === 'BlobPreconditionFailedError') return true
  if (err.code === 'CONFLICT') return true
  if (err.status === 409 || err.status === 412 || err.statusCode === 409 || err.statusCode === 412) return true
  if (!etag && typeof err.message === 'string' && err.message.toLowerCase().includes('already exists')) return true
  return false
}

export function createBlobStore(pathname = stateKey) {
  return {
    async load() {
      let res
      try {
        res = await get(pathname, {
          access: 'private',
          useCache: false,
          headers: { 'Accept-Encoding': 'identity' }
        })
      } catch (err) {
        if (err instanceof BlobNotFoundError || err?.name === 'BlobNotFoundError') {
          return { data: emptyState(), etag: null }
        }
        throw err
      }
      if (!res || res.statusCode === 404) return { data: emptyState(), etag: null }
      if (res.statusCode !== 200) {
        throw new Error(`Unexpected blob response status: ${res.statusCode}`)
      }
      const raw = await new Response(res.stream).json()
      let etag = res.blob.etag || ''
      if (!etag || /^W\//i.test(etag)) {
        const meta = await head(pathname)
        etag = meta.etag
      }
      return { data: normalizeState(raw), etag }
    },
    async save(data, etag) {
      const options = {
        access: 'private',
        addRandomSuffix: false,
        contentType: 'application/octet-stream',
        cacheControlMaxAge: 60,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false })
      }
      const res = await put(pathname, JSON.stringify(data), options)
      return res.etag
    }
  }
}

export function createMemoryStore(initial = null) {
  let blob = initial ? JSON.stringify(normalizeState(initial)) : null
  let version = initial ? 1 : 0
  return {
    async load() {
      if (blob === null) return { data: emptyState(), etag: null }
      return { data: normalizeState(JSON.parse(blob)), etag: String(version) }
    },
    async save(data, etag) {
      const current = blob === null ? null : String(version)
      if (etag !== current) {
        throw Object.assign(new Error('Precondition failed'), { code: 'CONFLICT' })
      }
      version++
      blob = JSON.stringify(data)
      return String(version)
    }
  }
}

function normalizeHost(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
}

function buildAllowedHosts(opts = {}) {
  const out = new Set()
  const add = val => {
    const h = normalizeHost(val)
    if (h) out.add(h)
  }
  if (opts.allowedHosts) {
    for (const h of opts.allowedHosts) add(h)
  }
  if (process.env.ALLOWED_HOSTS) {
    for (const h of process.env.ALLOWED_HOSTS.split(',')) add(h)
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) add(process.env.VERCEL_PROJECT_PRODUCTION_URL)
  if (process.env.VERCEL_BRANCH_URL) add(process.env.VERCEL_BRANCH_URL)
  if (process.env.VERCEL_URL) add(process.env.VERCEL_URL)
  return out
}

function expectedOrigin(request, allowedHosts) {
  const url = new URL(request.url)
  const isVercel = process.env.VERCEL === '1'
  const rawProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase()
  const proto = isVercel
    ? 'https'
    : rawProto === 'https' || rawProto === 'http'
      ? rawProto
      : url.protocol.replace(':', '')
  const rawHost = (
    request.headers.get('x-forwarded-host')?.split(',')[0].trim() ||
    request.headers.get('host')?.trim() ||
    url.host
  ).toLowerCase()
  check(rawHost && !/[\s/\\@]/.test(rawHost), 'Host không hợp lệ.', 403)
  if (allowedHosts.size > 0) {
    check(allowedHosts.has(rawHost), 'Host không hợp lệ.', 403)
  } else if (isVercel) {
    check(false, 'Host không hợp lệ.', 403)
  }
  return { origin: `${proto}://${rawHost}`, secure: isVercel || proto === 'https' }
}

function getClientIp(request) {
  if (process.env.VERCEL === '1') {
    return (
      request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() ||
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      'local'
    )
  }
  return 'local'
}

function cookieHeader(token, maxAge, secure) {
  return `sona=${token}; Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}; Max-Age=${maxAge}`
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders }
  })
}

async function readJsonBody(request) {
  const cl = request.headers.get('content-length')
  if (cl !== null) {
    check(/^\d+$/.test(cl), 'Content-Length không hợp lệ.', 400)
    check(Number(cl) < maxBodyBytes, 'Quá lớn.', 413)
  }
  let raw
  if (request.body && typeof request.body.getReader === 'function') {
    const reader = request.body.getReader()
    const chunks = []
    let totalBytes = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value || value.byteLength === 0) continue
        const buf = Buffer.from(value)
        totalBytes += buf.length
        if (totalBytes >= maxBodyBytes) {
          await reader.cancel().catch(() => {})
          check(false, 'Quá lớn.', 413)
        }
        chunks.push(buf)
      }
    } finally {
      reader.releaseLock()
    }
    raw = Buffer.concat(chunks, totalBytes).toString('utf8')
  } else {
    raw = await request.text()
    check(Buffer.byteLength(raw, 'utf8') < maxBodyBytes, 'Quá lớn.', 413)
  }
  let x
  try {
    x = JSON.parse(raw)
  } catch {
    check(false, 'JSON không hợp lệ.', 400)
  }
  check(x && typeof x === 'object' && !Array.isArray(x), 'Dữ liệu phải là object JSON.', 400)
  return x
}

function runAction(db, x, sid, now, secure) {
  const session = db.sessions[sid]
  const me = session && session.expires > now ? session.name : null
  check(me, 'Đăng nhập để tiếp tục.', 401)

  const readUser = name => (Object.hasOwn(db.users, name) ? db.users[name] : {})
  const u = Object.hasOwn(db.users, me) ? db.users[me] : {}
  const ensureUser = () => {
    if (!Object.hasOwn(db.users, me)) db.users[me] = u
    return u
  }
  const rooms = db.rooms
  const r = rooms.find(v => v.id === x.room)
  const member = Boolean(r?.people.includes(me))
  const owner = r?.owner === me
  const a = u.alarm
  const p = u.profile
  const status = phase(a, now)
  let alarmAutoClosed = false
  if (status === 'missed' && !a.result) {
    a.result = 'missed'
    a.endedAt = a.due + 15000
    alarmAutoClosed = true
    ensureUser()
  } else if (status === 'unanswered' && !a.result) {
    a.result = 'unanswered'
    a.endedAt = a.due + 60000
    alarmAutoClosed = true
    ensureUser()
  }
  const active = ['armed', 'due', 'ringing'].includes(status)
  const target = x.target

  function invalidate(room) {
    room.rev++
    if (room.trial) room.trial = null
  }

  function roomView(v) {
    const others = v.people.filter(n => n !== me)
    const peers = others.map(n => readUser(n).profile).filter(pr => pr?.share === true && pr.protocol === 1)
    const useLoudness =
      validLoudness(p?.loudness) &&
      peers.length === others.length &&
      peers.every(pr => validLoudness(pr.loudness))
    const rec = recommendRoom({
      ownerScores: p?.scores,
      preferred: p?.tone,
      peerCount: others.length,
      comparablePeerScores: peers.map(pr => pr.scores),
      ...(useLoudness
        ? {
            ownerLoudness: p.loudness,
            comparablePeerLoudness: peers.map(pr => pr.loudness)
          }
        : {})
    })
    const t = v.trial?.expires > now ? v.trial : null
    const trialSummary = t && t.by === me
      ? (() => {
          const vals = Object.values(t.answers).map(val => (typeof val === 'number' ? val : val ? 2 : 0))
          const levels = [0, 0, 0, 0]
          for (const lv of vals) if (lv >= 0 && lv <= 3) levels[lv]++
          return {
            hz: t.hz,
            count: vals.length,
            heard: vals.some(lv => lv > 0),
            levels,
            maxLevel: vals.length ? Math.max(...vals) : 0
          }
        })()
      : null
    return {
      id: v.id,
      title: v.title,
      owner: v.owner,
      people: v.people,
      rev: v.rev,
      pending: v.owner === me ? v.invites.filter(i => i.until > now) : [],
      coverage: others.length >= 3 && peers.length === others.length ? peers.length : 0,
      recommendationStatus: rec.status,
      recommendation: rec.recommendation,
      trial:
        t && {
          id: t.id,
          by: t.by,
          expires: t.expires,
          replied: Object.hasOwn(t.answers, me),
          ...(trialSummary || {})
        }
    }
  }

  switch (x.op) {
    case 'state':
      break
    case 'logout':
      check(!active || a.sid !== sid, 'Hủy báo thức ở phiên này trước khi đăng xuất.', 409)
      delete db.sessions[sid]
      return {
        body: {},
        dirty: true,
        headers: { 'Set-Cookie': cookieHeader('', 0, secure) }
      }
    case 'measure': {
      check(!active, 'Hủy báo thức trước khi đo lại.', 409)
      const mKey = 'measure:' + me
      const mBucket = Object.hasOwn(db.attempts, mKey) ? db.attempts[mKey] : { count: 0, until: 0 }
      if (now >= mBucket.until) {
        mBucket.count = 0
        mBucket.until = now + 60000
      }
      check(mBucket.count < maxMeasuresPerUser, 'Hãy thử lại sau một phút.', 429)
      mBucket.count++
      db.attempts[mKey] = mBucket
      try {
        const scores = profile(x.events)
        const loudness = profileLoudness(x.events)
        const meta = parseMeasureMeta(x.meta)
        const tone = eligible(scores).sort((aHz, bHz) => {
          const loudDiff = loudness ? loudness[tones.indexOf(bHz)] - loudness[tones.indexOf(aHz)] : 0
          const diff = scores[tones.indexOf(bHz)] - scores[tones.indexOf(aHz)]
          return loudDiff || diff || aHz - bHz
        })[0]
        check(tone, 'Không âm nào đạt 4/5. Giữ hồ sơ cũ nếu có. Dùng báo thức hệ thống hoặc thử lại.', 422)
        ensureUser().profile = {
          scores,
          ...(loudness ? { loudness } : {}),
          tone,
          share: false,
          protocol: 1,
          at: now,
          device: sid,
          gain: 0.025,
          ...(meta ? { meta } : {})
        }
        rooms.filter(v => v.people.includes(me)).forEach(invalidate)
      } catch (err) {
        return { dirty: true, error: err }
      }
      break
    }
    case 'preference':
      check(p, 'Chưa có hồ sơ.', 409)
      check(tones.includes(x.hz) && eligible(p.scores).includes(x.hz), 'Âm chưa đạt 4/5.', 400)
      p.tone = x.hz
      break
    case 'share':
    case 'erase':
      check(p, 'Chưa có hồ sơ.', 409)
      if (x.op === 'erase') {
        check(!active, 'Hủy báo thức trước khi xóa hồ sơ.', 409)
        delete u.profile
        delete u.alarm
      } else {
        check(typeof x.enabled === 'boolean', 'Giá trị chia sẻ không hợp lệ.', 400)
        p.share = x.enabled
      }
      rooms.filter(v => v.people.includes(me)).forEach(invalidate)
      break
    case 'create':
      check(typeof x.title === 'string' && x.title.trim() && x.title.trim().length <= 48, 'Tên phòng cần 1–48 ký tự.', 400)
      check(rooms.filter(v => v.owner === me).length < maxOwnedRooms, 'Bạn đã đạt giới hạn 20 phòng đang sở hữu.', 409)
      rooms.push({ id: random(), title: x.title.trim(), owner: me, people: [me], invites: [], rev: 1 })
      break
    case 'invite':
      check(r, 'Không tìm thấy phòng.', 403)
      check(owner, 'Chỉ chủ phòng mới được mời.', 403)
      check(typeof target === 'string' && Object.hasOwn(db.auth, target), 'Tài khoản không tồn tại.', 400)
      check(!r.people.includes(target), 'Tài khoản đã tham gia phòng.', 409)
      r.invites = r.invites.filter(i => i.name !== target && i.until > now)
      check(r.invites.length < maxPendingInvites, 'Phòng đã đạt giới hạn 20 lời mời đang chờ.', 409)
      r.invites.push({ name: target, token: random(), until: now + day })
      break
    case 'revoke':
    case 'accept':
    case 'decline': {
      check(r, 'Không tìm thấy phòng.', 403)
      if (x.op === 'revoke') check(owner, 'Chỉ chủ phòng mới được thu hồi lời mời.', 403)
      const inv = r.invites.find(i => i.token === x.token)
      check(inv, 'Lời mời không hợp lệ hoặc đã được xử lý.', 409)
      if (x.op !== 'revoke') check(inv.name === me, 'Bạn không phải người nhận lời mời này.', 403)
      if (inv.until <= now) check(false, 'Lời mời đã hết hạn.', 409)
      r.invites = r.invites.filter(i => i !== inv && i.until > now)
      if (x.op === 'accept') {
        if (!r.people.includes(me)) r.people.push(me)
        invalidate(r)
      }
      break
    }
    case 'transfer':
      check(r && owner, 'Chỉ chủ phòng mới được chuyển quyền.', 403)
      check(typeof target === 'string' && r.people.includes(target) && target !== me, 'Thành viên không hợp lệ.', 400)
      r.owner = target
      r.invites = []
      invalidate(r)
      break
    case 'remove':
      check(r && member && (owner || target === me), 'Không có quyền thực hiện thao tác này.', 403)
      check(target !== r.owner, 'Chủ phòng phải chuyển quyền trước khi rời.', 409)
      check(typeof target === 'string' && r.people.includes(target), 'Thành viên không có trong phòng.', 400)
      r.people = r.people.filter(n => n !== target)
      r.invites = r.invites.filter(i => i.until > now)
      invalidate(r)
      break
    case 'close':
      check(r && owner, 'Chỉ chủ phòng mới được đóng phòng.', 403)
      check(r.people.length === 1, 'Chỉ đóng phòng khi chỉ còn chủ phòng.', 409)
      rooms.splice(rooms.indexOf(r), 1)
      break
    case 'trial':
      check(r && member, 'Chỉ thành viên phòng mới được tạo lượt thử.', 403)
      check(p && r.people.length > 1, 'Cần hồ sơ và ít nhất hai thành viên.', 409)
      check(!r.trial || r.trial.expires <= now, 'Đang có lượt thử khác.', 409)
      r.trial = { id: random(), by: me, hz: p.tone, expires: now + 120000, answers: Object.create(null) }
      break
    case 'reply':
    case 'end': {
      check(r && member, 'Bạn không thuộc phòng này.', 403)
      const t = r.trial
      check(t && t.id === x.trial && t.expires > now, 'Lượt thử đã kết thúc hoặc thành viên đã đổi.', 409)
      if (x.op === 'end') {
        check(me === t.by, 'Chỉ người tạo lượt thử mới được kết thúc.', 403)
        r.trial = null
      } else {
        check(me !== t.by, 'Người tạo không tự phản hồi.', 403)
        check(!Object.hasOwn(t.answers, me), 'Bạn đã phản hồi lượt thử này.', 409)
        check(typeof x.heard === 'boolean', 'Phản hồi không hợp lệ.', 400)
        if (x.level !== undefined) {
          check(
            Number.isInteger(x.level) && x.level >= 0 && x.level <= 3 && (x.level > 0) === x.heard,
            'Mức nghe không hợp lệ.',
            400
          )
        }
        t.answers[me] = x.level !== undefined ? x.level : (x.heard ? 2 : 0)
      }
      break
    }
    case 'arm': {
      check(!active && p, 'Cần hồ sơ và không có báo thức đang chạy.', 409)
      check(Number.isSafeInteger(x.due) && x.due > now && x.due <= now + 26 * 3600000, 'Giờ hẹn không hợp lệ.', 400)
      check(tones.includes(x.hz) && eligible(p.scores).includes(x.hz), 'Âm chưa đạt 4/5.', 400)
      if (x.hz !== p.tone) {
        check(r && member, 'Không thuộc phòng để dùng gợi ý.', 403)
        const rv = roomView(r)
        check(
          x.rev === r.rev && rv.recommendationStatus === 'suggest' && x.hz === rv.recommendation,
          'Gợi ý đã thay đổi, hãy kiểm tra lại.',
          409
        )
      }
      ensureUser().alarm = { id: random(), due: x.due, hz: x.hz, sid, created: now }
      break
    }
    case 'start':
    case 'ack':
    case 'cancel':
    case 'blocked':
      check(a && a.id === x.alarm && active, 'Báo thức đã thay đổi.', 409)
      if (x.op === 'cancel') {
        a.result = 'cancelled'
        a.endedAt = now
        break
      }
      check(a.sid === sid, 'Chỉ phiên đặt báo thức mới được điều khiển phát âm.', 403)
      if (x.op === 'start') {
        check(status === 'due', 'Không thể bắt đầu.', 409)
        a.started = now
      } else if (x.op === 'blocked') {
        check(status === 'due' || status === 'ringing', 'Không thể báo chặn loa.', 409)
        a.result = 'blocked'
        a.endedAt = now
      } else {
        check(status === 'ringing', 'Chưa reo.', 409)
        a.result = 'ack'
        a.endedAt = now
      }
      break
    default:
      check(false, 'Thao tác không hợp lệ.', 400)
  }

  const alarm = u.alarm
  const pr = u.profile
  return {
    dirty: x.op !== 'state' || alarmAutoClosed,
    headers: {},
    body: {
      me,
      now,
      profile: pr && { ...pr, device: undefined, same: pr.device === sid },
      alarm: alarm && { ...alarm, sid: undefined, local: alarm.sid === sid, phase: phase(alarm, now) },
      rooms: rooms.filter(v => v.people.includes(me)).map(roomView),
      invites: rooms.flatMap(v =>
        v.invites.filter(i => i.name === me && i.until > now).map(i => ({ ...i, room: v.id, title: v.title, owner: v.owner }))
      )
    }
  }
}

export function createApiHandler(store = createBlobStore(), clock = Date.now, opts = {}) {
  const allowedHosts = buildAllowedHosts(opts)

  async function handleLogin(x, secure, clientIp) {
    const name = x.name
    check(
      typeof name === 'string' &&
        /^[a-z0-9_]{3,24}$/.test(name) &&
        typeof x.password === 'string' &&
        x.password.length >= 12 &&
        x.password.length <= 128,
      'Tên 3–24 ký tự a-z, số hoặc _. Mật khẩu 12–128 ký tự.',
      400
    )

    const ipKey = 'ip:' + digest(clientIp).slice(0, 16)
    let cachedSalt = null
    let cachedHash = null

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const { data: db, etag } = await store.load()
      const now = clock()

      const ipBucket = Object.hasOwn(db.attempts, ipKey) ? db.attempts[ipKey] : { count: 0, until: 0 }
      if (now >= ipBucket.until) {
        ipBucket.count = 0
        ipBucket.until = now + 60000
      }
      check(ipBucket.count < maxAuthPerIp, 'Hãy thử lại sau một phút.', 429)

      const bucket = Object.hasOwn(db.attempts, name) ? db.attempts[name] : { count: 0, until: 0 }
      if (now >= bucket.until) {
        bucket.count = 0
        bucket.until = now + 60000
      }
      check(bucket.count < maxAuthPerUser, 'Hãy thử lại sau một phút.', 429)

      ipBucket.count++
      bucket.count++
      db.attempts[ipKey] = ipBucket
      db.attempts[name] = bucket

      const record = Object.hasOwn(db.auth, name) ? db.auth[name] : null
      const salt = record?.salt || cachedSalt || random()
      if (salt !== cachedSalt || !cachedHash) {
        cachedSalt = salt
        cachedHash = await derive(x.password, salt)
      }

      let authError = null
      if (x.op === 'register') {
        if (record) authError = Object.assign(new Error('Tên đã được dùng.'), { status: 409 })
        else db.auth[name] = { salt, hash: cachedHash.toString('hex') }
      } else {
        const stored = record?.hash ? Buffer.from(record.hash, 'hex') : null
        if (!stored || stored.length !== cachedHash.length || !timingSafeEqual(stored, cachedHash)) {
          authError = Object.assign(new Error('Sai tài khoản hoặc mật khẩu.'), { status: 401 })
        }
      }

      let token = null
      const issuedAt = clock()
      pruneTransient(db, issuedAt)
      if (!authError) {
        token = random()
        db.sessions[digest(token)] = { name, expires: issuedAt + 30 * day }
      }

      try {
        await store.save(db, etag)
      } catch (err) {
        if (isConflictError(err, etag)) {
          if (attempt + 1 < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, casDelayMs(attempt)))
            continue
          }
          break
        }
        throw err
      }

      if (authError) throw authError
      return jsonResponse({ name }, 200, { 'Set-Cookie': cookieHeader(token, 2592000, secure) })
    }
    check(false, 'Hệ thống đang bận, hãy thử lại.', 503)
  }

  async function handleAction(x, sid, secure) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const { data: db, etag } = await store.load()
      const now = clock()
      const outcome = runAction(db, x, sid, now, secure)
      if (!outcome.dirty) {
        if (outcome.error) throw outcome.error
        return jsonResponse(outcome.body, 200, outcome.headers)
      }

      pruneTransient(db, now)
      try {
        await store.save(db, etag)
      } catch (err) {
        if (isConflictError(err, etag)) {
          if (attempt + 1 < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, casDelayMs(attempt)))
            continue
          }
          break
        }
        throw err
      }
      if (outcome.error) throw outcome.error
      return jsonResponse(outcome.body, 200, outcome.headers)
    }
    check(false, 'Hệ thống đang bận, hãy thử lại.', 503)
  }

  return {
    GET(request) {
      const url = new URL(request.url)
      if (url.pathname === '/favicon.ico' || url.searchParams.get('favicon') === '1') {
        return new Response(null, { status: 204, headers: baseHeaders })
      }
      return jsonResponse({ error: 'Đường dẫn không hợp lệ.' }, 404)
    },
    async POST(request) {
      try {
        const pathname = new URL(request.url).pathname
        check(pathname === '/api' || pathname === '/api/index', 'Đường dẫn không hợp lệ.', 404)
        const expected = expectedOrigin(request, allowedHosts)
        check(request.headers.get('origin') === expected.origin, 'Origin không hợp lệ.', 403)
        const contentType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
        check(contentType === 'application/json', 'Content-Type phải là application/json.', 400)

        const x = await readJsonBody(request)
        const cookie = request.headers.get('cookie') || ''
        const sid = digest(cookie.match(/(?:^|; )sona=([a-f0-9]{64})/)?.[1] || '')
        if (x.op === 'register' || x.op === 'login') {
          return await handleLogin(x, expected.secure, getClientIp(request))
        }
        return await handleAction(x, sid, expected.secure)
      } catch (e) {
        const status = e?.status || 500
        if (status >= 500) console.error('sona api error:', e)
        return jsonResponse({ error: e?.status ? e.message : 'Không xử lý được yêu cầu.' }, status)
      }
    }
  }
}

const handler = createApiHandler()
export const GET = request => handler.GET(request)
export const POST = request => handler.POST(request)
