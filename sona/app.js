'use strict';

const $ = selector => document.querySelector(selector);
const tones = [800, 1200, 1800, 2400];
const toneNames = {800:'Trầm', 1200:'Trung trầm', 1800:'Trung thanh', 2400:'Thanh'};
const alarmStyles = [
  { id: 'standard', label: 'Bíp chuẩn', desc: 'Sóng sin đều đúng tần số f₀' },
  { id: 'chime', label: 'Giọt nước', desc: '3 nhịp rơi êm quanh f₀ (±3%)' },
  { id: 'swell', label: 'Sóng êm', desc: 'Âm thở tăng giảm mượt tại f₀' },
  { id: 'double', label: 'Nhịp kép', desc: '2 nhịp ngắn rõ ràng tại f₀' }
];
const styleInfo = id => alarmStyles.find(s => s.id === id) || alarmStyles[0];
const styleLabel = id => styleInfo(id).label;
function loadAlarmStyle() {
  try {
    const saved = localStorage.getItem('sona-alarm-style');
    if (alarmStyles.some(s => s.id === saved)) return saved;
  } catch {}
  return 'standard';
}
let alarmStyle = loadAlarmStyle();
const view = $('#view'), dialog = $('#dialog'), notice = $('#notice');
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('sona-ui') : null;
let state, page = 'alarm', roomId, once, checkedHz, enableSound = false;
let offset = 0, time = '06:30', registering = false, busy = false, version = 0;
let measuring, answerTimer, audio, activeNodes = [], ringing, audibleId, starting, stopTimer;
let lastRead = 0, reading = false, needsRefresh = false, noticeTimer, dialogTrigger;
const now = () => Date.now() + offset;
const selected = () => state?.rooms.find(r => r.id === roomId);
const active = a => ['armed', 'due', 'ringing'].includes(a?.phase);
const clock = ms => new Date(ms).toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit'});

// API data is appended as text nodes, never parsed as markup.
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, value] of Object.entries(attrs)) {
    if (value != null && value !== false) node.setAttribute(k, value);
  }
  node.append(...children.flat().filter(x => x != null && x !== false));
  return node;
}
const box = (cls, ...children) => el('div', {class:cls}, ...children);
const text = (s, cls='muted') => el('p', {class:cls}, s);
const button = (action, label, cls='', attrs={}) =>
  el('button', {type:'button', 'data-action':action, class:cls, ...attrs}, label);
const row = (...children) => box('row', ...children);
const spread = (...children) => box('row between', ...children);
const card = (...children) => box('panel stack', ...children);
const title = s => el('h2', {}, s);
const assetImg = (file, size) => el('img', {src:'/assets/' + file, width:size, height:size, alt:'', 'aria-hidden':'true'});
function soniSleepy(extra = '') {
  const parts = [
    ['sl-0','sleepy-00.svg'],['sl-1a','sleepy-01.svg'],['sl-1b','sleepy-01.svg'],
    ['sl-2','sleepy-02.svg'],['sl-3','sleepy-03.svg'],['sl-4','sleepy-04.svg'],
    ['sl-5','sleepy-05.svg'],['sl-6a','sleepy-06.svg'],['sl-6b','sleepy-06.svg'],
    ['sl-7a','sleepy-07.svg'],['sl-7b','sleepy-07.svg'],['sl-8','sleepy-08.svg'],
    ['sl-9','sleepy-09.svg'],['sl-10','sleepy-10.svg'],['sl-11','sleepy-11.svg']
  ];
  return el('div', {class:('soni-sleepy ' + extra).trim(), 'aria-hidden':'true'},
    ...parts.map(([cls, file]) => el('img', {class:cls, src:'/assets/' + file, alt:''})),
    el('span', {class:'soni-z'}, 'z'));
}
function safetyStrip() {
  return box('modal-safety-strip', assetImg('soni-listening.svg', 56),
    box('', el('strong', {}, 'Nhắc nhở an toàn · Gain 0,025'),
      el('p', {}, '22 lượt ngắn gồm 2 lượt im lặng kiểm chứng. Không thu microphone.')));
}
const head = (kicker, label, right = null) => box('page-head',
  box('page-head-left', text(kicker,'eyebrow'), el('h1',{},label)),
  right && box('page-head-right', right));

function notify(message = '', type = 'success') {
  clearTimeout(noticeTimer);
  notice.hidden = !message;
  notice.textContent = message;
  notice.dataset.type = type;
  if (message) noticeTimer = setTimeout(() => notify(),type === 'error' ? 8000 : 4000);
}
function modal(label, ...children) {
  if (!dialog.open) dialogTrigger = document.activeElement;
  dialog.replaceChildren(box('stack', box('dialog-head row between',
    el('h2', {id:'modalTitle'}, label), button('dismiss','Đóng','ghost')), ...children));
  dialog.setAttribute('aria-labelledby','modalTitle');
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('input')?.focus();
}
function confirmAction(op, label, message, attrs = {}) {
  modal(label, text(message), row(button('dismiss','Quay lại'), button(op,'Xác nhận','danger',attrs)));
}

