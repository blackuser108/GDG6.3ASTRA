'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('CHƯA CHẠY: Thiếu Playwright. Chạy kiểm thử tay theo docs/qa/khao-sat-va-doi-chung.md');
  process.exit(2);
}

const appDir = path.resolve(process.env.SONA_APP_DIR || path.resolve(__dirname, '..'));
const frontendFiles = ['index.html', 'app.js', 'style.css'];
const missingFrontend = frontendFiles.filter(f => !fs.existsSync(path.join(appDir, f)));
if (missingFrontend.length) {
  console.error(
    'CHƯA CHẠY: Thiếu file frontend (index.html/app.js/style.css từ nhánh A) — cần chạy trên bản ráp A+B+C'
  );
  process.exit(2);
}
if (!fs.existsSync(path.join(appDir, 'server.mjs'))) {
  console.error('CHƯA CHẠY: Thiếu server.mjs tại ' + appDir);
  process.exit(2);
}

// Track oscillator frequency as a muted-browser ear without modifying app code.
const EAR_INIT_SCRIPT = () => {
  window.__sonaLastHz = 0;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const origCreateOsc = Ctx.prototype.createOscillator;
  Ctx.prototype.createOscillator = function (...args) {
    const osc = origCreateOsc.apply(this, args);
    const origStart = osc.start.bind(osc);
    osc.start = function (...sArgs) {
      window.__sonaLastHz = Math.round(osc.frequency.value);
      return origStart(...sArgs);
    };
    return osc;
  };
};

const BLOCK_AUDIO_INIT_SCRIPT = () => {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  Ctx.prototype.resume = function () {
    return Promise.reject(new DOMException('Audio blocked by test', 'NotAllowedError'));
  };
};

const pageErrors = [];
const consoleErrors = [];
const expectedHttpErrorsByPage = new Map();

async function withExpectedHttpErrors(page, fn) {
  const prev = expectedHttpErrorsByPage.get(page) || 0;
  expectedHttpErrorsByPage.set(page, prev + 1);
  try {
    return await fn();
  } finally {
    const next = (expectedHttpErrorsByPage.get(page) || 1) - 1;
    if (next <= 0) expectedHttpErrorsByPage.delete(page);
    else expectedHttpErrorsByPage.set(page, next);
  }
}

function attachErrorListeners(page, label) {
  page.on('pageerror', err => pageErrors.push(`${label}: ${err.message}`));
  page.on('console', msg => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    const url = msg.location()?.url || '';
    const allowed = (expectedHttpErrorsByPage.get(page) || 0) > 0;
    const isExpectedNetwork =
      allowed && /Failed to load resource: the server responded with a status of (401|400)/.test(text);
    if (!isExpectedNetwork) consoleErrors.push(`${label}: ${text}${url ? ` [${url}]` : ''}`);
  });
}

async function createUserContext(browser, label, initScript = EAR_INIT_SCRIPT) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  // Intro chạy một lần mỗi phiên: đánh dấu đã xem để các ca nghiệp vụ không phải chờ.
  await context.addInitScript(() => sessionStorage.setItem('sona-intro', '1'));
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  attachErrorListeners(page, label);
  return { context, page };
}

async function waitForNotice(page, pattern) {
  const notice = page.locator('#notice');
  await notice.waitFor({ state: 'visible', timeout: 10000 });
  const text = (await notice.textContent()) || '';
  assert.match(text, pattern, `Expected notice matching ${pattern}, got: ${text}`);
  return text;
}

async function gotoAuthPage(page, baseUrl) {
  await withExpectedHttpErrors(page, async () => {
    const initState = page
      .waitForResponse(res => res.url().endsWith('/api') && res.status() === 401, { timeout: 5000 })
      .catch(() => null);
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.locator('#authForm').waitFor({ state: 'visible' });
    await initState;
    await page.waitForTimeout(50);
  });
}

