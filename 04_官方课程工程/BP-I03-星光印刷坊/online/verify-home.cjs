// Run only against a new temporary local database with synthetic accounts.
const assert = require('node:assert/strict'),
  path = require('node:path'),
  fs = require('node:fs'),
  os = require('node:os');
const { spawn, execFileSync } = require('node:child_process'),
  { once } = require('node:events'),
  { randomUUID } = require('node:crypto');
const cwd = path.resolve(process.argv[2]),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'press-home-')),
  password = randomUUID(),
  port = 31000 + Math.floor(Math.random() * 5500),
  url = 'http://127.0.0.1:' + port;
const env = { ...process.env, PA_COACH_KEY: "", PA_COACH_LIST: "", PA_DATA: dir, PORT: String(port), PA_PROCESS: '1', PA_ORIGIN: url };
const manage = (...args) =>
  execFileSync(process.execPath, ['manage.cjs', ...args], { input: password, env, cwd });
(async () => {
  let server, browser;
  try {
    manage('init');
    manage('create-admin', 'reviewer');
    server = spawn(process.execPath, ['server.cjs'], { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] });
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
      child: { nickname: '小鹿爱印花', gender: 'boy', avatar: 3, sharing: false },
    });
    browser = await require(process.env.PWAY || 'playwright').chromium.launch({
      executablePath: process.env.CHROME,
    });
    const errors = [];
    const learn = async (who = '小鹿爱印花') => {
      const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      p.on('pageerror', (err) => errors.push(err.message));
      p.setDefaultTimeout(8000);
      await p.goto(url + '/login.html');
      await p.fill('#name', 'testParent');
      await p.fill('#password', password);
      await p.click('button');
      await Promise.race([p.waitForSelector('#summary'), p.waitForSelector('#chooser .kid')]);
      if (await p.locator('#chooser .kid').first().isVisible())
        await p.locator('#chooser .kid').filter({ hasText: who }).first().click();
      await p.waitForSelector('#summary');
      return p;
    };
    const p = await learn();
    const card = '[data-href="bp-i03.html"]';
    const home = '#topbar .platform-home';
    const brand = '#topbar .course-brand';
    const widths = [1280, 1024, 961, 960, 840, 768, 761, 760, 700, 660, 621, 620, 561, 521, 520, 481, 480, 390, 375, 374, 360, 320];
    async function enter(view) {
      await p.click(card);
      await p.waitForSelector('.route-order');
      if (view !== 'map') {
        await p.click('.route-order[href="#fair"]');
        await p.waitForSelector('#taskPage #startCode');
        if (view === 'code') {
          await p.click('#startCode');
          await p.waitForSelector('#ws .press_start');
        }
      }
      await p.waitForSelector('#topbar .pa-account');
    }
    async function check(view, width) {
      await p.setViewportSize({ width, height: 800 });
      const result = await p.evaluate(async () => {
        const q = selector => document.querySelector('#topbar ' + selector);
        await Promise.all([q('.platform-home img').decode(), q('.course-brand img').decode()]);
        const box = el => el.getBoundingClientRect();
        const house = q('.platform-home'), logo = q('.course-brand'), divider = q('.topbar-divider');
        const a = box(house), b = box(logo), d = box(divider);
        const parts = [house, logo, q('#crumbBtn'), q('.lesson-nav'), q('.topbar-end')].filter(Boolean);
        return {
          unique: document.querySelectorAll('.platform-home,.route-home').length === 1,
          home: house.getAttribute('href'),
          logo: logo.getAttribute('href'),
          order: b.width >= 44 && b.height >= 44 && house.nextElementSibling === logo && box(house.firstElementChild).right < d.left &&
            d.right < b.left && d.height > 0,
          clickable: a.width >= 44 && a.height >= 44 && house.contains(document.elementFromPoint(a.x + 22, a.y + 22)),
          fits: parts.every(el => {
            const r = box(el);
            return r.left >= 0 && r.right <= innerWidth + 1 && parts.every(other => {
              const t = box(other);
              return el === other || r.right <= t.left || t.right <= r.left || r.bottom <= t.top || t.bottom <= r.top;
            });
          }),
        };
      });
      assert.deepEqual(result, {
        unique: true, home: 'index.html', logo: view === 'map' ? null : '#map',
        order: true, clickable: true, fits: true,
      }, view + ' ' + width + ' ' + JSON.stringify(result));
      if (process.env.TRIAL_SHOTS && [1280, 390, 320].includes(width)) {
        await p.locator('#topbar').screenshot({ path: path.join(process.env.TRIAL_SHOTS, view + width + '.png') });
      }
    }
    for (const view of ['map', 'task', 'code']) {
      await enter(view);
      for (const width of widths) await check(view, width);
      await p.click(home);
      await p.waitForSelector(card);
      assert.equal(p.url(), url + '/index.html');
      if (view !== 'map') {
        await enter(view);
        await p.click(brand);
        await p.waitForSelector('.route-order');
        assert.equal(new URL(p.url()).hash, '#map');
        await p.click(home);
        await p.waitForSelector(card);
      }
      console.log('PASS', view, widths.length, 'widths and navigation');
    }
    // Exercise real storage and server-side study reporting before and after going Home.
    await p.setViewportSize({ width: 1280, height: 800 });
    await p.click(card);
    await p.click('.route-order[href="#first"]');
    await p.click('#startCode');
    const start = '#ws .blocklyBlockCanvas > .press_start';
    const leaves = p.locator(start + ' .press_leaf');
    await p.waitForSelector(start);
    for (let count = await leaves.count(); count < 3; count++) {
      await p.waitForTimeout(240); // Blockly animates the previous connection before the next drop.
      const from = await p.locator('.blocklyFlyout .press_leaf > .blocklyPath').boundingBox();
      const last = count ? leaves.last() : p.locator(start);
      const to = await last.locator(':scope > .blocklyPath').first().boundingBox();
      await p.mouse.move(from.x + 27, from.y + 20);
      await p.mouse.down();
      await p.mouse.move(to.x + 27, to.y + to.height + 11, { steps: 21 });
      await p.mouse.up();
      await leaves.nth(count).waitFor();
    }
    const attempt = p.waitForResponse(response => response.url().endsWith('/api/study') &&
      response.request().postDataJSON()?.kind === 'attempt');
    await p.click('#btnRun');
    const saved = await attempt;
    assert.equal(saved.status(), 200);
    const record = saved.request().postDataJSON();
    assert.equal(record.level, 'first');
    assert(record.ok && record.program);
    await p.click('dialog[open] [value="continue"]');
    await p.waitForFunction(() => document.querySelector('#saveState')?.textContent === '已保存');
    await p.click(home);
    await p.click(card);
    await p.waitForSelector('.route-order .earned');
    await p.click('.route-order[href="#first"]');
    await p.click('#startCode');
    await p.waitForSelector(start);
    assert.equal(await leaves.count(), 3);
    assert.deepEqual(errors, []);
    console.log('PASS drag, run, study event, Home, restored stars and blocks');
  } finally {
    if (browser) await browser.close();
    if (server && server.exitCode === null) {server.kill();await once(server,'exit')}
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1});
