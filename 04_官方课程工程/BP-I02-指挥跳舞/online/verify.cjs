// Run only against a new temporary local database with synthetic accounts.
const assert = require('node:assert/strict'),
  path = require('node:path'),
  fs = require('node:fs'),
  os = require('node:os');
const { spawn, execFileSync } = require('node:child_process'),
  { once } = require('node:events'),
  { randomUUID } = require('node:crypto');
const cwd = path.resolve(process.argv[2]),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forest-family-')),
  password = randomUUID(),
  port = 31000 + Math.floor(Math.random() * 5500),
  url = 'http://127.0.0.1:' + port;
const env = { ...process.env, PA_DATA: dir, PORT: String(port), PA_PROCESS: '1', PA_ORIGIN: url };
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
      await p.goto(url + '/login.html');
      await p.fill('#name', 'testParent');
      await p.fill('#password', password);
      await p.click('button');
      await Promise.race([p.waitForSelector('#summary'), p.waitForSelector('#chooser .kid')]);
      if (await p.locator('#chooser .kid').first().isVisible())
        await p.locator('#chooser .kid').filter({ hasText: who }).first().click();
      await p.waitForSelector('#summary');
      await p.waitForSelector('[data-href="bp-i02.html"]');
      assert.equal(await p.locator('#list .game').count(), 6);
      return p;
    };
    const p = await learn();
    const snap = async (name) => {
      if (process.env.PA_SHOTS) await p.screenshot({ path: path.join(process.env.PA_SHOTS, name + '.png') });
    };
    await snap('home');
    await p.click('[data-href="bp-i02.html"]');
    await p.click('.name-cast .primary');
    await p.waitForSelector('#toParent svg');
    await p.goto(url + '/bp-i02.html#entrance/code');
    await p.waitForSelector('#ws .blocklyBlockCanvas .dance_clap');
    await p.waitForTimeout(420);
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
    await p.waitForTimeout(450);
    await p.click('#btnRun');
    await p.waitForSelector('dialog.win-dialog[open]');
    await p.waitForFunction(async () => {
      const res = await fetch('/api/me', { headers: { 'X-PA-Tab': localStorage.getItem('pa.session') } });
      const me = await res.json();
      return (
        me.wins?.some((w) => w.course === 'bp-i02' && w.level === 'entrance' && w.stars === 1) &&
        me.drafts.some((d) => d.course === 'bp-i02' && d.level === 'entrance' && d.program)
      );
    });
    const other = await learn();
    assert.match(await other.innerText('[data-href="bp-i02.html"]'), /1\s*\/\s*16/);
    await other.goto(url + '/bp-i02.html#entrance/code');
    await other.click('.name-cast .primary');
    await other.waitForSelector('#ws .blocklyBlockCanvas .dance_clap .dance_jump');
    await p.goto(url + '/bp-i02.html#concert');
    await p.waitForSelector('.reader-nav');
    await p.click('.reader-nav button:nth-child(2)');
    await snap('concert');
    assert.match(await p.innerText('.task-goal'), /第5拍/);
    await p.click('#toParent');
    await p.click('[data-course="bp-i02"]');
    assert.match(await p.innerText('body'), /16\. 森林演唱会/);
    assert.match(await p.innerText('body'), /一次通过率按 1 关的首次尝试计算/);
    await snap('family');
    const catalog = JSON.parse(fs.readFileSync(path.join(cwd, 'catalog.json')));
    const design = JSON.parse(fs.readFileSync(path.join(cwd, 'design.json')));
    const dance = design['bp-i02'];
    assert.deepEqual(Object.keys(dance), Object.keys(catalog['bp-i02'].awards));
    for (const [key, lesson] of Object.entries(dance)) {
      await other.goto(url + '/bp-i02.html#' + key);
      await other.waitForFunction((t) => document.querySelector('#taskTitle')?.innerText === t, lesson.title);
      const all = other.locator('#taskPage .reader-nav button:last-child');
      if (await all.count()) await all.click();
      const rows = await other.locator('#taskPage .reader-beat:visible').allTextContents();
      assert.deepEqual(
        rows,
        lesson.task
          .split('\n')
          .filter((l) => /^第\d+拍/.test(l))
          .map((l) => l.replace('　', '')),
      );
    }
    const childAdded = await p.evaluate(
      async () =>
        (
          await fetch('/api/family', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-PA-Tab': localStorage.getItem('pa.session') },
            body: JSON.stringify({
              action: 'add',
              relation: '妈妈',
              child: { nickname: '云朵', avatar: 3, gender: 'girl', sharing: false },
            }),
          })
        ).status,
    );
    assert.equal(childAdded, 200);
    const sibling = await learn('云朵');
    assert.match(await sibling.innerText('[data-href="bp-i02.html"]'), /0\s*\/\s*16/);
    await sibling.goto(url + '/bp-i02.html#entrance/code');
    await sibling.click('.name-cast .primary');
    await sibling.waitForSelector('#ws .blocklyBlockCanvas .dance_jump .dance_clap');
    console.log('PASS all 16 task mappings, isolated sibling score and program');
    const archiveDraft = await other.evaluate(async () => {
      const headers = { 'X-PA-Tab': localStorage.getItem('pa.session'), 'Content-Type': 'application/json' };
      const course = 'bp-i02';
      const me = async () => (await fetch('/api/me',{headers})).json();
      const { program } = (await me()).drafts.find(d => d.course === course && d.level === 'entrance');
      const result = await fetch('/api/draft', {method:'POST',headers,body:JSON.stringify({
        course,level:'missing',rev:0,format:1,program
      })});
      return [result.status,(await me()).drafts.some(d => d.course === course && ['missing','together'].includes(d.level))];
    });
    assert.deepEqual(archiveDraft,[200,false]);
    for (const [oldKey,key] of Object.entries({missing:'together',shutter:'snapshots',wave:'ripple'})) {
      await other.goto(url+'/bp-i02.html#'+oldKey);
      await other.waitForFunction(t => document.querySelector('#taskTitle')?.innerText === t, dance[key].title);
    }
    console.log('PASS legacy draft upload isolated, three bookmarks redirected');
    const upload = (rows, last) => other.evaluate(async ([rows, last]) => {
      const api = async (route, body) => {
        const r = await fetch('/api/' + route, {
          headers: { 'X-PA-Tab': localStorage.getItem('pa.session'), 'Content-Type': 'application/json' },
          ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
        });
        if (!r.ok) throw Error(route + ' ' + r.status);
        return r.json();
      };
      const course = 'bp-i02', phase = 'formal', me = await api('me');
      await api('progress', {
        rev: me.rev,
        positions: last ? [{ course, level: last, phase, rev: me.versions[course] || 0 }] : [],
        wins: Object.entries(rows).map(([level, stars]) => ({ course, phase, level, stars })),
      });
      const after = await api('me');
      return [after.last[course], Object.fromEntries(after.wins.map(w => [w.level, w.stars]))];
    }, [rows, last]);
    const legacy = { missing: 1, shutter: 1, wave: 1, partners: 1, concert: 1 };
    assert.deepEqual(await upload(legacy, 'missing'), ['together', {entrance:1, partners:1, concert:1}]);
    const checkCard = async stars => {
      const home = await learn();
      const card = await home.innerText('[data-href="bp-i02.html"]');
      assert.match(card, /3\s*\/\s*16/);
      assert.match(card, new RegExp(stars + '\\s*/\\s*25'));
      await home.close();
    };
    await checkCard(3);
    for (const request of [{partners:2,concert:3},{partners:2,concert:3},legacy])
      assert.deepEqual((await upload(request))[1], { entrance:1, partners:2, concert:3 });
    await checkCard(6);
    console.log('PASS archived IDs, resume mapping, retained stars, top-up and delayed duplicate');
    assert.deepEqual(errors, []);
    console.log(
      'PASS home, signed-in lesson, real drag, attempt, star, second browser draft and family report',
    );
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