async function api(op, payload = {}) {
  let response;
  try {
    response = await fetch('/api', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({op, ...payload}), signal:AbortSignal.timeout(8000)
    });
  } catch {
    throw new Error('Không kết nối được máy chủ. Kiểm tra lại trạng thái trước khi thử tiếp.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'Yêu cầu thất bại.'), {status:response.status});
  return data;
}

function resetSession() {
  stopAudio();
  stopMeasure();
  clearTimeout(stopTimer);
  dialog.close();
  state = once = roomId = checkedHz = audibleId = ringing = undefined;
  page = 'alarm';
  time = '06:30';
  enableSound = false;
  $('#authForm').reset();
  toggleAuth(false);
  render();
}

function applyState(data, force = false) {
  if (state && data.me !== state.me) resetSession();
  const changed = !state || ['profile','alarm','rooms','invites'].some(k =>
    JSON.stringify(data[k]) !== JSON.stringify(state[k]));
  offset = data.now - Date.now();
  lastRead = Date.now();
  if (!force && !changed) return;
  const prev = state;
  state = data;
  if (!selected()) roomId = state.rooms[0]?.id;
  if (once && (once.room !== roomId || once.rev !== selected()?.rev ||
      once.hz !== suggestion(selected()) || prev?.profile?.tone !== data.profile?.tone)) once = null;
  if (checkedHz !== currentTone()) resetSpeaker();
  if (ringing && (data.alarm?.id !== ringing || data.alarm.phase !== 'ringing' || !data.alarm.local)) {
    stopAudio();
    clearTimeout(stopTimer);
    ringing = null;
  }
  if (active(data.alarm) && measuring) stopMeasure();
  if (measuring) return;
  // Keep draft inputs and keyboard focus during background updates.
  const input = !force && view.contains(document.activeElement) && document.activeElement;
  const draft = !force && prev?.profile?.at === data.profile?.at && $('#toneForm select')?.value;
  render();
  if (draft && $('#toneForm select')) $('#toneForm select').value = draft;
  if (input?.id) document.getElementById(input.id)?.focus({preventScroll:true});
  else if (input?.name === 'hz') $('#toneForm select')?.focus({preventScroll:true});
}

async function refresh(initial = false) {
  if (busy || reading) { needsRefresh = true; return; }
  const stamp = version;
  reading = true;
  needsRefresh = false;
  try {
    const data = await api('state');
    if (version === stamp) applyState(data);
  } catch (err) {
    if (version !== stamp) return;
    if (err.status === 401) {
      if (state) resetSession();
      else document.body.dataset.page = 'auth';
    }
    if (!(initial && err.status === 401)) notify(err.message, 'error');
  } finally {
    reading = false;
    lastRead = Date.now();
  }
}

async function mutate(op, payload, done, message) {
  if (busy) return;
  busy = true;
  version++;
  notify();
  try {
    let result = await api(op,payload);
    if (op === 'register' || op === 'login') result = await api('state');
    dialog.close();
    if (op === 'logout') resetSession();
    else {
      done?.(result);
      applyState(result,true);
    }
    channel?.postMessage('refresh');
    if (message) notify(message);
    return result;
  } catch (err) {
    if (err.status === 401 && state) resetSession();
    if (err.status === 409 || !err.status) needsRefresh = true;
    if (op === 'measure') { page = 'profile'; render(); }
    dialog.close();
    const prefix = ['ack','cancel','blocked'].includes(op) ? 'Chưa lưu phản hồi. ' : '';
    notify(prefix + err.message, 'error');
  } finally {
    busy = false;
  }
}

function stopAudio() {
  const t = audio?.currentTime;
  for (const node of activeNodes) {
    try {
      if (typeof t === 'number') {
        node.gain.gain.cancelScheduledValues(t);
        node.gain.gain.setValueAtTime(0, t);
      }
    } catch {}
    try { node.osc.stop(); } catch {}
    try { node.osc.disconnect(); } catch {}
    try { node.gain.disconnect(); } catch {}
  }
  activeNodes = [];
}
async function prepareAudio() {
  try {
    audio ??= new AudioContext();
    await audio.resume();
    if (audio.state !== 'running') throw new Error();
  } catch {
    resetSpeaker();
    throw new Error('Không bật được loa. Kiểm tra quyền âm thanh rồi thử lại.');
  }
}
function scheduleNote(hz, offsetSec, durSec, peak = 0.025, attack = 0.02, release = 0.03) {
  if (durSec <= 0.05) return;
  const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + offsetSec;
  const a = Math.min(attack, durSec * 0.35);
  const r = Math.min(release, durSec * 0.45);
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(peak, t + a);
  gain.gain.setValueAtTime(peak, t + durSec - r);
  gain.gain.linearRampToValueAtTime(0, t + durSec);
  osc.connect(gain).connect(audio.destination);
  const entry = { osc, gain };
  activeNodes.push(entry);
  osc.onended = () => {
    activeNodes = activeNodes.filter(n => n !== entry);
    try { osc.disconnect(); } catch {}
    try { gain.disconnect(); } catch {}
  };
  osc.start(t);
  osc.stop(t + durSec);
}
function pulse(hz, duration = 0.5) {
  stopAudio();
  if (!hz) return;
  if (audio?.state !== 'running') throw new Error('Âm thanh bị chặn. Hãy thử loa lại.');
  scheduleNote(hz, 0, duration, 0.025, 0.025, 0.035);
}
function playAlarm(hz, style = alarmStyle, maxDuration = 1.15) {
  stopAudio();
  if (!hz) return;
  if (audio?.state !== 'running') throw new Error('Âm thanh bị chặn. Hãy thử loa lại.');
  const cap = Math.max(0.08, maxDuration);
  if (style === 'double') {
    scheduleNote(hz, 0, Math.min(0.22, cap), 0.025, 0.015, 0.025);
    if (cap > 0.38) scheduleNote(hz, 0.32, Math.min(0.22, cap - 0.32), 0.025, 0.015, 0.025);
    return;
  }
  if (style === 'chime') {
    scheduleNote(hz, 0, Math.min(0.26, cap), 0.025, 0.012, 0.18);
    if (cap > 0.30) scheduleNote(Math.round(hz * 1.03), 0.24, Math.min(0.26, cap - 0.24), 0.022, 0.012, 0.18);
    if (cap > 0.56) scheduleNote(hz, 0.48, Math.min(0.32, cap - 0.48), 0.025, 0.015, 0.22);
    return;
  }
  if (style === 'swell') {
    const dur = Math.min(1.1, cap);
    const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.025, t + dur * 0.30);
    gain.gain.linearRampToValueAtTime(0.010, t + dur * 0.55);
    gain.gain.linearRampToValueAtTime(0.025, t + dur * 0.76);
    gain.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(gain).connect(audio.destination);
    const entry = { osc, gain };
    activeNodes.push(entry);
    osc.onended = () => {
      activeNodes = activeNodes.filter(n => n !== entry);
      try { osc.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
    };
    osc.start(t);
    osc.stop(t + dur);
    return;
  }
  scheduleNote(hz, 0, Math.min(0.55, cap), 0.025, 0.025, 0.035);
}
function resetSpeaker() {
  checkedHz = null;
  enableSound = false;
  const checkbox = $('#sound');
  if (checkbox) {
    checkbox.checked = false;
    checkbox.disabled = true;
    $('#soundHint').textContent = soundHint();
  }
}
function stopMeasure() {
  clearTimeout(answerTimer);
  if (measuring) stopAudio();
  measuring = null;
}
async function measure() {
  await prepareAudio();
  if (active(state?.alarm) || !state) return;
  const queue = [...tones.flatMap(hz => Array(5).fill(hz)),0,0];
  for (let i = queue.length-1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [queue[i],queue[j]] = [queue[j],queue[i]];
  }
  measuring = {queue, events:[], ready:false, replays:0};
  dialog.close();
  notify();
  playTurn(false);
}
function playTurn(isReplay = false) {
  if (!measuring) return;
  if (isReplay) measuring.replays++;
  else measuring.replays = 0;
  measuring.ready = false;
  clearTimeout(answerTimer);
  render();
  const hz = measuring.queue[measuring.events.length];
  try { pulse(hz); }
  catch (err) { stopMeasure(); render(); notify(err.message,'error'); return; }
  answerTimer = setTimeout(() => {
    if (!measuring) return;
    measuring.ready = true;
    view.querySelectorAll('[data-action="answer"],[data-action="replay"]').forEach(b => b.disabled = false);
    const prompt = $('#turnPrompt');
    if (prompt) prompt.textContent = 'Bạn nghe thấy âm vừa rồi ở mức nào?';
  },550);
}
async function answer(level) {
  if (!measuring?.ready || !Number.isInteger(level) || level < 0 || level > 3) return;
  clearTimeout(answerTimer);
  stopAudio();
  const {queue,events} = measuring;
  events.push({hz:queue[events.length],heard:level > 0,level});
  if (events.length < queue.length) return playTurn(false);
  stopMeasure();
  page = 'profile';
  view.replaceChildren(card(title('Đang lưu kết quả…')));
  await mutate('measure',{events}, () => { once = null; resetSpeaker(); },
    'Đã lưu hồ sơ. Chia sẻ với phòng đang tắt.');
}
function measureView() {
  const done = measuring.events.length, n = done + 1, pct = Math.round((done / 22) * 100);
  const cells = Array.from({length: 22}, (_, i) => {
    const num = String(i + 1).padStart(2, '0');
    let cls = 'trial-cell', mark = '·';
    if (i < done) {
      const lv = measuring.events[i].level ?? (measuring.events[i].heard ? 2 : 0);
      if (lv === 3) { cls += ' is-loud'; mark = '3'; }
      else if (lv === 2) { cls += ' is-mid'; mark = '2'; }
      else if (lv === 1) { cls += ' is-soft'; mark = '1'; }
      else { cls += ' is-no'; mark = '–'; }
    } else if (i === done) {
      cls += ' is-now';
      mark = '▶';
    }
    return box(cls, el('span', {class:'tc-num'}, num), el('span', {class:'tc-mark'}, mark));
  });
  const aside = el('aside', {class:'m-aside'},
    box('',
      box('m-aside-top',
        el('img', {class:'brand-logo brand-logo-aside', src:'/assets/sona-logo-dark.svg', width:'124', height:'40', alt:'Sona'}),
        el('span', {class:'m-aside-tag'}, 'BLIND TEST · 22 LƯỢT')),
      el('h2', {class:'m-aside-title'}, 'Tự nghe thử (Ẩn mẫu)'),
      el('p', {class:'m-aside-desc'}, 'Tần số Hz và 2 lượt im lặng kiểm chứng đều được ẩn hoàn toàn để kết quả phản hồi khách quan nhất.')),
    box('m-aside-mascot', assetImg('soni-listening.svg', 76),
      box('', el('strong', {}, 'Soni đang lắng nghe'),
        el('p', {}, 'Chọn 1 trong 4 mức: Rất rõ, Nghe rõ, Nghe khẽ hoặc Không nghe. Chưa rõ thì bấm Nghe lại.'))),
    box('m-req-list',
      ...[
        ['01', 'Ẩn tên mẫu / tần số Hz'],
        ['02', '4 mức độ rõ để giảm trùng điểm'],
        ['03', 'Nút Nghe lại + Dừng ngay'],
        ['04', 'Lưới 22 lượt theo mức nghe']
      ].map(([no, lbl]) => box('m-req-item', el('span', {class:'m-req-num'}, no), el('span', {}, lbl)))));
  const replayLabel = measuring.replays ? '↻ Nghe lại (' + (measuring.replays + 1) + ')' : '↻ Nghe lại';
  const body = box('m-body',
    spread(
      box('',
        el('div', {class:'m-body-kicker'}, 'NGHE & NHẬP PHẢN HỒI · GAIN 0,025'),
        el('h1', {class:'m-heading'},
          el('span', {class:'big-number'}, 'Lượt ' + n + ' / 22'),
          el('span', {}, ' · Mẫu đang được ẩn'))),
      button('stop-measure', '■ Dừng ngay', 'danger')),
    box('blind-banner',
      box('blind-left',
        box('blind-wave', ...Array.from({length: 6}, () => el('span'))),
        box('', el('div', {class:'blind-kicker'}, 'MẪU ÂM ĐÃ ẨN (BLIND TEST)'),
          el('p', {id:'turnPrompt', 'aria-live':'polite'}, measuring.ready ? 'Bạn nghe thấy âm vừa rồi ở mức nào?' : 'Lắng nghe…'))),
      button('replay', replayLabel, 'replay-btn', {disabled:!measuring.ready})),
    box('progress-card',
      box('progress-head', el('span', {}, 'Tiến độ hoàn thành bài nghe thử'), el('strong', {}, done + ' / 22 lượt (' + pct + '%)')),
      el('progress', {max:22, value:done, 'aria-label':'Tiến độ nghe thử'}),
      el('div', {id:'trial-grid', 'aria-hidden':'true'}, ...cells),
      box('grid-legend',
        box('legend-item', el('i', {class:'leg-box leg-loud'}), el('span', {}, '3 Rất rõ')),
        box('legend-item', el('i', {class:'leg-box leg-mid'}), el('span', {}, '2 Nghe rõ')),
        box('legend-item', el('i', {class:'leg-box leg-soft'}), el('span', {}, '1 Nghe khẽ')),
        box('legend-item', el('i', {class:'leg-box leg-no'}), el('span', {}, '– Không nghe')),
        box('legend-item', el('i', {class:'leg-box leg-now'}), el('span', {}, '▶ Hiện tại')),
        box('legend-item', el('i', {class:'leg-box leg-todo'}), el('span', {}, '· Chưa tới')))),
    box('measure-actions measure-actions-4',
      button('answer', 'Rất rõ', 'measure-btn level-btn level-3', {disabled:!measuring.ready, 'data-value':'3'}),
      button('answer', 'Nghe rõ', 'measure-btn level-btn level-2', {disabled:!measuring.ready, 'data-value':'2'}),
      button('answer', 'Nghe khẽ', 'measure-btn level-btn level-1', {disabled:!measuring.ready, 'data-value':'1'}),
      button('answer', 'Không nghe', 'measure-btn level-btn level-0', {disabled:!measuring.ready, 'data-value':'0'})));
  return box('measure-shell', aside, body);
}
function emptyProfile() {
  return box('panel stack hero', text('Bắt đầu với Sona','eyebrow'), title('Tạo hồ sơ âm'),
    text('Nghe 22 lượt ngắn để tìm âm bạn dễ nhận ra. Có 2 lượt im lặng. Bạn vẫn có thể tham gia phòng trước khi đo.'),
    row(button('measure','Tạo hồ sơ âm','primary'), button('rooms','Xem phòng')));
}
function profileView() {
  const p = state.profile;
  if (!p) return emptyProfile();
  return box('grid', card(text('Kết quả 22 lượt','eyebrow'), title('Kết quả nghe thử'), text('Âm cần đạt ít nhất 4/5 lượt để mở khóa. Độ rõ (tối đa 15) giúp phân biệt giữa các âm cùng đạt chuẩn.'),
    tones.map((hz,i) => {
      const ok = p.scores[i] >= 4;
      const hasLoud = Array.isArray(p.loudness);
      const cls = 'score' + (ok ? ' is-eligible' : ' is-ineligible') + (hz === p.tone ? ' is-active' : '');
      return box(cls,
        box('score-label',
          el('span',{},hz + ' Hz'),
          el('small',{class:'tone-pitch'},toneNames[hz])),
        box('score-bars',
          el('progress',{value:p.scores[i], max:5, 'aria-label':hz + ' Hz'}),
          hasLoud && el('progress',{class:'clarity-bar', value:p.loudness[i], max:15, 'aria-label':'Độ rõ ' + hz + ' Hz'})),
        box('score-val',
          el('strong',{},p.scores[i] + '/5'),
          el('small',{class:'score-pill ' + (ok ? 'is-ok' : 'is-locked')}, hz === p.tone ? 'Đang chọn' : ok ? 'Đạt' : 'Chưa đạt'),
          hasLoud && el('small',{class:'loudness-tag'},'rõ ' + p.loudness[i] + '/15')));
    }),
    el('form',{id:'toneForm',class:'stack'},
      el('label',{},'Âm mặc định',el('select',{name:'hz'},tones.map((hz,i) =>
        el('option',{value:hz,selected:hz === p.tone,disabled:p.scores[i]<4},hz + ' Hz · ' + toneNames[hz])))),
      row(el('button',{type:'submit',class:'primary'},'Lưu thay đổi'),
        button('measure','Đo lại','',{disabled:active(state.alarm)}))),
    active(state.alarm) && text('Hủy báo thức đang chờ trước khi đo lại.')),
    card(text('Cài đặt cá nhân','eyebrow'), title('Thông tin hồ sơ'), text('Đã đo lúc ' + new Date(p.at).toLocaleString('vi-VN')),
      !p.same && text('Phiên mới. Hãy thử loa trước khi dùng âm đã lưu.','hint'),
      el('label',{},el('input',{type:'checkbox',id:'share',checked:p.share}),' Chia sẻ để tính gợi ý'),
      text('Áp dụng cho mọi phòng bạn tham gia. Bạn cùng phòng không xem được điểm của bạn.'),
      button('erase-confirm','Xóa hồ sơ âm','danger',{disabled:active(state.alarm)})));
}

function suggestion(r) {
  if (!r || r.people.length < 4 || r.coverage !== r.people.length-1 ||
      (r.recommendationStatus && r.recommendationStatus !== 'suggest')) return null;
  return tones.includes(r.recommendation) ? r.recommendation : null;
}
function adviceStatus(r, hz) {
  if (r.recommendationStatus) return r.recommendationStatus;
  if (r.people.length <= 1) return 'solo';
  if (r.people.length < 4) return 'insufficient';
  if (r.coverage !== r.people.length-1) return 'incomplete';
  return hz ? 'suggest' : 'keep';
}
function roomAdvice() {
  const r = selected(), hz = suggestion(r);
  if (!r) return card(text('Phòng của bạn','eyebrow'), title('Chưa có phòng'),
    text('Bạn vẫn có thể đặt báo thức riêng. Thêm bạn cùng phòng để nhận gợi ý âm.'),
    row(button('create','Phòng mới'), button('invites','Lời mời','ghost link-btn')));
  const status = adviceStatus(r, hz);
  const message = !state.profile ? 'Đo hồ sơ âm để nhận gợi ý.' : ({
    solo: 'Phòng mới có một mình bạn. Cần ít nhất 3 bạn cùng phòng để so sánh.',
    insufficient: 'Cần ít nhất 3 bạn cùng phòng để so sánh.',
    incomplete: 'Chưa đủ hồ sơ đã chia sẻ.',
    suggest: 'Bạn nghe được âm này và các bạn có tổng lượt nghe thấp hơn âm mặc định.',
    keep: 'Chưa có âm phù hợp hơn âm hiện tại.'
  }[status] || 'Chưa có âm phù hợp hơn âm hiện tại.');
  return card(text('Gợi ý theo phòng','eyebrow'),
    el('label',{},'Phòng',el('select',{id:'roomSelect'},state.rooms.map(v =>
      el('option',{value:v.id,selected:v.id===r.id},v.title)))),
    title(hz ? hz+' Hz' : 'Âm cá nhân'),
    text(message),
    hz && row(button('once',once ? 'Đã chọn lần này' : 'Dùng lần này','primary',{disabled:!!once || active(state.alarm)}),
      once && !active(state.alarm) && button('clear-once','Dùng lại âm mặc định','ghost'),
      button('default','Đặt làm mặc định')),
    text('Gợi ý dựa trên kết quả khi thức. Âm lượng, vị trí và loa có thể làm thay đổi kết quả.','hint'),
    button('rooms','Quản lý phòng','ghost link-btn'));
}
function currentTone() { return once?.hz ?? state?.profile?.tone; }
function nextDue() {
  const [hh,mm] = time.split(':').map(Number);
  const date = new Date(now());
  date.setHours(hh,mm,0,0);
  if (+date <= now()) date.setDate(date.getDate()+1);
  return +date;
}
function dueLabel(ts) {
  return new Date(ts).toDateString() === new Date(now()).toDateString() ? 'Hôm nay' : 'Ngày mai';
}
function remaining(due) {
  const seconds = Math.ceil((due - now()) / 1000);
  if (seconds <= 0) return 'Đã đến giờ';
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return 'Còn ' + parts.map(n => String(n).padStart(2, '0')).join(':');
}
function ringLeft(due) {
  const left = Math.max(0, Math.ceil((due + 60000 - now()) / 1000));
  return 'Tự dừng sau 00:' + String(left).padStart(2, '0') + ' giây';
}
function alarmView() {
  const a = state.alarm;
  if (!state.profile) return box('grid grid-equal', emptyProfile(), roomAdvice());
  if (active(a)) {
    const statusText = a.local ? (audibleId === a.id ? 'Đã bật âm cho lần này' : 'Chỉ hiện trên màn hình') : 'Chỉ phiên đặt mới phát báo thức.';
    return box('grid',
      box('panel armed-card',
        box('alarm-head-dark',
          box('',
            el('div', {class:'alarm-head-kicker'}, a.local ? 'Đã hẹn trên phiên này' : 'Đã hẹn ở phiên khác'),
            el('h2', {}, 'Đang canh báo thức'),
            el('div', {class:'alarm-head-meta'}, dueLabel(a.due) + ' · ' + a.hz + ' Hz · ' + styleLabel(alarmStyle))),
          soniSleepy()),
        box('armed-body',
          box('giant-clock-card',
            el('div', {class:'giant-kicker'}, 'GIỜ HẸN BÁO THỨC'),
            el('div', {class:'big-number giant-time'}, clock(a.due)),
            el('span', {id:'remaining', class:'badge', role:'timer'}, remaining(a.due))),
          box('status-note', statusText + ' · Giữ máy thức và tab mở. Khi tải lại, âm thanh sẽ tắt.'),
          button('cancel','Hủy báo thức','danger wide'))),
      roomAdvice());
  }
  const result = {ack:'Đã ghi nhận phản hồi.',cancelled:'Đã hủy báo thức.',blocked:'Trình duyệt đã chặn âm thanh.',
    unanswered:'Không có phản hồi sau 60 giây.',missed:'Đã bỏ lỡ giờ hẹn.'};
  return box('grid', card(
    spread(text('Giờ báo thức','eyebrow'), el('span',{class:'badge',id:'day'},dueLabel(nextDue()))),
    el('input',{type:'time',id:'time',class:'time',value:time,'aria-label':'Giờ báo thức',required:true}),
    spread(title(currentTone() + ' Hz'), button('speaker','Thử loa')),
    box('style-section',
      box('style-head', el('span',{},'Kiểu chuông theo tần số cá nhân'), el('small',{},styleLabel(alarmStyle))),
      box('style-grid', alarmStyles.map(s =>
        button('alarm-style', s.label, 'style-chip' + (alarmStyle === s.id ? ' is-selected' : ''), {
          'data-value': s.id, 'aria-pressed': String(alarmStyle === s.id)
        }))),
      el('p',{class:'hint'}, styleInfo(alarmStyle).desc + ' · Khóa phổ quanh ' + currentTone() + ' Hz.')),
    el('label',{},el('input',{id:'sound',type:'checkbox',checked:enableSound,disabled:checkedHz!==currentTone()}),' Bật âm lần này'),
    el('p',{id:'soundHint',class:'hint'},soundHint()),
    button('arm','Đặt báo thức','primary auth-submit wide'),
    button('fast','Thử sau 5 giây'),
    a && result[a.phase] && box('status-note', result[a.phase] + ' (' + clock(a.due) + ' · ' + a.hz + ' Hz' +
      (a.endedAt ? ' · dừng ' + clock(a.endedAt) : '') + ')')),
    roomAdvice());
}
function soundHint() {
  return enableSound ? 'Giữ tab mở, máy thức và loa ở mức nhỏ.' :
    'Chỉ hiện trên màn hình. Tháo tai nghe và giảm âm lượng trước khi thử loa.';
}

function trialPanel(r) {
  const t = r.trial;
  if (!t) return box('stack', title('Thử trong phòng'),
    text('Giảm âm lượng và báo trước cho các bạn. Chỉ máy bạn phát thử âm mặc định một lần.'),
    button('trial','Phát thử','',{disabled:!state.profile || active(state.alarm) || r.people.length < 2}));
  if (t.by === state.me) {
    return box('stack', title('Đang thử âm'), text(t.count + '/' + (r.people.length-1) + ' phản hồi'),
      text(t.heard ? 'Có bạn nghe thấy.' : t.count === r.people.length-1 ? 'Không ai nghe thấy.' : 'Đang chờ phản hồi.'),
      button('end','Kết thúc thử'));
  }
  return box('stack', title(t.by + ' đang thử âm'), t.replied ? text('Đã gửi phản hồi.') :
    row(button('reply','Nghe thấy','primary',{'data-value':'yes'}), button('reply','Không nghe thấy')));
}
function roomsView() {
  const r = selected(), owner = r?.owner === state.me;
  return box('grid grid-rooms',
    card(spread(title('Danh sách phòng'), button('create','+ Phòng mới','primary')),
      state.rooms.map(v => button('select-room',v.title,'room-link',{
        'data-id':v.id,'aria-current':String(v.id===roomId)})),
      !r && text('Tạo phòng hoặc nhận lời mời từ bạn cùng phòng.'),
      box('invites-center', button('invites','Xem lời mời','ghost'))),
    !r ? card(title('Phòng chung, giờ riêng'),
      text('Mỗi người tự đặt báo thức. Khi bạn rời phòng, hồ sơ âm vẫn được giữ.'),
      box('privacy-footer-row', el('span', {class:'privacy-tag'}, 'SONA · PRIVACY FIRST'), assetImg('soni-wake.svg', 82))) :
    card(spread(title(r.title), owner && button('invite','Mời','primary')),
      r.people.map(name => box('member row between',
        el('strong',{},name === state.me ? name+' (bạn)' : name),
        name===r.owner ? el('span',{class:'badge'},'Chủ phòng') : owner &&
          row(button('transfer-confirm','Chuyển chủ','ghost',{'data-target':name}),
              button('remove-confirm','Gỡ','ghost',{'data-target':name})))),
      r.pending.map(i => spread(text(i.name+' · Đang chờ'), button('revoke','Hủy mời','ghost',{'data-token':i.token}))),
      trialPanel(r),
      owner ? box('stack', r.people.length>1 && text('Chuyển quyền trước khi rời. Chỉ xóa phòng khi còn một mình.'),
        button('close-confirm','Xóa phòng','danger',{disabled:r.people.length>1})) :
        button('remove-confirm','Rời phòng','danger',{'data-target':state.me})));
}
function invitesModal() {
  modal('Lời mời', !state.invites.length && text('Chưa có lời mời nào.'),
    ...state.invites.map(i => {
      const attrs = {'data-token':i.token,'data-id':i.room};
      return box('stack', title(i.title), text('Từ '+i.owner),
        row(button('accept','Tham gia','primary',attrs), button('decline','Từ chối','',attrs)));
    }),
    !state.invites.length && safetyStrip());
}
function roomForm(create) {
  modal(create ? 'Phòng mới' : 'Mời thành viên',
    el('form',{id:create?'createForm':'inviteForm',class:'stack','data-id':selected()?.id},
      el('label',{},create?'Tên phòng':'Tên tài khoản',
        el('input',{name:'value',required:true,maxlength:create?48:24,autocomplete:'off'})),
      el('button',{class:'primary auth-submit',type:'submit'},create?'Tạo phòng':'Gửi lời mời')));
}
function ringView() {
  const a = state.alarm;
  const r = selected();
  const meta = a.hz + ' Hz · ' + styleLabel(alarmStyle) + ' · ' + (audibleId === a.id ? 'Đã bật âm' : 'Chỉ hiện trên màn hình') + (r ? ' · ' + r.title : '');
  return box('ring-shell',
    box('alarm-head-ring',
      box('',
        el('div', {class:'alarm-head-kicker'}, 'ĐANG REO · BÁO THỨC CÁ NHÂN'),
        el('h1', {}, 'Dậy thôi, ' + state.me + '!'),
        el('div', {class:'alarm-head-meta'}, meta),
        box('celestial-row', assetImg('icon-sun.svg', 24), assetImg('icon-galaxy.svg', 24), assetImg('icon-note.svg', 24), assetImg('icon-star.svg', 24))),
      assetImg('soni-wake.svg', 104)),
    box('ring-body',
      box('giant-clock-card',
        el('div', {class:'giant-kicker'}, 'ĐẾN GIỜ THỨC GIẤC'),
        el('div', {class:'big-number giant-time'}, clock(a.due)),
        el('div', {id:'ringCountdown', class:'ring-auto-stop'}, ringLeft(a.due))),
      button('ack', '✓ Đã nghe · Tắt báo thức', 'ring-ack-btn wide'),
      el('p', {class:'ring-helper'}, 'Chạm nút lớn màu xanh chanh ở trên để xác nhận đã thức dậy.'),
      button('cancel', 'Dừng không xác nhận')));
}
function render() {
  const ring = state?.alarm?.phase === 'ringing' && state.alarm.local;
  const focusMode = ring || measuring;
  document.body.dataset.page = !state ? 'auth' : ring ? 'ringing' : measuring ? 'measure' : page;
  $('#auth').hidden = !!state;
  $('#header').hidden = $('#footer').hidden = !state || !!focusMode;
  view.hidden = !state;
  if (!state) { view.replaceChildren(); return; }
  if (focusMode) {
    dialog.close();
    view.replaceChildren(ring ? ringView() : measureView());
    return;
  }
  const pages = {alarm:'Báo thức',profile:'Hồ sơ âm',rooms:'Phòng'};
  $('#nav').replaceChildren(...Object.entries(pages).map(([id,label]) =>
    button(id,label,'ghost',{'aria-current':id===page?'page':null})));
  $('#account').replaceChildren(
    button('invites','Lời mời'+(state.invites.length?' ('+state.invites.length+')':''),'ghost'),
    button('account',state.me));
  const headRight = page === 'alarm'
    ? soniSleepy()
    : page === 'profile'
      ? [box('celestial-row', assetImg('icon-note.svg', 26), assetImg('icon-clock.svg', 26), assetImg('icon-star.svg', 26)), assetImg('soni-listening.svg', 82)]
      : box('celestial-row', assetImg('icon-moon.svg', 26), assetImg('icon-galaxy.svg', 26), assetImg('icon-cloud.svg', 26));
  const body = page === 'alarm' ? alarmView() : page === 'rooms' ? roomsView() : profileView();
  view.replaceChildren(head(page==='alarm'?'Nhịp thức của bạn':page==='rooms'?'Không gian chung':'Cá nhân hóa',
    page==='alarm'?'Báo thức của tôi':pages[page], headRight), body);
}function toggleAuth(register) {
  registering = register;
  $('#authTitle').textContent = $('#authSubmit').textContent = register?'Tạo tài khoản':'Đăng nhập';
  $('#authToggle').textContent = register?'Đã có tài khoản? Đăng nhập':'Chưa có tài khoản? Tạo tài khoản';
  $('#password').autocomplete = register?'new-password':'current-password';
  $('#password').type = 'password';
  $('#passwordToggle').setAttribute('aria-pressed','false');
}
function go(next) {
  page = next;
  dialog.close();
  notify();
  render();
  view.focus();
}

async function arm(fast) {
  if (!fast && !$('#time').reportValidity()) return;
  const hz = currentTone();
  const sound = enableSound && checkedHz === hz;
  if (sound) await prepareAudio();
  stopAudio();
  await mutate('arm',{due:fast ? now()+5000 : nextDue(),hz,...once}, result => {
    audibleId = sound ? result.alarm.id : null;
    once = null;
    resetSpeaker();
    try { sessionStorage.setItem('sona-schedule', result.alarm.id); } catch {}
  });
}
async function beginAlarm(a) {
  if (state?.alarm?.id !== a.id || busy || now() >= a.due+15000) return;
  const result = await mutate('start',{alarm:a.id});
  if (result?.alarm?.phase !== 'ringing') return;
  ringing = a.id;
  const deadline = a.due+60000;
  const ring = () => {
    if (ringing !== a.id) return;
    if (now() >= deadline) {
      stopAudio();
      ringing = null;
      refresh();
      return;
    }
    if (audibleId === a.id && deadline-now() > 70) {
      try { playAlarm(a.hz, alarmStyle, Math.min(1.15,(deadline-now())/1000)); }
      catch {
        ringing = null;
        mutate('blocked',{alarm:a.id},() => notify('Trình duyệt đã chặn âm thanh.','error'));
        return;
      }
    }
    const stepMs = (alarmStyle === 'swell' || alarmStyle === 'chime') ? 1600 : 1400;
    stopTimer = setTimeout(ring,Math.max(1,Math.min(stepMs,deadline-now())));
  };
  ring();
}
async function tick() {
  if (!state || busy || starting) return;
  const a = state.alarm;
  const counter = $('#remaining');
  if (counter && a) {
    const label = remaining(a.due);
    if (counter.textContent !== label) counter.textContent = label;
  }
  const ringCounter = $('#ringCountdown');
  if (ringCounter && a) {
    const label = ringLeft(a.due);
    if (ringCounter.textContent !== label) ringCounter.textContent = label;
  }
  if (a?.local && ['armed','due'].includes(a.phase) && now() >= a.due && now() < a.due+15000) {
    let origin = false;
    try { origin = sessionStorage.getItem('sona-schedule') === a.id; } catch {}
    // Give the scheduling tab priority before another tab takes over visually.
    if (origin || now() >= a.due+2500) {
      starting = true;
      try {
        if (navigator.locks) await navigator.locks.request('sona-'+a.id,{ifAvailable:true},lock => lock && beginAlarm(a));
        else await beginAlarm(a);
      } finally { starting = false; }
      return;
    }
  }
  const delay = active(a) ? 1000 : selected()?.trial ? 2000 : 5000;
  if (needsRefresh || ((!document.hidden || active(a)) && Date.now()-lastRead >= delay)) refresh();
}

async function handle(b) {
  const {action,id,target,token,value} = b.dataset;
  if (action === 'dismiss') return dialog.close();
  if (action === 'stop-measure') { stopMeasure(); return go('profile'); }
  if (action === 'cancel' || action === 'ack') {
    stopAudio();
    clearTimeout(stopTimer);
    audibleId = ringing = null;
    if (!state?.alarm?.id) return;
    return mutate(action,{alarm:state.alarm.id},() => {page='alarm';});
  }
  if (busy) return;
  const r = selected(), room = r?.id;
  notify();
  switch (action) {
    case 'toggle-auth': return toggleAuth(!registering);
    case 'toggle-password': {
      const show = $('#password').type==='password';
      $('#password').type = show?'text':'password';
      b.setAttribute('aria-pressed',String(show));
      return;
    }
    case 'alarm': case 'profile': case 'rooms': return go(action);
    case 'help': return modal('Hướng dẫn',text('Đo 22 lượt, chọn âm rồi đặt giờ. Giữ tab mở và máy thức. Hãy đặt thêm báo thức dự phòng trên điện thoại.'));
    case 'privacy': return modal('Quyền riêng tư',text('Sona lưu hồ sơ trên máy chủ của nhóm, không thu mic. Chia sẻ chỉ dùng để tính gợi ý. Bạn có thể tắt chia sẻ hoặc xóa hồ sơ trong Hồ sơ âm.'));
    case 'account': return modal(state.me,button('profile','Hồ sơ âm'),button('logout','Đăng xuất','danger'));
    case 'logout': return mutate('logout');
    case 'measure': return modal('Chuẩn bị nghe thử',
      text('Tháo tai nghe, đặt âm lượng nhỏ và giữ nguyên vị trí. Mỗi lượt chọn điều bạn thực sự nghe thấy. Dừng ngay nếu khó chịu.'),
      text('Đo lại thành công sẽ thay hồ sơ và tắt chia sẻ.'),
      safetyStrip(),
      button('begin','Bắt đầu đo','primary auth-submit'));
    case 'begin': return measure();
    case 'replay': if (measuring?.ready) playTurn(true); return;
    case 'answer': return answer(Number(value));
    case 'erase-confirm': return confirmAction('erase','Xóa hồ sơ âm?','Kết quả nghe thử sẽ bị xóa. Phòng vẫn được giữ.');
    case 'erase': return mutate('erase',{},null,'Đã xóa hồ sơ âm.');
    case 'once':
      once = {room,rev:r.rev,hz:suggestion(r)};
      resetSpeaker();
      return render();
    case 'clear-once':
      once = null;
      resetSpeaker();
      return render();
    case 'default': return confirmAction('save-default','Đổi âm mặc định?',
      'Dùng ' + suggestion(r) + ' Hz cho các lần hẹn sau. Lịch hiện tại giữ nguyên.',
      {'data-id':room,'data-value':suggestion(r)});
    case 'save-default':
      if (id !== room || !suggestion(r) || Number(value) !== suggestion(r)) {
        dialog.close();
        return notify('Gợi ý đã thay đổi. Hãy kiểm tra lại.', 'error');
      }
      return mutate('preference',{hz:Number(value)},() => { once=null; },'Đã lưu âm mặc định.');
    case 'alarm-style':
      if (!alarmStyles.some(s => s.id === value)) return;
      alarmStyle = value;
      try { localStorage.setItem('sona-alarm-style', value); } catch {}
      resetSpeaker();
      return render();
    case 'speaker':
      await prepareAudio();
      try { playAlarm(currentTone(), alarmStyle, 1.15); }
      catch (err) { resetSpeaker(); throw err; }
      checkedHz = currentTone();
      $('#sound').disabled = false;
      return notify('Đã thử kiểu “' + styleLabel(alarmStyle) + '” ở ' + currentTone() + ' Hz. Nếu nghe rõ, bạn có thể bật âm cho lần hẹn này.');
    case 'arm': case 'fast': return arm(action==='fast');
    case 'select-room': roomId = id; once = null; resetSpeaker(); return render();
    case 'invites': return invitesModal();
    case 'create': case 'invite': return roomForm(action==='create');
    case 'accept': case 'decline': case 'revoke':
      return mutate(action,{room:id||room,token},() => {
        if (action==='accept') { roomId=id; page='rooms'; }
      });
    case 'transfer-confirm': return confirmAction('transfer','Chuyển quyền cho '+target+'?',
      'Các lời mời đang chờ sẽ bị hủy.',{'data-target':target,'data-id':room});
    case 'remove-confirm': return confirmAction('remove',target===state.me?'Rời phòng?':'Gỡ '+target+'?',
      'Hồ sơ âm và lịch báo thức vẫn được giữ.',{'data-target':target,'data-id':room});
    case 'close-confirm': return confirmAction('close','Xóa phòng?','Không thể khôi phục phòng.',{'data-id':room});
    case 'transfer': case 'remove': case 'close': return mutate(action,{room:id,target});
    case 'trial':
      await prepareAudio();
      if (await mutate('trial',{room})) pulse(state.profile.tone);
      return;
    case 'reply': case 'end': return mutate(action,{room,trial:r.trial.id,heard:value==='yes'});
  }
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b || b.disabled) return;
  handle(b).catch(err => { dialog.close(); notify(err.message,'error'); });
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const form = e.target;
  const fields = Object.fromEntries(new FormData(form));
  if (form.id==='authForm') {
    mutate(registering?'register':'login',fields,() => { form.reset(); page='alarm'; });
  } else if (form.id==='toneForm') {
    mutate('preference',{hz:Number(fields.hz)},() => { once=null; },'Đã lưu âm mặc định.');
  } else if (form.id==='createForm') {
    mutate('create',{title:fields.value.trim()},data => {roomId=data.rooms.at(-1).id;page='rooms';});
  } else if (form.id==='inviteForm') {
    mutate('invite',{room:form.dataset.id,target:fields.value.trim()},null,'Đã gửi lời mời.');
  }
});
document.addEventListener('input',e => {
  if (e.target.id==='time' && e.target.value) {
    time = e.target.value;
    $('#day').textContent = dueLabel(nextDue());
  }
});
document.addEventListener('change', e => {
  const input = e.target;
  if (input.id === 'share') {
    input.disabled = true;
    mutate('share',{enabled:input.checked}).then(ok => { if (!ok) render(); });
  }
  if (input.id === 'roomSelect') { roomId=input.value; once=null; resetSpeaker(); render(); }
  if (input.id === 'sound') { enableSound=input.checked; $('#soundHint').textContent=soundHint(); }
});
dialog.addEventListener('close',() => {
  if (dialogTrigger?.isConnected && !measuring && !(state?.alarm?.phase === 'ringing' && state.alarm.local)) {
    dialogTrigger.focus({preventScroll:true});
  }
  dialogTrigger = null;
});
channel?.addEventListener('message',() => refresh());
document.addEventListener('visibilitychange',() => {
  if (!document.hidden) refresh();
  else if (measuring) { stopMeasure(); go('profile'); notify('Đã dừng đo khi chuyển tab.','error'); }
});
window.addEventListener('pagehide',() => {
  stopAudio();
  clearTimeout(stopTimer);
  ringing = audibleId = null;
});
setInterval(tick,200);
refresh(true);
