// Run only against a new temporary local database with synthetic accounts.
const assert = require('node:assert/strict'),
  path = require('node:path'),
  fs = require('node:fs'),
  os = require('node:os');
const { spawn, execFileSync } = require('node:child_process'),
  { once } = require('node:events'),
  { randomUUID } = require('node:crypto');
const cwd = path.resolve(process.argv[2]),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'speed-family-')),
  password = randomUUID(),
  port = 31000 + Math.floor(Math.random() * 5500),
  url = 'http://127.0.0.1:' + port;
const env = { ...process.env, PA_DATA: dir, PORT: String(port), PA_PROCESS: '1', PA_ORIGIN: url };
const manage = (...args) =>
  execFileSync(process.execPath, ['manage.cjs', ...args], { input: password, env, cwd });
(async () => {
  let server, browser;
  try {
    const baseline = process.argv[3] === '--compare-v1.4.11';
    let args = ['server.cjs'];
    if (baseline) {
      // Emulate the old gateway's gzip in the local process only. No files are edited.
      const source = fs.readFileSync(path.join(cwd, 'server.cjs'), 'utf8');
      assert(!source.includes("require('./loading.cjs')"));
      assert(source.includes("if (course === 'bp-i04') return bandResponse"));
      const simulated = source
        .replace(
          'const oldPress =',
          "for (const {entry} of Object.values(catalog)) if (entry !== 'U1-2.html') compressed.set('/'+entry,gzipSync(assets.get('/'+entry),{level:5})); const oldPress =",
        )
        .replace(
          "if (course === 'bp-i04') return bandResponse",
          "if (course && course!=='robot-kitchen' && !(course==='bp-i03' && ops.offering(course).version==='V0.2.0')) return bandResponse",
        );
      args = ['-e', 'const __dirname=process.cwd();' + simulated];
    }
    manage('init');
    manage('create-admin', 'reviewer');
    server = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] });
    await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'exit').then(() => {
        throw Error('start');
      }),
    ]);
    const auth = { origin: url, 'content-type': 'application/json' };
    async function request(route, data) {
      const res = await fetch(url + route, { method: 'POST', headers: auth, body: JSON.stringify(data) });
      assert.equal(res.status, 200, route);
      if (res.headers.has('set-cookie'))
        auth.cookie = res.headers
          .getSetCookie()
          .map((v) => v.split(';')[0])
          .join('; ');
      return res.json();
    }
    auth['X-PA-Tab'] = (await request('/op/login', { name: 'reviewer', password, portal: 'parent' })).tag;
    const { code } = await request('/api/admin', { action: 'invite' });
    await request('/api/signup', {
      code,
      relation: '妈妈',
      adult: { name: 'testParent', nickname: '样例', avatar: 1, password },
      child: { nickname: '小鹿', gender: 'boy', avatar: 3, sharing: false },
    });
    browser = await require(process.env.PWAY || 'playwright').chromium.launch({
      executablePath: process.env.CHROME,
    });
    const errors = [];
    const learn = async (who = '小鹿') => {
      const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      p.on('pageerror', (err) => errors.push(err.message));
      p.setDefaultTimeout(8000);
      await p.addInitScript(() => {
        if (!location.pathname.endsWith('index.html')) return;

        window.addEventListener(
          'click',
          () => {
            sessionStorage.removeItem('openingMs');
            const t = performance.now();
            const obs = new MutationObserver(() => {
              const note = document.querySelector('#pa-opening,#openingBand');
              if (note && note.getBoundingClientRect().width) {
                sessionStorage.openingMs = performance.now() - t;
                obs.disconnect();
              }
            });
            obs.observe(document.body, { childList: true });
          },
          { capture: true, once: true },
        );
      });
      await p.goto(url + '/login.html');
      await p.fill('#name', 'testParent');
      await p.fill('#password', password);
      await p.click('button');
      await Promise.race([p.waitForSelector('#summary'), p.waitForSelector('#chooser .kid')]);
      if (await p.locator('#chooser .kid').first().isVisible())
        await p.locator('#chooser .kid').filter({ hasText: who }).first().click();
      await p.waitForSelector('#summary');
      await p.waitForSelector('[data-href="bp-i04.html"]');
      assert.equal(await p.locator('#list .game').count(), Object.keys(catalog).length);
      return p;
    };
    const catalog = require(path.join(cwd, 'catalog.json'));
    const p = await learn();
    const dev = await p.context().newCDPSession(p);
    await dev.send('Network.enable');
    const limit = (s) =>
      dev.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: s ? 80 : 0,
        downloadThroughput: s ? s * 125000 : -1,
        uploadThroughput: s ? 500000 : -1,
      });
    const series = [],
      violations = [];
    const courses = Object.entries(catalog).filter(([id]) => id !== 'robot-kitchen');
    p.setDefaultTimeout(16000);
    if (process.argv[3] === '--audio-test') {
      await testDance(p, url, catalog, request);
      assert.deepEqual(errors, []);
      return;
    }
    const results = [];
    p.on('response', (res) => {
      if (res.url().includes('/course-media/')) results.push([res.url(), res.status()]);
    });
    async function enter(c) {
      const card = p.locator('[data-href="' + c.entry + '"]');
      await card.waitFor();
      const start = Date.now();
      await card.click({ noWaitAfter: true });
      await p.waitForURL('**/' + c.entry + '*', { waitUntil: 'commit' });
      await p.waitForSelector('html.ready #mapPage');
      const first = Object.keys(c.awards)[0];
      const link = p.locator('#mapPage a[href="#' + first + '"]').first();
      await link.waitFor();
      if (await p.locator('.name-cast[open]').count()) await p.click('.name-cast .primary');
      const ready = Date.now() - start;
      const feedback = await p.evaluate(() => Number(sessionStorage.openingMs || 'Infinity'));
      return { start, link, ready, feedback };
    }
    for (const speed of [10, 10, 10, 3, 3, 3]) {
      for (const [id, c] of courses) {
        await dev.send('Network.clearBrowserCache');
        await limit(speed);
        const cursor = results.length;
        const { start, link, ready, feedback } = await enter(c);
        const mp3 = results.slice(cursor).filter(([url]) => url.endsWith('.json'));
        assert.equal(mp3.length, 0, 'map fetched audio');
        let task = null,
          complete = null;
        if (series.filter((x) => x.id === id && x.speed === speed).length === 2) {
          await link.click();
          await p.waitForSelector('#taskPage #startCode');
          task = Date.now() - start;
        } else {
          await p.waitForFunction(() =>
            Array.from(document.images).every((im) => im.complete && im.naturalWidth),
          );
          complete = Date.now() - start;
        }
        const encoded = await p.evaluate(() => performance.getEntriesByType('navigation')[0].encodedBodySize);
        const row = { id, speed, feedback, ready, complete, task, encoded };
        series.push(row);
        console.log(JSON.stringify(row));
        await limit(0);
        await p.goto(url + '/index.html');
        await p.waitForSelector('#summary');
      }
    }
    if (baseline) return;
    for (const [id] of courses)
      for (const speed of [10, 3]) {
        const samples = series.filter((x) => x.id === id && x.speed === speed);
        const median = samples.map((x) => x.ready).sort((a, b) => a - b)[1];
        const delay = Math.max(...samples.map((x) => x.feedback));
        if (median > (speed === 10 ? 1500 : 3000) || delay > 300)
          violations.push({ id, speed, median, delay });
      }
    await testDance(p, url, catalog, request);
    assert.deepEqual(errors, []);
    assert.deepEqual(violations, [], 'loading budget exceeded');
    console.log('PASS opening, cold maps, first tasks, authorization and retry');
    console.log('SUITE_VERIFIED course-loading');
  } finally {
    await browser?.close();
    if (server && server.exitCode === null) {
      server.kill();
      await once(server, 'exit');
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

async function testDance(p, url, catalog, request) {
  const entry = url + '/bp-i02.html';
  const audio = '**/course-media/bp-i02/*.json';
  const getMusic = (r) => r.url().includes('/course-media/bp-i02/') && r.url().endsWith('.json');
  const heard = [];
  p.on('console', (msg) => {
    if (msg.text().startsWith('beat:')) heard.push(msg.text());
  });
  await p.addInitScript(() =>
    document.addEventListener('lesson-sound', (e) => {
      if (e.detail.name.startsWith('dance')) console.log('beat:' + e.detail.name);
    }),
  );
  await p.route(audio, (r) => r.abort(), { times: 1 });
  await p.goto(entry + '#entrance/code');
  await p.waitForSelector('html.ready #btnRun');
  if (await p.locator('.name-cast[open]').count()) await p.click('.name-cast .primary');
  await p.waitForSelector('.pa-media-status button');
  const [retry] = await Promise.all([p.waitForResponse(getMusic), p.click('.pa-media-status button')]);
  const media = retry.url();
  await p.waitForSelector('.pa-media-status', { state: 'detached' });
  assert.equal((await fetch(media, { redirect: 'manual' })).status, 303);
  const first = await p.request.get(media);
  assert.equal(first.status(), 200);
  const headers = { 'if-none-match': first.headers().etag };
  assert.equal((await p.request.get(media, { headers })).status(), 304);
  await p.unrouteAll({ behavior: 'wait' });
  const ids = Object.keys(catalog['bp-i02'].awards);
  // Switching away while a step is queued must cancel both the download and playback.
  await p.route(
    audio,
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await route.continue().catch(() => {});
    },
    { times: 1 },
  );
  const loading = p.waitForRequest(getMusic);
  await p.evaluate(() => {
    location.hash = 'filling/code';
  });
  const pending = await loading;
  await p.waitForSelector('.pa-media-status');
  await p.click('#btnStep');
  await p.evaluate(() => {
    location.hash = 'map';
  });
  await p.waitForSelector('#mapPage');
  await p.unrouteAll({ behavior: 'wait' });
  await p.waitForTimeout(300);
  assert(pending.failure(), 'aborted on leaving the level');
  assert.deepEqual(heard, []);
  console.log('PASS cancelled queued step on exit');
  for (const [i, id] of ids.entries()) {
    const response = p.waitForResponse(getMusic);
    await p.goto(entry + '?trial=' + i + '#' + id + '/code', { waitUntil: 'commit' });
    const r = await response;
    assert.equal(r.status(), 200);
    await p.waitForSelector('#btnStep');
    await p.waitForSelector('.pa-media-status', { state: 'detached' });
    const group = await r.json();
    const declared = require(path.join(cwd, 'loading.json'))['bp-i02'].audio[id];
    assert.deepEqual(Object.keys(group).sort(), declared.slice().sort());
    for (const [key, value] of Object.entries(group)) {
      assert.equal(
        require('node:crypto').createHash('sha256').update(Buffer.from(value, 'base64')).digest('hex'),
        key,
      );
    }
  }
  await p.route(
    audio,
    async (r) => {
      await new Promise((res) => setTimeout(res, 1300));
      await r.continue();
    },
    { times: 1 },
  );
  await p.goto(entry + '?beat=1#entrance/code', { waitUntil: 'commit' });
  await p.waitForSelector('#ws .blocklyBlockCanvas .dance_clap');
  const sound = p.locator('.sound-toggle:visible').first();
  await sound.click();
  assert.equal(await sound.getAttribute('title'), '音效已静音');
  await sound.click();
  assert.equal(await sound.getAttribute('title'), '音效已开启');
  console.log('PASS mute and restore');
  const box = (k) =>
    p
      .locator('#ws .blocklyBlockCanvas > .dance_start' + (k ? ' .dance_' + k : '') + ' > .blocklyPath')
      .boundingBox();
  const r = await box('clap'),
    d = await box('');
  await p.mouse.move(r.x + 18, r.y + 17);
  await p.mouse.down();
  await p.mouse.move(r.x + 90, r.y + 52, { steps: 10 });
  await p.mouse.move(d.x + 18, d.y + d.height + 8, { steps: 20 });
  await p.mouse.up();
  await p.waitForTimeout(180);
  heard.length = 0;
  await p.click('#btnRun');
  await p.waitForSelector('dialog.win-dialog[open]');
  assert.deepEqual(heard, ['beat:dance01b1', 'beat:dance01b2']);
  console.log('PASS real drag and queued first beat', heard);
  console.log('PASS sixteen grouped audio files and exact clip bytes');
  await request('/api/admin', {
    action: 'course',
    course: 'bp-i02',
    stage: 'off',
    scope: 'off',
    audience: [],
    rev: 0,
  });
  assert.equal((await p.request.get(media, { headers })).status(), 403);
}
