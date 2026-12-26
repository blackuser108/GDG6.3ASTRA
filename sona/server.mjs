import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { check, eligible, parseMeasureMeta, profile, profileLoudness, validLoudness, recommendRoom, phase, tones } from './domain.mjs'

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
const maxBodyBytes = 16384
const maxOwnedRooms = 20
const maxPendingInvites = 20
const maxAuthPerUser = 8
const maxAuthPerIp = 30
const maxMeasuresPerUser = 6
const defaultDbPath = fileURLToPath(new URL('../sona.sqlite', import.meta.url))
const read = f => readFileSync(new URL(f, import.meta.url))

const securityHeaders = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'microphone=()'
}

function pruneBuckets(map, now) {
  for (const [key, bucket] of map) {
    if (!bucket || now >= bucket.until) map.delete(key)
  }
}

function consumeBucket(map, key, limit, now) {
  pruneBuckets(map, now)
  let bucket = map.get(key)
  if (!bucket || now >= bucket.until) {
    bucket = { count: 0, until: now + 60000 }
    map.set(key, bucket)
  }
  check(bucket.count < limit, 'Hãy thử lại sau một phút.', 429)
  bucket.count++
}

export function create(path = defaultDbPath, clock = Date.now) {
  const db = new DatabaseSync(path)
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
  CREATE TABLE IF NOT EXISTS auth(name TEXT PRIMARY KEY,salt TEXT,hash BLOB);
  CREATE TABLE IF NOT EXISTS session(id TEXT PRIMARY KEY,name TEXT,expires INTEGER);
  CREATE TABLE IF NOT EXISTS data(id TEXT PRIMARY KEY,json TEXT);`)

  const get = (q, ...args) => db.prepare(q).get(...args)
  const run = (q, ...args) => db.prepare(q).run(...args)
  const load = key => JSON.parse(get('SELECT json FROM data WHERE id=?', key)?.json || 'null')
  const save = (key, value) => run('INSERT OR REPLACE INTO data VALUES(?,?)', key, JSON.stringify(value))
  const attempts = new Map()
  const ipAttempts = new Map()
  const measureAttempts = new Map()

  async function login(x, res, now, clientIp) {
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
    consumeBucket(ipAttempts, clientIp, maxAuthPerIp, now)
    consumeBucket(attempts, name, maxAuthPerUser, now)

    const record = get('SELECT * FROM auth WHERE name=?', name)
    const salt = record?.salt || random()
    const hash = await derive(x.password, salt)
    if (x.op === 'register') {
      check(run('INSERT OR IGNORE INTO auth VALUES(?,?,?)', name, salt, hash).changes, 'Tên đã được dùng.', 409)
    } else {
      check(record && timingSafeEqual(record.hash, hash), 'Sai tài khoản hoặc mật khẩu.', 401)
    }
    const token = random()
    const issuedAt = clock()
    run('DELETE FROM session WHERE expires<=?', issuedAt)
    run('INSERT INTO session VALUES(?,?,?)', digest(token), name, issuedAt + 30 * day)
    res.setHeader('Set-Cookie', 'sona=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000')
    return { name }
  }

  // All domain writes and authorization checks execute synchronously in one SQLite transaction.
  function action(x, sid, now, res) {
    const me = get('SELECT name FROM session WHERE id=? AND expires>?', sid, now)?.name
    check(me, 'Đăng nhập để tiếp tục.', 401)

    const user = name => load('u:' + name) || {}
    const u = user(me)
    const rooms = load('rooms') || []
    for (const room of rooms) {
      if (room?.trial) {
        const rawAnswers = room.trial.answers
        room.trial.answers =
          rawAnswers && typeof rawAnswers === 'object' && !Array.isArray(rawAnswers)
            ? Object.assign(Object.create(null), rawAnswers)
            : Object.create(null)
      }
    }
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
    } else if (status === 'unanswered' && !a.result) {
      a.result = 'unanswered'
      a.endedAt = a.due + 60000
      alarmAutoClosed = true
    }
    const active = ['armed', 'due', 'ringing'].includes(status)
    const target = x.target
    let roomsDirty = false

    function invalidate(room) {
      room.rev++
      if (room.trial) room.trial = null
      roomsDirty = true
    }

    function roomView(v) {
      const others = v.people.filter(n => n !== me)
      const peers = others.map(n => user(n).profile).filter(pr => pr?.share === true && pr.protocol === 1)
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
        if (alarmAutoClosed) save('u:' + me, u)
        run('DELETE FROM session WHERE id=?', sid)
        res?.setHeader('Set-Cookie', 'sona=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0')
        return {}
      case 'measure': {
        check(!active, 'Hủy báo thức trước khi đo lại.', 409)
        consumeBucket(measureAttempts, me, maxMeasuresPerUser, now)
        const scores = profile(x.events)
        const loudness = profileLoudness(x.events)
        const meta = parseMeasureMeta(x.meta)
        const tone = eligible(scores).sort((aHz, bHz) => {
          const loudDiff = loudness ? loudness[tones.indexOf(bHz)] - loudness[tones.indexOf(aHz)] : 0
          const diff = scores[tones.indexOf(bHz)] - scores[tones.indexOf(aHz)]
          return loudDiff || diff || aHz - bHz
        })[0]
        check(tone, 'Không âm nào đạt 4/5. Giữ hồ sơ cũ nếu có. Dùng báo thức hệ thống hoặc thử lại.', 422)
        u.profile = {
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
        roomsDirty = true
        break
      case 'invite':
        check(r, 'Không tìm thấy phòng.', 403)
        check(owner, 'Chỉ chủ phòng mới được mời.', 403)
        check(typeof target === 'string' && get('SELECT name FROM auth WHERE name=?', target), 'Tài khoản không tồn tại.', 400)
        check(!r.people.includes(target), 'Tài khoản đã tham gia phòng.', 409)
        r.invites = r.invites.filter(i => i.name !== target && i.until > now)
        check(r.invites.length < maxPendingInvites, 'Phòng đã đạt giới hạn 20 lời mời đang chờ.', 409)
        r.invites.push({ name: target, token: random(), until: now + day })
        roomsDirty = true
        break
      case 'revoke':
      case 'accept':
      case 'decline': {
        check(r, 'Không tìm thấy phòng.', 403)
        if (x.op === 'revoke') check(owner, 'Chỉ chủ phòng mới được thu hồi lời mời.', 403)
        const inv = r.invites.find(i => i.token === x.token)
        check(inv, 'Lời mời không hợp lệ hoặc đã được xử lý.', 409)
        if (x.op !== 'revoke') check(inv.name === me, 'Bạn không phải người nhận lời mời này.', 403)
        if (inv.until <= now) {
          check(false, 'Lời mời đã hết hạn.', 409)
        }
        r.invites = r.invites.filter(i => i !== inv && i.until > now)
        roomsDirty = true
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
        roomsDirty = true
        break
      case 'trial':
        check(r && member, 'Chỉ thành viên phòng mới được tạo lượt thử.', 403)
        check(p && r.people.length > 1, 'Cần hồ sơ và ít nhất hai thành viên.', 409)
        check(!r.trial || r.trial.expires <= now, 'Đang có lượt thử khác.', 409)
        r.trial = { id: random(), by: me, hz: p.tone, expires: now + 120000, answers: Object.create(null) }
        roomsDirty = true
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
        roomsDirty = true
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
        u.alarm = { id: random(), due: x.due, hz: x.hz, sid, created: now }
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

    if (x.op !== 'state' || alarmAutoClosed) save('u:' + me, u)
    if (roomsDirty) save('rooms', rooms)

    const alarm = u.alarm
    const pr = u.profile
    return {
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

  const files = {
    '/': ['index.html', 'text/html'],
    '/app.js': ['app.js', 'text/javascript'],
    '/intro.js': ['intro.js', 'text/javascript'],
    '/style.css': ['style.css', 'text/css']
  }

  const server = createServer(async (req, res) => {
    for (const [key, value] of Object.entries(securityHeaders)) {
      res.setHeader(key, value)
    }
    try {
      const host = '127.0.0.1:' + server.address().port
      check(req.headers.host === host, 'Host không hợp lệ.', 403)
      let pathname
      try {
        pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname
      } catch {
        check(false, 'Đường dẫn không hợp lệ.', 400)
      }
      if (req.method === 'GET' && Object.hasOwn(files, pathname)) {
        const [file, type] = files[pathname]
        res.setHeader('Content-Type', type + '; charset=utf-8')
        return res.end(read(file))
      }
      if (req.method === 'GET' && /^\/assets\/(?:[a-z0-9-]+\.svg|fonts\/[a-z0-9-]+\.woff2)$/.test(pathname)) {
        const assetUrl = new URL('.' + pathname, import.meta.url)
        if (existsSync(assetUrl)) {
          res.setHeader('Cache-Control', 'public, max-age=86400')
          res.setHeader('Content-Type', pathname.endsWith('.svg') ? 'image/svg+xml; charset=utf-8' : 'font/woff2')
          return res.end(readFileSync(assetUrl))
        }
      }
      if (req.method === 'GET' && pathname === '/favicon.ico') {
        res.statusCode = 204
        return res.end()
      }
      check(req.method === 'POST' && pathname === '/api', 'Đường dẫn không hợp lệ.', 404)
      check(req.headers.origin === 'http://' + host, 'Origin không hợp lệ.', 403)
      const contentType = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
      check(contentType === 'application/json', 'Content-Type phải là application/json.', 400)

      const chunks = []
      let totalBytes = 0
      for await (const chunk of req) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
        totalBytes += buf.length
        check(totalBytes < maxBodyBytes, 'Quá lớn.', 413)
        chunks.push(buf)
      }
      const raw = Buffer.concat(chunks, totalBytes).toString('utf8')
      let x
      try {
        x = JSON.parse(raw)
      } catch {
        check(false, 'JSON không hợp lệ.', 400)
      }
      check(x && typeof x === 'object' && !Array.isArray(x), 'Dữ liệu phải là object JSON.', 400)

      const sid = digest(req.headers.cookie?.match(/(?:^|; )sona=([a-f0-9]{64})/)?.[1] || '')
      let result
      if (['register', 'login'].includes(x.op)) {
        const clientIp = req.socket?.remoteAddress || 'local'
        result = await login(x, res, clock(), clientIp)
      } else {
        db.exec('BEGIN IMMEDIATE')
        try {
          result = action(x, sid, clock(), res)
          db.exec('COMMIT')
        } catch (e) {
          db.exec('ROLLBACK')
          throw e
        }
      }
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(result))
    } catch (e) {
      res.statusCode = e.status || 500
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: e.status ? e.message : 'Không xử lý được yêu cầu.' }))
    }
  })

  server.on('close', () => db.close())
  return server
}

if (import.meta.main) {
  create().listen(4317, '127.0.0.1', () => console.log('Sona http://127.0.0.1:4317'))
}