async function registerUser(page, baseUrl, username, password) {
  await gotoAuthPage(page, baseUrl);

  await page.click('#authToggle');
  await assert.equal((await page.textContent('#authTitle')).trim(), 'Tạo tài khoản');
  await page.fill('#username', username);
  await page.fill('#password', password);
  await page.click('#authSubmit');
  await page.locator('#header').waitFor({ state: 'visible', timeout: 10000 });

  // Without a profile, UI prioritizes measurement CTA.
  const measureBtn = page.locator('button[data-action="measure"].primary');
  await measureBtn.waitFor({ state: 'visible', timeout: 10000 });
  assert.equal((await measureBtn.textContent()).trim(), 'Tạo hồ sơ âm');
  assert.match((await page.textContent('#account')) || '', new RegExp(username));
}

async function checkMeasureViewMobile(page) {
  const prevViewport = page.viewportSize() || { width: 1366, height: 768 };
  const mobile = { width: 390, height: 844 };
  await page.setViewportSize(mobile);
  try {
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const report = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      const buttons = Array.from(document.querySelectorAll('#view button')).map(btn => {
        const r = btn.getBoundingClientRect();
        return {
          text: (btn.textContent || '').trim(),
          width: r.width,
          height: r.height,
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom
        };
      });
      return {
        overflow,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        buttons
      };
    });
    assert.equal(
      report.overflow,
      false,
      `measureView @ 390x844: horizontal overflow (${report.scrollWidth} > ${report.innerWidth})`
    );
    for (const label of ['Nghe to', 'Nghe vừa', 'Nghe nhỏ', 'Không nghe', 'Nghe lại', 'Dừng ngay']) {
      const btn = report.buttons.find(b => b.text.includes(label));
      assert.ok(btn, `measureView @ 390x844: missing button "${label}"`);
      assert.ok(btn.width >= 24 && btn.height >= 24, `measureView "${label}" target < 24px (${Math.round(btn.width)}x${Math.round(btn.height)})`);
      assert.ok(
        btn.left >= -1 && btn.right <= report.innerWidth + 1,
        `measureView "${label}" horizontally clipped at 390x844: ${JSON.stringify(btn)}`
      );
    }
  } finally {
    await page.setViewportSize(prevViewport);
  }
}

async function runMeasure22(page, decideHeard, { expectError = false, checkMobileLayout = false } = {}) {
  await page.locator('button[data-action="measure"]').first().click();
  await page.locator('#dialog[open]').waitFor({ state: 'visible' });
  await page.evaluate(() => {
    window.__sonaLastHz = 0;
  });
  await page.click('#dialog button[data-action="begin"]');

  for (let turn = 1; turn <= 22; turn++) {
    await page.waitForFunction(
      n => {
        const num = document.querySelector('#view .big-number')?.textContent?.trim();
        const prompt = document.querySelector('#turnPrompt')?.textContent?.trim();
        const ansBtn = document.querySelector('[data-action="answer"][data-value="2"]');
        return num === `Lượt ${n} / 22` && prompt === 'Bạn nghe thấy âm vừa rồi ở mức nào?' && ansBtn && !ansBtn.disabled;
      },
      turn,
      { timeout: 10000 }
    );

    if (checkMobileLayout && turn === 1) {
      await checkMeasureViewMobile(page);
      const beforeReplayHz = await page.evaluate(() => window.__sonaLastHz);
      await page.evaluate(() => {
        window.__sonaLastHz = -1;
      });
      await page.click('[data-action="replay"]');
      await page.waitForFunction(
        () => {
          const num = document.querySelector('#view .big-number')?.textContent?.trim();
          const replayBtn = document.querySelector('[data-action="replay"]');
          return num === 'Lượt 1 / 22' && replayBtn && !replayBtn.disabled && replayBtn.textContent.includes('(2)');
        },
        null,
        { timeout: 10000 }
      );
      const afterReplayHz = await page.evaluate(() => window.__sonaLastHz);
      assert.equal(afterReplayHz, beforeReplayHz === 0 ? -1 : beforeReplayHz, 'Replay must replay the same turn tone');
      await page.evaluate(hz => {
        window.__sonaLastHz = hz;
      }, beforeReplayHz);
    }

    const viewText = (await page.textContent('#view')) || '';
    assert.doesNotMatch(
      viewText,
      /\b(800|1200|1800|2400)\b/,
      `DOM leaked tone frequency during measurement turn ${turn}: ${viewText}`
    );

    const hz = await page.evaluate(() => window.__sonaLastHz);
    const raw = decideHeard(hz, turn);
    const level = typeof raw === 'number' ? raw : raw ? 2 : 0;
    await page.evaluate(() => {
      window.__sonaLastHz = 0;
    });
    const clickAnswer = () => page.click(`[data-action="answer"][data-value="${level}"]`);
    if (turn === 22 && expectError) {
      await withExpectedHttpErrors(page, async () => {
        await clickAnswer();
        await waitForNotice(page, /Bạn đánh dấu cả hai lượt im lặng/);
      });
    } else {
      await clickAnswer();
    }
  }

  if (!expectError) {
    await waitForNotice(page, /Đã lưu hồ sơ\. Chia sẻ với phòng đang tắt\./);
  }
}

