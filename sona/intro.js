/* Sona · motion intro
 * Vẽ bằng canvas 2D, không thư viện, không inline style/script (hợp CSP default-src 'self').
 * Mọi khung hình là hàm thuần của thời gian: draw(giây) luôn cho cùng một hình.
 *
 * Nạp đồng bộ trong <head> để phủ màu ngay từ lần vẽ đầu. Chạy một lần mỗi phiên (sessionStorage),
 * bỏ qua khi máy bật giảm chuyển động, tự nhường màn hình nếu báo thức đang reo.
 */
(() => {
  'use strict'

  // ---------- Nhịp (giây) ----------
  const T = {
    tear: [0.2, 0.46],
    collapse: { 2: 1.42, 1: 1.52, 3: 1.62, 0: 1.72 }, // cùng thứ tự với video mẫu: dòng 3, 2, 4, 1
    collapseDur: 0.24,
    marks: [2.0, 2.14],
    whip: [2.06, 2.52],
    huge: 2.52,
    title: 3.14,
    spread: [3.14, 3.5],
    shrink: [3.66, 4.06],
    phrase: [3.9, 4.36],
    xwipe: [4.78, 5.02],
    burst: [5.02, 5.42],
    lockup: [5.5, 5.92],
    tabs: [5.6, 5.95],
    open: [6.0, 6.3],
    sunrise: [5.98, 6.75],
    handoff: [7.35, 8.15],
    dissolve: [8.1, 8.4],
    end: 8.4
  }

  const ROWS = ['SINH VIÊN', 'Ở GHÉP', 'NGHE THỬ', 'ÂM BÁO']
  const BASE = ['S', 'O', 'N', 'A']
  const ROW_X = [0.2, 0.4, 0.145, 0.33], ROW_X_TALL = [0.09, 0.27, 0.06, 0.2]
  const PHRASE = 'RIÊNG MỘT NHỊP'

  const C = {
    ink: '#00012e', deep: '#00014d', navy: '#000181', cobalt: '#0046c7', azure: '#006ee9',
    cyan: '#83e7ff', lime: '#d0ffa4', magenta: '#e8a0ff', white: '#ffffff'
  }
  const SANS = '"Be Vietnam Pro"', DISPLAY = 'Outfit', MONO = '"JetBrains Mono"'
  const SKEW = 0.25

  // ---------- Toán ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
  const lerp = (a, b, p) => a + (b - a) * p
  const at = (t, [a, b]) => clamp((t - a) / (b - a))
  const outCubic = p => 1 - (1 - p) ** 3
  const outExpo = p => p >= 1 ? 1 : 1 - 2 ** (-10 * p)
  const inCubic = p => p ** 3
  const inQuart = p => p ** 4
  const inOut = p => p < .5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2
  const outBack = (p, k = 1.4) => 1 + (k + 1) * (p - 1) ** 3 + k * (p - 1) ** 2
  const mix = (a, b, p) => {
    const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))
    const x = h(a), y = h(b)
    return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p))).join(',')})`
  }

  // ---------- Cảnh lấy nguyên từ sona/assets/auth-scene.svg (khung 672.72 × 677.532) ----------
  const VB = { cx: 386.814, cy: 302.727, r: 105.714, horizon: 396.428 }
  const P = {
    hillBack: new Path2D('M0 343.571C100.905 273.896 187.399 321.948 278.697 355.584C374.801 390.422 461.294 302.727 559.801 278.701C612.658 265.487 646.294 276.299 672.722 290.714V432.467H0V343.571Z'),
    hillFront: new Path2D('M0 382.013C108.113 333.961 201.814 370 321.944 386.818C442.074 403.636 547.788 317.143 672.722 355.584V468.506H0V382.013Z'),
    landL: new Path2D('M0 408.441C103.308 422.857 175.386 511.753 293.113 593.441C360.385 639.09 408.437 658.311 468.502 677.532H0V408.441Z'),
    landR: new Path2D('M672.723 391.623C583.827 415.649 533.373 499.74 451.684 583.83C394.022 643.895 343.568 663.116 297.918 677.532H672.723V391.623Z'),
    glints: new Path2D('M300.321 427.662H473.308M326.75 454.091H446.879M288.308 480.519H458.892M341.165 506.948H434.866M312.334 533.376H418.048'),
    moon: new Path2D('M559.801 64.8701C547.788 65.5909 538.178 75.2012 538.178 87.0941C538.178 99.4674 548.269 109.558 560.642 109.558C564.607 109.558 568.21 108.597 571.334 106.795C568.21 107.636 565.087 107.636 561.964 106.675C552.473 103.792 547.188 93.7012 550.191 84.211C551.993 78.0843 556.678 73.5194 562.444 71.4772C561.844 69.0746 561.003 66.7922 559.801 64.8701Z'),
    spark: new Path2D('M494.931 158.571L498.535 147.76L502.139 158.571L512.951 162.175L502.139 165.779L498.535 176.591L494.931 165.779L484.12 162.175L494.931 158.571Z'),
    cloud: new Path2D('M28.8277 261.883H127.334C139.347 261.883 148.957 252.272 148.957 240.26C148.957 229.448 140.548 219.837 129.737 218.636C126.133 204.221 112.918 193.409 97.3016 193.409C81.6848 193.409 68.4705 204.221 64.8666 218.636C54.055 218.636 44.4446 228.247 44.4446 240.26C34.8342 241.461 28.8277 251.071 28.8277 261.883Z')
  }
  const STARS = [[506.94, 100.91, 3.36, C.white, .88], [595.84, 139.35, 2.64, C.cyan, .9], [461.3, 57.66, 2.88, C.lime, .86], [290.71, 76.88, 2.4, C.white, .72]]
  const RINGS = [[170.584, C.lime, .28, 1.8], [228.246, C.cyan, .24, 1.68], [290.714, C.magenta, .2, 1.44]]
  // 5 vạch sóng của logo (toạ độ trong ô 32 × 32): tâm x, cao, rộng, màu
  const BARS = [[8.8, 5.333, 2.489, C.cyan], [12.8, 12.444, 2.489, C.magenta], [16.8, 16.889, 2.489, C.lime], [20.8, 10.667, 2.489, C.cyan], [24.622, 4.444, 2.133, C.magenta]]
  // Soni đang ngủ: ghép lớp theo đúng .soni-sleepy trong style.css (left, top, w, h theo %, độ mờ, góc)
  const SONI = [
    ['00', 62.1, 16.13, 25.8, 35.48], ['01', 33.06, 77.42, 9.68, 11.29], ['01', 49.19, 77.42, 9.68, 11.29],
    ['02', 10.2, 55.2, 13.6, 9.6, 1, -24], ['03', 65.4, 54.6, 13.6, 9.6, 1, 22], ['04', 17.74, 25.81, 54.84, 54.84],
    ['05', 25.81, 35.48, 38.71, 33.87], ['06', 27.02, 52.9, 8.87, 5.49, .72], ['06', 54.44, 52.9, 8.87, 5.49, .72],
    ['07', 32.5, 49.5, 10.2, 3.9], ['07', 48.6, 49.5, 10.2, 3.9], ['08', 42.3, 56.8, 6.6, 3],
    ['09', 21.77, 17.35, 33.07, 16.52], ['10', 53.23, 15.32, 8.06, 8.07], ['11', 20.97, 30.18, 28.22, 3.69]
  ]

  let cv, g, W, H, dpr, soni, cover, tall, m = {}

  // ---------- Chữ ----------
  const font = (fam, wt, px) => `${wt} ${px}px ${fam}`
  const width = (s, fam, wt) => { g.font = font(fam, wt, 1000); return g.measureText(s).width / 1000 }

  function measure() {
    g.letterSpacing = '0px'
    m.row = ROWS.map(s => width(s, SANS, 700))
    m.first = ROWS.map(s => width(s[0], SANS, 700))
    m.base = BASE.map(s => width(s, SANS, 700))
    m.gap = width(' ', SANS, 700) * 1.5
    m.logo = BASE.map(s => width(s, DISPLAY, 800))
    m.phrase = [...PHRASE].map((_, i) => width(PHRASE.slice(0, i), SANS, 700))
    m.phraseW = width(PHRASE, SANS, 700)
    g.font = font(SANS, 700, 1000); m.capS = g.measureText('H').actualBoundingBoxAscent / 1000
    g.font = font(DISPLAY, 800, 1000); m.capD = g.measureText('H').actualBoundingBoxAscent / 1000
    m.x = tall ? ROW_X_TALL : ROW_X
    m.fs = Math.min(H * .168, W * (tall ? .84 : .6) / Math.max(...m.row))
    m.pitch = m.fs * 1.13
  }

  // Gradient theo màn hình, giống video mẫu: sáng ở giữa, tối dần về mép trên/dưới
  function signal(y = 0) {
    const gr = g.createLinearGradient(0, -y, 0, H - y)
    ;[[0, C.cyan], [.12, '#93ecec'], [.34, C.lime], [.66, C.lime], [.88, '#93ecec'], [1, C.cyan]].forEach(([o, c]) => gr.addColorStop(o, c))
    return gr
  }
  let lit = false // true: chữ ăn gradient theo màn hình thay vì màu phẳng

  // Vẽ chữ có gốc ở mép trái / đường nền, nghiêng quanh giữa thân chữ
  function glyph(s, x, base, px, fam, wt, skew, cap) {
    g.save()
    g.translate(x, base)
    g.transform(1, 0, -skew, 1, -skew * px * cap / 2, 0)
    g.font = font(fam, wt, px)
    if (lit) g.fillStyle = signal(base)
    g.fillText(s, 0, 0)
    g.restore()
  }

  // Chữ logo bị một nhát cắt chéo: nửa dưới trượt theo vết cắt
  function cutGlyph(s, x, base, px, slide, gap) {
    const cap = px * m.capD, cx = x + m.logo[BASE.indexOf(s)] * px / 2, cy = base - cap / 2
    const ux = .9, uy = -.436, R = px * 2 // hướng vết cắt, đi lên bên phải
    for (const side of [-1, 1]) {
      g.save()
      const nx = .436 * side, ny = .9 * side
      if (side > 0) g.translate(-ux * slide * px, -uy * slide * px)
      g.beginPath()
      const ox = cx + nx * gap * px / 2, oy = cy + ny * gap * px / 2
      g.moveTo(ox - ux * R, oy - uy * R); g.lineTo(ox + ux * R, oy + uy * R)
      g.lineTo(ox + ux * R + nx * R, oy + uy * R + ny * R); g.lineTo(ox - ux * R + nx * R, oy - uy * R + ny * R)
      g.closePath(); g.clip()
      glyph(s, x, base, px, DISPLAY, 800, SKEW, m.capD)
      g.restore()
    }
  }

  function pill(cx, cy, w, h, skew = 0) {
    if (h <= 0 || w <= 0) return
    g.save(); g.translate(cx, cy); g.transform(1, 0, -skew, 1, 0, 0)
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2); g.fill(); g.restore()
  }

  // S|O|N|A: tracking tính theo em, dots 0→1 cho 3 vạch âm giữa các chữ
  const logoWidth = track => m.logo.reduce((a, b) => a + b, 0) + track * 3
  function logotype(x, cy, px, track, dots, slide, t) {
    const base = cy + px * m.capD / 2
    let cur = x
    BASE.forEach((s, i) => {
      cutGlyph(s, cur, base, px, slide, .022)
      cur += (m.logo[i] + track) * px
      if (i < 3) {
        const p = clamp(dots * 1.6 - [.3, 0, .6][i])
        const beat = 1 + .28 * Math.sin(t * 15 + i * 2.1)
        pill(cur - track * px / 2, cy, px * .05, px * .2 * outBack(p, 2.2) * beat * (p > 0), SKEW)
      }
    })
  }

  // Khối tên + khẩu hiệu. reveal: chữ trắng chui ra từ mép phải của SONA, đuôi ra trước
  const LOCK_TRACK = .23
  function lockupSize(total) { // cỡ chữ logo để cả dòng rộng đúng `total`
    const ratio = m.capD / m.capS
    return total / (logoWidth(LOCK_TRACK) + .2 + m.phraseW * ratio)
  }
  // Màn ngang: tên và khẩu hiệu cùng một dòng. Màn dọc: xếp hai dòng cho chữ đủ lớn.
  function lockup(total, cy) {
    const x = W / 2 - total / 2
    if (!tall) {
      const px = lockupSize(total)
      return { x, cy, px, tx: x + (logoWidth(LOCK_TRACK) + .16) * px, ty: cy, tpx: px, bottom: cy }
    }
    const tpx = total / (m.phraseW * m.capD / m.capS), px = tpx * 1.5
    return { x, cy, px, tx: x, ty: cy + tpx * 1.5, tpx, bottom: cy + tpx * 1.5 }
  }
  function phrase(x, cy, px, reveal, col) {
    if (reveal <= 0) return
    const fs = px * m.capD / m.capS, base = cy + fs * m.capS / 2
    const p = outCubic(reveal), loose = (1 - p) * .32
    const total = m.phraseW + loose * PHRASE.length
    g.save()
    g.beginPath()
    g.moveTo(x + SKEW * px, cy - px * 1.0); g.lineTo(W * 2, cy - px * 1.0); g.lineTo(W * 2, cy + px * .8); g.lineTo(x - SKEW * px * .8, cy + px * .8)
    g.closePath(); g.clip()
    g.fillStyle = col
    ;[...PHRASE].forEach((s, i) => {
      if (s === ' ') return
      const gx = x + (m.phrase[i] + loose * i - (1 - p) * total * .82) * fs
      glyph(s, gx, base, fs, SANS, 700, SKEW, m.capS)
    })
    g.restore()
  }

  // ---------- Bố cục cảnh ----------
  // Mép trên của mỏm đồi phải (đoạn cong đầu của landR) để Soni luôn ngồi đúng trên đồi
  function hillAt(x) {
    const b = (t, p) => (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * p[2] + t ** 3 * p[3]
    let lo = 0, hi = 1
    for (let i = 0; i < 16; i++) { const t = (lo + hi) / 2; if (b(t, [672.7, 583.8, 533.4, 451.7]) > x) lo = t; else hi = t }
    return b(lo, [391.6, 415.6, 499.7, 583.8])
  }
  function poseFull() {
    const s = Math.min(H / 565, W / 300), kx = (W / 2) / ((672.72 - VB.cx) * s), y0 = H - 565 * s
    const sz = Math.min(H * .235, W * .25), mid = W * (tall ? .865 : .878)
    const feet = y0 + hillAt(VB.cx + (mid - W / 2) / (s * kx)) * s + sz * .1
    return { s, kx, cx: W / 2, y0, x: 0, y: 0, w: W, h: H, r: 0, sx: mid - sz / 2, sy: feet - sz * .88, sz, sa: 1 }
  }
  function poseCard() {
    if (!cover) return poseFull()
    const { c, l, k } = cover
    const s = Math.max(l.width / 672.72, l.height / 677.532)
    return { s, kx: 1, cx: l.x + l.width / 2 + (VB.cx - 336.36) * s, y0: l.y + l.height - 677.532 * s, x: c.x, y: c.y, w: c.width, h: c.height, r: cover.r, ...(k ? { sx: k.x, sy: k.y, sz: k.width, sa: 1 } : { sx: c.x + c.width * .7, sy: c.y + c.height * .5, sz: c.height * .4, sa: 0 }) }
  }
  const poseMix = (a, b, p) => Object.fromEntries(Object.keys(a).map(k => [k, lerp(a[k], b[k], p)]))

  const stretch = (q, dy = 0) => { g.translate(q.cx, q.y0 + dy); g.scale(q.s * q.kx, q.s); g.translate(-VB.cx, 0) }
  const spot = (q, x, y, fn) => { g.save(); g.translate(q.cx + (x - VB.cx) * q.s * q.kx, q.y0 + y * q.s); g.scale(q.s, q.s); g.translate(-x, -y); fn(); g.restore() }

  function land(q, dy, rim) {
    g.save(); stretch(q, dy)
    g.fillStyle = '#000158'; g.fill(P.landL)
    g.fillStyle = '#000148'; g.fill(P.landR)
    if (rim) {
      g.globalAlpha = rim; g.strokeStyle = C.cyan; g.lineWidth = 1.1
      g.stroke(P.landL); g.stroke(P.landR)
    }
    g.restore()
  }

  function sleeper(q, dy, t) {
    if (q.sa <= 0) return
    g.save(); g.globalAlpha *= q.sa
    const breathe = 1 + .018 * Math.sin(t * 3.2)
    g.save()
    g.translate(q.sx + q.sz / 2, q.sy + q.sz * .88 + dy)
    g.scale(2 - breathe, breathe)
    g.drawImage(soni, -q.sz / 2, -q.sz * .88, q.sz, q.sz)
    g.restore()
    for (let i = 0; i < 3; i++) { // z z z
      const p = ((t * .55 + i / 3) % 1)
      g.save(); g.globalAlpha *= Math.sin(p * Math.PI) * .95
      g.fillStyle = C.lime; g.font = font(DISPLAY, 700, q.sz * (.09 + p * .07))
      g.fillText('z', q.sx + q.sz * (.12 - p * .16 + .03 * Math.sin(p * 8)), q.sy + q.sz * (.24 - p * .3) + dy)
      g.restore()
    }
    g.restore()
  }

  function scene(q, t, sun) {
    g.save()
    g.beginPath(); g.roundRect(q.x, q.y, q.w, q.h, q.r); g.clip()
    const sky = g.createLinearGradient(0, q.y0, 0, q.y0 + 677.532 * q.s)
    sky.addColorStop(0, C.navy); sky.addColorStop(.38, C.cobalt); sky.addColorStop(.68, '#6a7bf5'); sky.addColorStop(1, C.deep)
    g.fillStyle = sky; g.fillRect(q.x, q.y, q.w, q.h)

    const sunP = outCubic(sun), ox = q.cx, oy = q.y0 + (VB.cy + (1 - sunP) * 215) * q.s
    // vòng âm: 3 vòng tĩnh của web, cộng các nhịp lan ra (vai trò của tia chớp trong video mẫu)
    RINGS.forEach(([r, col, a, lw], i) => {
      const p = outExpo(clamp(sun * 1.5 - i * .16))
      if (!p) return
      g.globalAlpha = a * p; g.strokeStyle = col; g.lineWidth = lw * q.s
      g.beginPath(); g.arc(ox, q.y0 + VB.cy * q.s, r * q.s * lerp(.55, 1, p), 0, 7); g.stroke()
    })
    if (sun > .35) for (let i = 0; i < 3; i++) {
      const age = t - (T.sunrise[0] + .34) - i * .42
      const p = age / 1.25
      if (p <= 0 || p >= 1) continue
      g.globalAlpha = (1 - p) ** 1.4 * .75; g.strokeStyle = [C.lime, C.cyan, C.magenta][i]; g.lineWidth = lerp(5, 1, p) * q.s
      g.beginPath(); g.arc(ox, oy, lerp(VB.r, 430, outCubic(p)) * q.s, 0, 7); g.stroke()
    }
    g.globalAlpha = 1
    STARS.forEach(([x, y, r, col, a], i) => spot(q, x, y, () => {
      g.globalAlpha = a * (.75 + .25 * Math.sin(t * 5 + i * 2)); g.fillStyle = col
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
    }))
    spot(q, 560, 87, () => { g.fillStyle = C.lime; g.fill(P.moon) })
    spot(q, 498.5, 162.2, () => { g.globalAlpha = .85; g.fillStyle = C.lime; g.fill(P.spark) })
    spot(q, 88, 235, () => { g.globalAlpha = .22; g.fillStyle = C.cyan; g.fill(P.cloud) })

    if (sun > 0) {
      const R = VB.r * q.s, orb = g.createRadialGradient(ox, oy, 0, ox, oy, R)
      orb.addColorStop(0, C.lime); orb.addColorStop(.58, C.cyan); orb.addColorStop(1, C.magenta)
      g.fillStyle = orb; g.beginPath(); g.arc(ox, oy, R, 0, 7); g.fill()
    }
    g.save(); stretch(q)
    g.fillStyle = 'rgba(48,40,158,.76)'; g.fill(P.hillBack)
    g.fillStyle = 'rgba(11,27,136,.85)'; g.fill(P.hillFront)
    const wat = g.createLinearGradient(0, 384.4, 0, 677.5)
    wat.addColorStop(0, 'rgba(131,231,255,.5)'); wat.addColorStop(.48, 'rgba(0,110,233,.72)'); wat.addColorStop(1, C.deep)
    g.fillStyle = wat; g.fillRect(0, VB.horizon, 672.72, 282)
    g.restore()
    if (sun > 0) spot(q, VB.cx, 480, () => {
      g.globalAlpha = .34 * sunP * at(t, [T.handoff[0] - .05, T.handoff[0] + .35]); // nhường chỗ cho dòng chữ
      g.strokeStyle = C.lime; g.lineWidth = 3.6; g.lineCap = 'round'; g.stroke(P.glints)
    })
    land(q, 0, 0)
    sleeper(q, 0, t)
    g.fillStyle = `rgba(0,1,60,${.34 * (1 - sunP)})`; g.fillRect(q.x, q.y, q.w, q.h) // trước khi mặt trời lên
    g.restore()
  }

  // ---------- Các đoạn ----------
  function wall() { g.fillStyle = signal(); g.fillRect(0, 0, W, H) }

  function words(t) {
    g.fillStyle = C.ink; g.fillRect(0, 0, W, H)
    const { fs, pitch } = m
    const w = at(t, T.whip), zoom = inQuart(w)
    const top = H / 2 - pitch * 1.5
    const drift = (t - .4) * W * .008
    const spreadOut = inCubic(at(t, [1.5, 2.5])) * W * .55 + at(t, [1.42, 2.4]) * W * .03

    // tường chữ chìm
    g.fillStyle = C.cyan
    const more = Math.ceil((H / 2) / pitch) - 1
    for (let r = -more; r < 4 + more; r++) {
      const k = ((r % 4) + 4) % 4, main = r >= 0 && r < 4
      const base = top + r * pitch + fs * m.capS / 2
      const x0 = m.x[k] * W + (main ? 0 : (r < 0 ? -.13 : .11) * W) - drift
      g.globalAlpha = (main ? .13 : .085) * (1 - zoom)
      let x = x0
      for (let j = k - 1; x > -W * .1; j--) {
        const n = ((j % 4) + 4) % 4
        x -= (m.row[n] + m.gap) * fs
        glyph(ROWS[n], x - spreadOut, base, fs, SANS, 700, 0, m.capS)
      }
      x = x0
      for (let j = k, first = true; x < W; j++, first = false) {
        const n = ((j % 4) + 4) % 4
        if (!(main && first)) glyph(ROWS[n], x + spreadOut, base, fs, SANS, 700, 0, m.capS)
        x += (m.row[n] + m.gap) * fs
      }
    }
    g.globalAlpha = 1

    // 4 dòng chính: đuôi chữ bị nuốt vào sau chữ cái đầu
    lit = true
    ROWS.forEach((s, i) => {
      const p = inOut(at(t, [T.collapse[i], T.collapse[i] + T.collapseDur]))
      const settle = outCubic(at(t, [T.collapse[i] + T.collapseDur * .6, 2.5]))
      const skew = SKEW * p
      const fw = m.base[i] * fs
      const xHold = m.x[i] * W - drift * (i % 2 ? 1 : -1) * .6
      const xStack = W / 2 + (i - 1.5) * fs * .36 - fw / 2
      const yStack = top + i * pitch
      const xs = lerp(xHold, xStack, p) + (i - 1.5) * fs * .12 * settle
      // quất: chồng chéo → thẳng hàng, phóng lớn
      const far = Math.min(3.1, W * .85 / (fs * 2.9))
      const sc = lerp(1, far, zoom)
      const cx = lerp(xs + fw / 2, W / 2 + (i - 1.5) * fs * far * .726, zoom)
      const cy = lerp(yStack, H / 2 + (i - 1.5) * fs * .34, zoom)
      const px = fs * sc, x = cx - fw * sc / 2, base = cy + px * m.capS / 2

      const mk = at(t, T.marks) // gạt dấu: Ở → O, Â → A
      if (s[0] === BASE[i] || mk >= 1) glyph(BASE[i], x, base, px, SANS, 700, skew, m.capS)
      else {
        const edge = lerp(x - px * .3, x + px * 1.1, mk)
        for (const [a, b, ch] of [[-W, edge, BASE[i]], [edge, W * 2, s[0]]]) {
          g.save(); g.beginPath(); g.rect(a, -H, b - a, H * 3); g.clip()
          glyph(ch, x, base, px, SANS, 700, skew, m.capS); g.restore()
        }
      }
      if (p < 1) {
        const tail = s.slice(1), tw = (m.row[i] - m.first[i]) * fs, xe = x + m.first[i] * fs
        g.save(); g.beginPath()
        const lean = skew * fs * .9
        g.moveTo(xe + lean, base - fs * 1.25); g.lineTo(W * 2, base - fs * 1.25); g.lineTo(W * 2, base + fs * .4); g.lineTo(xe - lean * .4, base + fs * .4)
        g.closePath(); g.clip()
        glyph(tail, xe - tw * p * 1.02, base, fs, SANS, 700, skew, m.capS)
        g.restore()
      }
    })
    lit = false
  }

  // Nền đêm có quầng xanh từ dưới lên + hai mỏm đồi ở góc (thay cho cặp vuốt trong video mẫu)
  function night(t, glow, rise) {
    g.fillStyle = C.ink; g.fillRect(0, 0, W, H)
    const gr = g.createLinearGradient(0, H * .12, 0, H)
    gr.addColorStop(0, 'rgba(0,30,140,0)'); gr.addColorStop(.55, 'rgba(0,58,190,.55)'); gr.addColorStop(1, 'rgba(0,118,240,.95)')
    g.globalAlpha = glow; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1
    STARS.forEach(([x, y, r, col, a], i) => spot(poseFull(), x, y, () => {
      g.globalAlpha = glow * a * (.6 + .4 * Math.sin(t * 5 + i * 2)); g.fillStyle = col
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
    }))
    return lerp(H * .5, H * .015, rise)
  }

  function huge(t) {
    const p = clamp((t - T.huge) / (T.title - T.huge)), e = outCubic(p)
    const dy = night(t, .28, outExpo(p) * .82)
    const px = Math.min(H * 1.42, W * 1.5), tr = .03
    const x = W / 2 - (m.logo[0] + m.logo[1] + tr * 1.5) * px - W * lerp(.0, .05, p) + W * .06 * (1 - outExpo(p))
    lit = true
    logotype(x, H * .47, px, tr, 0, lerp(.42, .035, outExpo(p)) + .02 * (1 - e), t)
    lit = false
    const q = poseFull()
    land(q, dy, .35); sleeper(q, dy, t)
  }

  function title(t) {
    const sp = outExpo(at(t, T.spread)), sh = inOut(at(t, T.shrink))
    const dy = night(t, lerp(1, .72, sh), .82 + .18 * at(t, [T.title, T.xwipe[1]]))
    const track = lerp(.0, LOCK_TRACK, sp)
    const big = W * .86 / logoWidth(LOCK_TRACK), k = lockup(W * (tall ? .86 : .82), H * (tall ? .17 : .2))
    const px = lerp(big * lerp(.9, 1, sp), k.px, sh)
    const x = lerp(W / 2 - logoWidth(track) * px / 2, k.x, sh)
    const cy = lerp(H * .42, k.cy, sh)
    g.fillStyle = C.lime
    logotype(x, cy, px, track, at(t, [T.title + .06, T.title + .42]), lerp(.16, .035, sp), t)
    if (tall) phrase(k.tx, k.ty, k.tpx, at(t, T.phrase), C.white)
    else phrase(x + (logoWidth(LOCK_TRACK) + .16) * px, cy, px, at(t, T.phrase), C.white)
    const q = poseFull()
    land(q, dy, .35); sleeper(q, dy, t)
  }

  function crossWipe(t) {
    const tip = lerp(0, .72, inOut(at(t, [T.xwipe[0] - .06, T.xwipe[1]]) * .92 + .04)) * W, k = W * .18
    g.fillStyle = C.lime
    for (const f of [x => x, x => W - x]) {
      g.beginPath(); g.moveTo(f(-W), 0); g.lineTo(f(tip - k), 0); g.lineTo(f(tip), H / 2); g.lineTo(f(tip - k), H); g.lineTo(f(-W), H); g.closePath(); g.fill()
    }
  }

  function mark(t) { // 5 vạch logo khổng lồ co lại thành logo Sona, rồi tách ra nhường mặt trời
    const b = at(t, T.burst), e = outExpo(b), o = at(t, T.open)
    if (o >= 1) return
    const L = Math.min(H * .44, W * .62), cx = W / 2, cy = H * .42
    const k = Math.exp(lerp(Math.log(W * 1.6 / (2.489 / 32 * L)), 0, e))
    const disc = outBack(at(t, [T.burst[0] + .12, T.burst[1] + .08]), 1.6) * (1 - inCubic(o))
    if (disc > 0) {
      g.save(); g.globalAlpha = .96; g.fillStyle = C.navy; g.beginPath(); g.arc(cx, cy, L / 2 * disc, 0, 7); g.fill()
      g.globalAlpha = .5; g.strokeStyle = C.cyan; g.lineWidth = L * .006; g.stroke(); g.restore()
    }
    const skew = SKEW * (1 - e), tint = at(t, [T.burst[0] + .2, T.burst[1] + .05])
    BARS.forEach(([x, h, w, col], i) => {
      const beat = 1 + .26 * Math.sin((t - T.burst[1]) * 17 - i * 1.15) * at(t, [T.burst[1] - .1, T.burst[1] + .05])
      const out = inCubic(o)
      g.fillStyle = mix(C.lime, col, tint)
      pill(cx + ((x - 16.8) * k + .8 * e) / 32 * L + (i - 2) * out * L * .9, cy, w / 32 * L * k * (1 - out * .5), h / 32 * L * k * beat * (1 - out), skew)
    })
  }

  function furniture(t) { // tên ở dưới + hai tab góc
    const out = inCubic(at(t, [T.handoff[0] - .16, T.handoff[0] + .12]))
    const k = lockup(W * (tall ? .8 : .56), H * (tall ? .81 : .845)), { x, cy, px } = k
    const r = at(t, T.lockup)
    if (r > 0 && out < 1) {
      g.save(); g.globalAlpha = 1 - out; g.translate(0, out * H * .06)
      const sh = g.createLinearGradient(0, H * .68, 0, H) // nền tối nhẹ cho chữ dễ đọc trên mặt nước
      sh.addColorStop(0, 'rgba(0,1,77,0)'); sh.addColorStop(.35, 'rgba(0,1,77,.62)'); sh.addColorStop(1, 'rgba(0,1,77,.8)')
      g.save(); g.globalAlpha *= at(t, [T.lockup[0], T.lockup[0] + .3]); g.fillStyle = sh; g.fillRect(0, H * .5, W, H); g.restore()
      const a = outExpo(at(t, [T.lockup[0], T.lockup[0] + .22]))
      g.save(); g.beginPath(); g.rect(x - px, cy - px, (logoWidth(LOCK_TRACK) * a + 1.12) * px, px * 2); g.clip()
      g.fillStyle = C.lime; logotype(x, cy, px, LOCK_TRACK, 1, .035, t); g.restore()
      phrase(k.tx, k.ty, k.tpx, r, C.white)
      g.globalAlpha *= at(t, [T.lockup[0] + .2, T.lockup[1]])
      g.fillStyle = 'rgba(244,249,255,.96)'; g.textAlign = 'center'; g.font = font(SANS, 600, H * .0245)
      if (!tall) g.fillText('Chọn âm báo bạn dễ nhận ra và bạn cùng phòng ít nghe thấy.', W / 2, cy + H * .092)
      g.restore()
    }
    const p = outExpo(at(t, T.tabs)) - out
    if (p > 0) {
      const u = Math.min(H, W * 1.35), h = u * .068, fs = u * .02, pad = u * .035
      g.font = font(MONO, 600, fs); g.letterSpacing = `${fs * .06}px`
      const L = 'GDG6.3ASTRA', R = 'BÁO THỨC CÁ NHÂN'
      const wl = g.measureText(L).width + pad * 2 + h * 1.5, wr = g.measureText(R).width + pad * 2 + h * .8
      g.fillStyle = C.ink
      const l = -wl * (1 - p), q = W + wr * (1 - p)
      g.beginPath(); g.moveTo(l - 9, 0); g.lineTo(l + wl, 0); g.lineTo(l + wl - h * .8, h); g.lineTo(l - 9, h); g.fill()
      g.beginPath(); g.moveTo(q + 9, 0); g.lineTo(q - wr, 0); g.lineTo(q - wr + h * .8, h); g.lineTo(q + 9, h); g.fill()
      const s = h * .62
      BARS.forEach(([x, bh, w, col]) => { g.fillStyle = col; pill(l + pad + (x - 7) / 32 * s * 1.5, h / 2, w / 32 * s * 1.5, bh / 32 * s * 1.5) })
      g.fillStyle = C.white; g.textBaseline = 'middle'
      g.fillText(L, l + pad + h * .82, h / 2 + fs * .06)
      g.textAlign = 'right'; g.fillText(R, q - pad, h / 2 + fs * .06)
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.letterSpacing = '0px'
    }
  }

  function page(t) { // phần tử thật của trang đăng nhập trồi lên khi cảnh thu vào khung cover
    const els = document.querySelectorAll('#authForm > *')
    els.forEach((el, i) => {
      const p = outCubic(at(t, [T.handoff[0] + .34 + i * .055, T.handoff[0] + .8 + i * .055]))
      el.style.opacity = p >= 1 ? '' : p
      el.style.transform = p >= 1 ? '' : `translateY(${(1 - p) * 26}px)`
    })
  }

  const NO_COVER = [T.handoff[0] + .1, T.handoff[0] + .55] // đã đăng nhập: không có khung cover để thu vào, chỉ tan ra
  function draw(t) {
    if (t > T.handoff[0] - .1) findCover() // trang có thể đã cuộn hoặc đổi trạng thái
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, W, H)
    g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
    if (t < T.huge) {
      const p = inCubic(at(t, T.tear))
      if (p <= 0) wall()
      else {
        words(t)
        if (p < 1) { // tường màu bị xé từ phải sang, mũi nhọn hai độ dốc
          const tip = lerp(W * 1.02, -W * .62, p), a = W * .2, b = W * .37, h1 = H * .1
          g.fillStyle = signal(); g.beginPath()
          g.moveTo(-9, -9); g.lineTo(tip + b, -9); g.lineTo(tip + a, H / 2 - h1); g.lineTo(tip, H / 2)
          g.lineTo(tip + a, H / 2 + h1); g.lineTo(tip + b, H + 9); g.lineTo(-9, H + 9); g.closePath(); g.fill()
        }
      }
    } else if (t < T.title) huge(t)
    else if (t < T.burst[0]) { title(t); if (t > T.xwipe[0] - .06) crossWipe(t) }
    else {
      const h = inOut(at(t, T.handoff))
      scene(h > 0 ? poseMix(poseFull(), poseCard(), h) : poseFull(), t, at(t, T.sunrise))
      mark(t); furniture(t)
    }
    page(t)
    cv.style.opacity = 1 - at(t, cover ? T.dissolve : NO_COVER)
  }

  // ---------- Vòng đời ----------
  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })

  async function init() {
    cv = document.createElement('canvas')
    cv.className = 'intro-canvas'
    cv.setAttribute('aria-hidden', 'true')
    g = cv.getContext('2d')
    const txt = ROWS.join('') + PHRASE + 'SONA Chọn âm báo bạn dễ nhận ra và bạn cùng phòng ít nghe thấy. BÁO THỨC CÁ NHÂN GDG6.3'
    await Promise.all([[SANS, 700], [SANS, 600], [DISPLAY, 800], [DISPLAY, 700], [MONO, 600]].map(([f, w]) => document.fonts.load(font(f, w, 40), txt)))
    const parts = await Promise.all(SONI.map(([n]) => image(`/assets/sleepy-${n}.svg`)))
    const S = 720
    soni = document.createElement('canvas'); soni.width = soni.height = S
    const s = soni.getContext('2d')
    SONI.forEach(([, x, y, w, h, a = 1, r = 0], i) => {
      s.save(); s.globalAlpha = a; s.translate((x + w / 2) / 100 * S, (y + h / 2) / 100 * S); s.rotate(r * Math.PI / 180)
      s.drawImage(parts[i], -w / 200 * S, -h / 200 * S, w / 100 * S, h / 100 * S); s.restore()
    })
    resize()
    addEventListener('resize', resize)
    draw(0)
    document.body.append(cv)
  }

  function findCover() {
    const box = s => { const b = document.querySelector(s)?.getBoundingClientRect(); return b?.width ? b : null }
    const c = box('.cover'), l = box('.landscape')
    cover = c && l ? { c, l, k: box('.cover .soni-sleepy'), r: parseFloat(getComputedStyle(document.querySelector('.cover')).borderRadius) || 0 } : null
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; tall = W < H * .85
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    findCover(); measure()
  }

  const root = document.documentElement, KEY = 'sona-intro'
  const wait = ms => new Promise((_, no) => setTimeout(no, ms, new Error('intro: tải quá lâu')))

  async function run() {
    const app = document.querySelector('#app')
    const skip = document.createElement('button')
    let done = false, leaving = 0, t0 = 0
    const finish = () => {
      if (done) return
      done = true
      removeEventListener('resize', resize); removeEventListener('keydown', onKey)
      cv?.remove(); skip.remove(); app.inert = false; delete root.dataset.intro
      document.querySelectorAll('#authForm > *').forEach(el => { el.style.opacity = el.style.transform = '' })
    }
    const leave = () => { if (cv?.isConnected) leaving ||= performance.now(); else finish() }
    const onKey = e => { if (e.key === 'Escape') leave() }
    const ringing = () => document.body.dataset.page === 'ringing'

    app.inert = true
    skip.type = 'button'; skip.className = 'intro-skip'; skip.textContent = 'Bỏ qua'
    skip.addEventListener('click', leave)
    addEventListener('keydown', onKey)
    document.body.append(skip)
    try { await Promise.race([init(), wait(4000)]) } catch { return finish() }
    if (done) { cv.remove(); return }
    root.dataset.intro = 'run'

    const tick = now => {
      if (done) return
      t0 ||= now
      const t = (now - t0) / 1000
      if (ringing() || t >= (cover ? T.end : NO_COVER[1])) return finish()
      if (leaving) {
        const p = clamp((now - leaving) / 220)
        if (p >= 1) return finish()
        page(T.end); skip.style.opacity = cv.style.opacity = 1 - p
      } else {
        draw(t)
        if (t > T.handoff[0]) skip.remove()
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }

  let play = false
  try {
    play = !sessionStorage.getItem(KEY) && !matchMedia('(prefers-reduced-motion: reduce)').matches
    sessionStorage.setItem(KEY, '1')
  } catch { play = false } // không nhớ được phiên thì thôi, tránh chạy lại ở mỗi lần mở
  if (play) {
    root.dataset.intro = 'load'
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run)
    else run()
  }
})()
