// Run only against a new temporary local database with synthetic accounts.
const assert = require('node:assert/strict'),
  path = require('node:path'),
  fs = require('node:fs'),
  os = require('node:os');
const { spawn, execFileSync } = require('node:child_process'),
  { once } = require('node:events'),
  { randomUUID } = require('node:crypto');
const { puppeteer, chrome } = require('../../平台基础框架/构建与验证/test-browser.cjs');
const { verify } = require('../../平台基础框架/构建与验证/test-course-ui.cjs');
const cwd = path.resolve(process.argv[2]),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'course-ui-')),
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

    browser = await puppeteer.launch({executablePath:chrome,args:['--mute-audio']});
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    await page.goto(url + '/login.html');
    await page.type('#name','testParent');
    await page.type('#password',password);
    await page.click('button');
    await page.waitForSelector('#summary, #chooser .kid', {visible:true});
    if (await page.$('#chooser .kid')) await page.click('#chooser .kid');
    await page.waitForSelector('#summary', {visible:true});
    const catalog = JSON.parse(fs.readFileSync(path.join(cwd,'catalog.json')));
    const entries = process.argv.slice(3);
    assert(entries.length,'请指定待交付的课程 ID');
    const completed = [];
    for (const spec of entries) {
      const [key,...levels] = spec.split(':');
      assert(Object.hasOwn(catalog,key), '未知课程 ' + key);
      const entry = new URL(catalog[key].entry,url);
      assert.equal(entry.origin,url);
      console.log('CHECK',key);
      await verify(page,entry.href,url+'/index.html',levels);
      completed.push(spec);
    }
    console.log('UI_VERIFIED ' + JSON.stringify(completed));
  } finally {
    if (browser) await browser.close();
    if (server && server.exitCode === null) { server.kill(); await once(server,'exit'); }
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(error=>{ console.error(error); process.exitCode=1; });