async function getProfileScores(page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('#view .score')).map(row => ({
      hz: row.querySelector('span')?.textContent?.trim(),
      score: row.querySelector('strong')?.textContent?.trim()
    }))
  );
}

async function setShare(page, enabled) {
  await page.click('#nav button[data-action="profile"]');
  const checkbox = page.locator('#share');
  await checkbox.waitFor({ state: 'visible' });
  if ((await checkbox.isChecked()) !== enabled) {
    await checkbox.click();
    await page.waitForFunction(
      want => {
        const el = document.querySelector('#share');
        return el && !el.disabled && el.checked === want;
      },
      enabled,
      { timeout: 10000 }
    );
  }
}

function futureTimeHHMM(addHours = 2) {
  const d = new Date(Date.now() + addHours * 3600 * 1000);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

async function checkAccessibilityAndLayout(page, label, viewport, { checkHeader = true } = {}) {
  await page.setViewportSize(viewport);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

  const report = await page.evaluate(wantHeader => {
    const visible = el => {
      if (!el) return false;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };

    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const main = Array.from(document.querySelectorAll('main')).some(visible);
    const header = Array.from(document.querySelectorAll('header')).some(visible);
    const nav = Array.from(document.querySelectorAll('nav')).some(visible);
    const visibleH1Count = Array.from(document.querySelectorAll('h1')).filter(visible).length;

    const unlabeledInputs = [];
    for (const input of document.querySelectorAll('input, select, textarea')) {
      if (!visible(input)) continue;
      const hasLabel =
        (input.labels && input.labels.length > 0) ||
        Boolean(input.getAttribute('aria-label')?.trim()) ||
        Boolean(input.getAttribute('aria-labelledby')?.trim());
      if (!hasLabel) unlabeledInputs.push(input.outerHTML.slice(0, 80));
    }

    const unnamedButtons = [];
    const smallTargets = [];
    const clippedTargets = [];
    for (const btn of document.querySelectorAll('button')) {
      if (!visible(btn)) continue;
      const name =
        btn.textContent?.trim() ||
        btn.getAttribute('aria-label')?.trim() ||
        btn.getAttribute('aria-labelledby')?.trim();
      if (!name) unnamedButtons.push(btn.outerHTML.slice(0, 80));
      const r = btn.getBoundingClientRect();
      if (r.width < 24 || r.height < 24) {
        smallTargets.push(`${name || 'button'}(${Math.round(r.width)}x${Math.round(r.height)})`);
      }
      if (r.left < -1 || r.right > window.innerWidth + 1) {
        clippedTargets.push(`${name || 'button'}(left=${Math.round(r.left)},right=${Math.round(r.right)})`);
      }
    }

    return {
      overflow,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      landmarks: { main, header, nav, visibleH1Count, wantHeader },
      unlabeledInputs,
      unnamedButtons,
      smallTargets,
      clippedTargets
    };
  }, checkHeader);

  assert.equal(
    report.overflow,
    false,
    `${label} @ ${viewport.width}x${viewport.height}: horizontal overflow (${report.scrollWidth} > ${report.innerWidth})`
  );
  assert.equal(
    report.landmarks.visibleH1Count,
    1,
    `${label}: expected exactly 1 visible <h1>, found ${report.landmarks.visibleH1Count}`
  );
  if (checkHeader) {
    assert.equal(report.landmarks.main, true, `${label}: missing visible <main>`);
    assert.equal(report.landmarks.header, true, `${label}: missing visible <header>`);
    assert.equal(report.landmarks.nav, true, `${label}: missing visible <nav>`);
  }
  assert.deepEqual(report.unlabeledInputs, [], `${label}: unlabeled inputs`);
  assert.deepEqual(report.unnamedButtons, [], `${label}: unnamed buttons`);
  assert.deepEqual(report.smallTargets, [], `${label} @ ${viewport.width}x${viewport.height}: targets < 24px`);
  assert.deepEqual(report.clippedTargets, [], `${label} @ ${viewport.width}x${viewport.height}: clipped buttons`);
}

async function run() {
  const { create } = await import(pathToFileURL(path.join(appDir, 'server.mjs')).href);
  const server = create(':memory:');
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  let browser;
  const contexts = [];
  const results = [];

  const step = async (name, fn) => {
    await fn();
    results.push(`PASS: ${name}`);
    console.log(`PASS: ${name}`);
  };

  try {
    console.log('[E2E] Chạy Chrome thật với --mute-audio (tắt tiếng tự động; tách biệt kiểm thử âm vật lý).');
    console.log(`[E2E] Thư mục ứng dụng: ${appDir}`);
    browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });

    const suffix = crypto.randomBytes(2).toString('hex');
    const password = `SonaTest_${suffix}_2026!`;
    const users = {
      an: `an_${suffix}`,
      binh: `binh_${suffix}`,
      chi: `chi_${suffix}`,
      dung: `dung_${suffix}`
    };

    const an = await createUserContext(browser, 'an');
    const binh = await createUserContext(browser, 'binh');
    const chi = await createUserContext(browser, 'chi');
    const dung = await createUserContext(browser, 'dung');
    contexts.push(an.context, binh.context, chi.context, dung.context);

    await step('1. Đăng ký 4 tài khoản tách cookie & ưu tiên CTA đo khi thiếu hồ sơ', async () => {
      await registerUser(an.page, baseUrl, users.an, password);
      await registerUser(binh.page, baseUrl, users.binh, password);
      await registerUser(chi.page, baseUrl, users.chi, password);
      await registerUser(dung.page, baseUrl, users.dung, password);
    });

    await step('2. Đo 22 lượt qua UI, chặn 2 lượt im lặng giữ hồ sơ cũ & đo lại tắt chia sẻ', async () => {
      // an đo lần đầu: đạt 800 Hz (5/5) & 1200 Hz (5/5), mặc định 800 Hz; kiểm responsive measureView 390x844.
      await runMeasure22(an.page, hz => hz === 800 || hz === 1200, { checkMobileLayout: true });
      assert.deepEqual(await getProfileScores(an.page), [
        { hz: '800 Hz', score: '5/5' },
        { hz: '1200 Hz', score: '5/5' },
        { hz: '1800 Hz', score: '0/5' },
        { hz: '2400 Hz', score: '0/5' }
      ]);
      assert.equal(await an.page.locator('#toneForm select[name="hz"]').inputValue(), '800');

      // Bật chia sẻ, đo lại đánh dấu cả 2 lượt im lặng -> báo lỗi, giữ nguyên hồ sơ 800 Hz & share.
      await setShare(an.page, true);
      assert.equal(await an.page.locator('#share').isChecked(), true);
      await runMeasure22(an.page, hz => hz === 0 || hz === 1800, { expectError: true });
      assert.equal(await an.page.locator('#toneForm select[name="hz"]').inputValue(), '800');
      assert.deepEqual(await getProfileScores(an.page), [
        { hz: '800 Hz', score: '5/5' },
        { hz: '1200 Hz', score: '5/5' },
        { hz: '1800 Hz', score: '0/5' },
        { hz: '2400 Hz', score: '0/5' }
      ]);
      assert.equal(await an.page.locator('#share').isChecked(), true);

      // Đo lại hợp lệ -> cập nhật hồ sơ, giữ 800 Hz & tự động tắt chia sẻ.
      await runMeasure22(an.page, hz => hz === 800 || hz === 1200);
      assert.equal(await an.page.locator('#toneForm select[name="hz"]').inputValue(), '800');
      assert.equal(await an.page.locator('#share').isChecked(), false);

      // binh, chi, dung đo song song: nghe 800 & 1800 (5/5), không nghe 1200 (0/5).
      await Promise.all(
        [binh.page, chi.page, dung.page].map(p => runMeasure22(p, hz => hz === 800 || hz === 1800))
      );
      for (const p of [binh.page, chi.page, dung.page]) {
        assert.equal(await p.locator('#share').isChecked(), false);
      }
    });

    await step('3. Mời, từ chối, tham gia, thiếu consent & đủ 3 bạn chia sẻ', async () => {
      await an.page.click('#nav button[data-action="rooms"]');
      await an.page.click('button[data-action="create"]');
      await an.page.fill('#createForm input[name="value"]', 'Phòng 402');
      await an.page.click('#createForm button[type="submit"]');
      await an.page.locator('button[data-action="invite"]').waitFor({ state: 'visible' });

      const invite = async target => {
        await an.page.click('button[data-action="invite"]');
        await an.page.fill('#inviteForm input[name="value"]', target);
        await an.page.click('#inviteForm button[type="submit"]');
        await an.page.locator('#dialog').waitFor({ state: 'hidden' });
      };
      await invite(users.binh);
      await invite(users.chi);
      await invite(users.dung);

      // dung từ chối lời mời -> không có trong phòng.
      await dung.page.reload({ waitUntil: 'domcontentloaded' });
      await dung.page.locator('#account button[data-action="invites"]').waitFor({ state: 'visible' });
      await dung.page.click('#account button[data-action="invites"]');
      await dung.page.locator('#dialog button[data-action="decline"]').click();
      await dung.page.locator('#dialog').waitFor({ state: 'hidden' });
      await dung.page.click('#nav button[data-action="rooms"]');
      assert.doesNotMatch((await dung.page.textContent('#view')) || '', /Phòng 402/);

      // an mời lại dung; binh, chi, dung lần lượt tham gia.
      await invite(users.dung);
      for (const peer of [binh.page, chi.page, dung.page]) {
        await peer.reload({ waitUntil: 'domcontentloaded' });
        await peer.locator('#account button[data-action="invites"]').waitFor({ state: 'visible' });
        await peer.click('#account button[data-action="invites"]');
        await peer.locator('#dialog button[data-action="accept"]').click();
        await peer.locator('#dialog').waitFor({ state: 'hidden' });
        await peer.waitForFunction(
          () => document.querySelector('#view')?.textContent?.includes('Phòng 402'),
          null,
          { timeout: 10000 }
        );
      }

      // Thiếu consent: chưa bạn nào bật #share -> Chưa đủ hồ sơ đã chia sẻ, không có Dùng lần này.
      await an.page.reload({ waitUntil: 'domcontentloaded' });
      await an.page.locator('#roomSelect').waitFor({ state: 'visible' });
      const incompleteText = (await an.page.textContent('#view')) || '';
      assert.match(incompleteText, /Chưa đủ hồ sơ đã chia sẻ\./);
      assert.equal(await an.page.locator('button[data-action="once"]').count(), 0);
      assert.doesNotMatch(incompleteText, /\b(5\/5|0\/5|15\/15)\b/);

      // Đủ 3 bạn đồng ý chia sẻ -> gợi ý 1200 Hz, không lộ điểm hay tổng điểm bạn cùng phòng.
      await Promise.all([setShare(binh.page, true), setShare(chi.page, true), setShare(dung.page, true)]);

      const stateRespPromise = an.page.waitForResponse(
        res => res.url().endsWith('/api') && res.request().postData()?.includes('"state"')
      );
      await an.page.reload({ waitUntil: 'domcontentloaded' });
      const stateJson = await (await stateRespPromise).json();
      const room402 = stateJson.rooms.find(r => r.title === 'Phòng 402');
      assert.equal(room402.coverage, 3);
      assert.equal(room402.recommendationStatus, 'suggest');
      assert.equal(room402.recommendation, 1200);
      assert.deepEqual(
        Object.keys(room402).sort(),
        ['coverage', 'id', 'owner', 'pending', 'people', 'recommendation', 'recommendationStatus', 'rev', 'title', 'trial']
      );

      await an.page.locator('button[data-action="once"]').waitFor({ state: 'visible' });
      const adviceText = (await an.page.textContent('#view')) || '';
      assert.match(adviceText, /1200 Hz/);
      assert.doesNotMatch(adviceText, /\b(5\/5|0\/5|15\/15)\b/);
    });

    await step('4. Dùng lần này (1200 Hz) giữ mặc định 800 Hz & đổi phòng xóa once', async () => {
      // Tạo thêm Phòng 403 (1 mình).
      await an.page.click('#nav button[data-action="rooms"]');
      await an.page.click('button[data-action="create"]');
      await an.page.fill('#createForm input[name="value"]', 'Phòng 403');
      await an.page.click('#createForm button[type="submit"]');
      await an.page.waitForFunction(
        () => document.querySelector('#view')?.textContent?.includes('Phòng 403'),
        null,
        { timeout: 10000 }
      );

      // Về Báo thức, chọn Phòng 402 qua #roomSelect -> bấm Dùng lần này.
      await an.page.click('#nav button[data-action="alarm"]');
      const roomOptions = await an.page.locator('#roomSelect option').evaluateAll(opts =>
        opts.map(o => ({ value: o.value, label: o.textContent.trim() }))
      );
      const id402 = roomOptions.find(o => o.label === 'Phòng 402').value;
      const id403 = roomOptions.find(o => o.label === 'Phòng 403').value;

      await an.page.selectOption('#roomSelect', id402);
      await an.page.locator('button[data-action="once"]').click();
      assert.match((await an.page.locator('#view .panel').first().textContent()) || '', /1200 Hz/);
      assert.equal(await an.page.locator('button[data-action="once"]').isDisabled(), true);

      // Kiểm tra hồ sơ vẫn giữ mặc định 800 Hz.
      await an.page.click('#nav button[data-action="profile"]');
      assert.equal(await an.page.locator('#toneForm select[name="hz"]').inputValue(), '800');
      await an.page.click('#nav button[data-action="alarm"]');
      assert.match((await an.page.locator('#view .panel').first().textContent()) || '', /1200 Hz/);

      // Đổi sang Phòng 403 -> xóa once, hiện cần ít nhất 3 bạn cùng phòng.
      await an.page.selectOption('#roomSelect', id403);
      assert.match((await an.page.locator('#view .panel').first().textContent()) || '', /800 Hz/);
      assert.match((await an.page.textContent('#view')) || '', /Cần ít nhất 3 bạn cùng phòng để so sánh\./);
      assert.equal(await an.page.locator('button[data-action="once"]').count(), 0);

      // Chuyển lại Phòng 402 -> còn gợi ý 1200 Hz, hồ sơ không đổi (mặc định vẫn 800 Hz).
      await an.page.selectOption('#roomSelect', id402);
      await an.page.locator('button[data-action="once"]').waitFor({ state: 'visible' });
      assert.match((await an.page.locator('#view .panel').first().textContent()) || '', /800 Hz/);
      assert.match((await an.page.locator('#view .panel').nth(1).textContent()) || '', /1200 Hz/);
    });

    await step('5. Hẹn 5 giây, đồng bộ hai tab, dừng Đã nghe, hủy chéo tab & reload tắt âm', async () => {
      const anPage2 = await an.context.newPage();
      attachErrorListeners(anPage2, 'an-tab2');
      await anPage2.goto(baseUrl, { waitUntil: 'domcontentloaded' });
      await anPage2.locator('#view').waitFor({ state: 'visible' });

      // Tab 1: Dùng lần này (1200 Hz) + Thử loa + Bật âm lần này + Thử sau 5 giây.
      await an.page.locator('button[data-action="once"]').click();
      assert.match((await an.page.locator('#view .panel').first().textContent()) || '', /1200 Hz/);
      await an.page.click('button[data-action="speaker"]');
      await an.page.waitForFunction(() => !document.querySelector('#sound')?.disabled, null, { timeout: 5000 });
      await an.page.check('#sound');
      await an.page.click('button[data-action="fast"]');

      await an.page.locator('button[data-action="cancel"]').waitFor({ state: 'visible' });
      assert.match((await an.page.textContent('#view')) || '', /Đã hẹn trên phiên này/);
      assert.match((await an.page.textContent('#view')) || '', /1200 Hz/);
      assert.match((await an.page.textContent('#view')) || '', /Đã bật âm cho lần này/);

      // Tab 2 tự đồng bộ trạng thái đã hẹn.
      await anPage2.locator('button[data-action="cancel"]').waitFor({ state: 'visible', timeout: 8000 });
      assert.match((await anPage2.textContent('#view')) || '', /Đã hẹn trên phiên này/);

      // Chờ chuông reo trên tab 1 -> bấm Đã nghe.
      await an.page.locator('button[data-action="ack"]').waitFor({ state: 'visible', timeout: 12000 });
      assert.match((await an.page.textContent('#view')) || '', /1200 Hz/);
      await an.page.click('button[data-action="ack"]');
      await an.page.waitForFunction(
        () => document.querySelector('#view')?.textContent?.includes('Đã ghi nhận phản hồi.'),
        null,
        { timeout: 10000 }
      );

      // Hủy giữa hai tab: tab 1 đặt báo thức tương lai, tab 2 hủy -> tab 1 đồng bộ Đã hủy báo thức.
      await an.page.fill('#time', futureTimeHHMM(2));
      await an.page.click('button[data-action="arm"]');
      await anPage2.locator('button[data-action="cancel"]').waitFor({ state: 'visible', timeout: 8000 });
      await anPage2.click('button[data-action="cancel"]');
      await an.page.waitForFunction(
        () => document.querySelector('#view')?.textContent?.includes('Đã hủy báo thức.'),
        null,
        { timeout: 8000 }
      );

      // Reload: bật Thử loa + tích #sound + Đặt báo thức -> reload -> chỉ hiện trên màn hình.
      await an.page.fill('#time', futureTimeHHMM(2));
      await an.page.click('button[data-action="speaker"]');
      await an.page.waitForFunction(() => !document.querySelector('#sound')?.disabled, null, { timeout: 5000 });
      await an.page.check('#sound');
      await an.page.click('button[data-action="arm"]');
      await an.page.locator('button[data-action="cancel"]').waitFor({ state: 'visible' });
      assert.match((await an.page.textContent('#view')) || '', /Đã bật âm cho lần này/);

      await an.page.reload({ waitUntil: 'domcontentloaded' });
      await an.page.locator('button[data-action="cancel"]').waitFor({ state: 'visible' });
      const reloadedText = (await an.page.textContent('#view')) || '';
      assert.match(reloadedText, /Chỉ hiện trên màn hình/);
      assert.doesNotMatch(reloadedText, /Đã bật âm cho lần này/);

      // Kiểm responsive & nút Hủy báo thức nằm trong viewport trên cả mobile và desktop.
      for (const vp of [
        { width: 390, height: 844 },
        { width: 1366, height: 768 }
      ]) {
        await checkAccessibilityAndLayout(an.page, 'alarm-armed', vp);
        const box = await an.page.locator('button[data-action="cancel"]').boundingBox();
        assert.ok(box && box.y >= 0 && box.y + box.height <= vp.height, `cancel button outside viewport ${vp.width}x${vp.height}`);
      }

      await an.page.click('button[data-action="cancel"]');
      await an.page.waitForFunction(
        () => document.querySelector('#view')?.textContent?.includes('Đã hủy báo thức.'),
        null,
        { timeout: 8000 }
      );
      await anPage2.close();
    });

    await step('6. Loa bị chặn (AudioContext.resume reject) báo lỗi & giữ #sound disabled', async () => {
      const blocked = await createUserContext(browser, 'blocked', BLOCK_AUDIO_INIT_SCRIPT);
      contexts.push(blocked.context);
      await gotoAuthPage(blocked.page, baseUrl);

      await blocked.page.fill('#username', users.an);
      await blocked.page.fill('#password', password);
      await blocked.page.click('#authSubmit');
      await blocked.page.locator('button[data-action="speaker"]').waitFor({ state: 'visible' });

      await blocked.page.click('button[data-action="speaker"]');
      await waitForNotice(blocked.page, /Không bật được loa/);
      assert.equal(await blocked.page.locator('#sound').isDisabled(), true);
      assert.equal(await blocked.page.locator('#sound').isChecked(), false);
      await blocked.context.close();
    });

    await step('7. Bàn phím (Tab, Enter, Escape modal Hướng dẫn) & cấu trúc A11y', async () => {
      await an.page.setViewportSize({ width: 1366, height: 768 });
      await an.page.click('#nav button[data-action="alarm"]');

      // Tab navigation moves focus across interactive elements.
      const focusedTags = new Set();
      await an.page.locator('#header button').first().focus();
      for (let i = 0; i < 6; i++) {
        await an.page.keyboard.press('Tab');
        focusedTags.add(await an.page.evaluate(() => document.activeElement?.tagName));
      }
      assert.equal(focusedTags.has('BUTTON') || focusedTags.has('INPUT') || focusedTags.has('SELECT'), true);

      // Focus Hướng dẫn, press Enter to open modal, press Escape to close.
      await an.page.locator('#footer button[data-action="help"]').focus();
      await an.page.keyboard.press('Enter');
      await an.page.locator('#dialog[open]').waitFor({ state: 'visible' });
      assert.match((await an.page.textContent('#dialog')) || '', /Hướng dẫn/);
      await an.page.keyboard.press('Escape');
      await an.page.locator('#dialog').waitFor({ state: 'hidden' });
    });

    await step('8. Responsive 390x844 & 1366x768 (không tràn ngang, target >= 24px, nhãn & landmark)', async () => {
      for (const viewport of [
        { width: 390, height: 844 },
        { width: 1366, height: 768 }
      ]) {
        for (const tab of ['alarm', 'profile', 'rooms']) {
          await an.page.click(`#nav button[data-action="${tab}"]`);
          await checkAccessibilityAndLayout(an.page, tab, viewport);
        }
      }

      // Kiểm tra thêm màn auth ở cả 2 viewport trên context chưa đăng nhập.
      const guest = await createUserContext(browser, 'guest', null);
      contexts.push(guest.context);
      await gotoAuthPage(guest.page, baseUrl);
      for (const viewport of [
        { width: 390, height: 844 },
        { width: 1366, height: 768 }
      ]) {
        await checkAccessibilityAndLayout(guest.page, 'auth', viewport, { checkHeader: false });
      }
      await guest.context.close();
    });

    assert.deepEqual(pageErrors, [], `Unexpected pageerror: ${pageErrors.join('; ')}`);
    assert.deepEqual(consoleErrors, [], `Unexpected console.error: ${consoleErrors.join('; ')}`);
    console.log(`\nTỔNG KẾT E2E: ${results.length}/${results.length} PASS (0 pageerror, 0 console.error bất ngờ).`);
  } finally {
    await Promise.all(contexts.map(c => c.close().catch(() => {})));
    if (browser) await browser.close().catch(() => {});
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(err => {
  console.error('FAIL:', err.stack || err.message);
  process.exit(1);
});
