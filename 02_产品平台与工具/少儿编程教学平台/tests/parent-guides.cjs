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
const env = { ...process.env, PA_DATA: dir, PORT: String(port), PA_PROCESS: '1', PA_COACH_LIST:'2:testParent:3', PA_COACH_KEY:'test', PA_COACH_MODEL:'deepseek-flash', PA_COACH_LIMIT:'0', PA_ORIGIN: url };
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
      child: { nickname: '小鹿', gender: 'boy', avatar: 3, sharing: true },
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
      assert.equal(await p.locator('#list .game').count(), 5);
      return p;
    };
    const p=await learn();
    const ids=['bp-i01','bp-i02','bp-i03','robot-kitchen','toy-brigade'];
    const names=['智能送货车','森林劲舞团','星光印刷坊','机器人厨房','玩具兵团'];
    const titles=names.map((s,i)=>i<3?'第 '+(i+1)+' 课 · '+s:s);
    const snap=async (page,key)=>{
      if (process.env.PA_SHOTS) await page.screenshot({path:path.join(process.env.PA_SHOTS,key+'.png'), fullPage:true});
    };
    const widths=[1280,1024,768,390,320];
    const fit=async page=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const home=async()=>{
      await p.waitForSelector('#summary');
      assert.deepEqual(await p.locator('#list .name').allTextContents(),names);
      assert.deepEqual(await p.locator('#list .lv:visible').allTextContents(),['第 1 课 · 指令与顺序','第 2 课 · 顺序与表示','第 3 课 · 定次重复','机器人系列','多人协作']);
      await fit(p);
    };
    const metadata=await p.evaluate(async()=>(await (await fetch('/api/me',{headers:{'X-PA-Tab':localStorage.getItem('pa.session')}})).json()).catalog);
    assert.deepEqual(Object.keys(metadata),ids);
    for(const [i,id] of ids.entries()){
      const source=fs.readFileSync(path.join(cwd,'web',metadata[id].entry),'utf8')
        .replace(/\\u([0-9a-f]{4})/ig,(_,n)=>String.fromCharCode(parseInt(n,16)));
      const numbers=[...new Set(Array.from(source.matchAll(/第\s*([0-9一二三四五]+)\s*课/g),m=>m[1]))];
      assert.deepEqual(numbers,i<3?[String(i+1)]:[], id);
    }
    for (const width of widths){
      await p.setViewportSize({width,height:840});
      await home();
      const tops=await p.locator('#list .game').evaluateAll(cards=>cards.map(e=>e.offsetTop));
      assert.equal(tops.filter(y=>y===tops[0]).length,width>960?3:width>700?2:1);
      await snap(p,'home'+width);
    }
    await p.setViewportSize({width:1024,height:820});
    await p.click('#openRank');
    await p.waitForSelector('#rankBoard [data-scope="toy-brigade"]');
    assert.deepEqual(await p.locator('#rankBoard nav button').allTextContents(),['总榜',...titles]);
    await p.keyboard.press('Escape');
    for (const [i,file] of [[3,'U1-2.html'],[4,'U1-3.html']]) {
      await p.goto(url+'/'+file);
      await p.waitForSelector('#toParent svg');
      await p.waitForTimeout(240);
      assert.equal(await p.title(),names[i]);
      assert.doesNotMatch(await p.innerText('body'),/第\s*[0-9一二三四五]+\s*课/);
      await snap(p,'extra'+i);
    }
    // Continue the last lesson without changing the order of either catalog.
    await p.evaluate(async()=>{
      const headers={'X-PA-Tab':localStorage.getItem('pa.session'),'Content-Type':'application/json'};
      const me=await (await fetch('/api/me',{headers})).json();
      const course='toy-brigade',level=Object.keys(me.catalog[course].awards)[0];
      const r=await fetch('/api/progress',{method:'POST',headers,body:JSON.stringify({wins:[],rev:me.rev,positions:[{course,level,rev:me.versions[course]||0,phase:'formal'}]})});
      if(!r.ok)throw Error('resume '+r.status);
    });
    await p.goto(url+'/');
    await home();
    assert.match(await p.innerText('#resume'),/玩具兵团 第 1 关/);
    const parent=await browser.newPage();
    parent.setDefaultTimeout(6500);
    parent.on('pageerror', e=>errors.push(e.message));
    await parent.goto(url+'/login.html?parent');
    await parent.fill('#name','testParent');
    await parent.fill('#password',password);
    await parent.click('button');
    await parent.waitForSelector('.course');
    for (const width of widths){
      await parent.setViewportSize({width,height:840});
      assert.deepEqual(await parent.locator('button.course b').allTextContents(),titles);
      await fit(parent);
      await snap(parent,'parent'+width);
    }
    await parent.click('.coach-link');
    await parent.waitForSelector('#coach select option',{state:'attached'});
    assert.deepEqual(await parent.locator('#coach select').first().locator('option').allTextContents(),titles);
    await parent.click('.close-ai');
    for (const [i,k] of ids.entries()) {
      await parent.click('button[data-course="'+k+'"]');
      assert.equal(await parent.innerText('.summary h1'),titles[i]);
      await parent.click('#back');
    }
    await parent.reload();
    await parent.waitForSelector('.course');
    assert.deepEqual(await parent.locator('button.course b').allTextContents(),titles);
    console.log('PASS home and family across 5 widths, 5 detail headers, coach selector, unnumbered maps, recent toy resume, ranking and reload');
    // This fixture owns a fresh local SQLite database. Hide the first course for this run only.
    await request('/api/admin',{action:'course',course:ids[0],stage:'off',scope:'off',audience:[],rev:0});
    await request('/api/admin',{action:'course',course:ids[2],stage:'trial',scope:'all',audience:[],rev:0});
    await p.reload();
    await p.waitForSelector('#summary');
    assert.deepEqual(await p.locator('#list .lv:visible').allTextContents(),
      ['第 2 课 · 顺序与表示','第 3 课 · 定次重复 · 试玩','机器人系列','多人协作']);
    await parent.reload();
    await parent.waitForSelector('.course');
    assert.deepEqual(await parent.locator('button.course b').allTextContents(),
      [titles[1],titles[2]+' · 试玩',...titles.slice(3)]);
    console.log('PASS hidden and trial courses do not renumber lessons');
    for (const [id,n] of [['bp-i02',16],['bp-i03',14]]) {
      const route='/family.'+id+'.html';
      assert.equal((await fetch(url+route,{redirect:'manual'})).status,303);
      assert.equal((await p.request.get(url+route,{maxRedirects:0})).status(),403);
      assert.equal((await fetch(url+route,{headers:auth,redirect:'manual'})).status,403);
      const open=async()=>parent.click('button[data-course="'+id+'"]');
      await open();
      await parent.waitForSelector('a.parent-guide');
      assert.equal(await parent.locator('.levels a.parent-guide').count(),n);
      for(let j=1;j<=n;j++){
        assert.equal(await parent.locator('.levels a.parent-guide').nth(j-1).getAttribute('href'),route+'#l'+String(j).padStart(2,'0'));
      }
      await parent.click('.title .parent-guide');
      await parent.waitForSelector('#open-toc');
      assert.equal(await parent.locator('article').count(),n);
      assert(await parent.evaluate(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)));
      for(const width of [320,390,768,1280]){
        await parent.setViewportSize({width,height:810});
        await fit(parent);
        if(process.env.PA_SHOTS)await parent.screenshot({path:path.join(process.env.PA_SHOTS,id+width+'.png')});
      }
      await parent.click('.return-family');
      await parent.click('#level-7');
      await parent.locator('.levels a.parent-guide').nth(7).click();
      await parent.waitForSelector('#l08');
      await parent.waitForFunction(()=>Math.abs(document.querySelector('#l08').getBoundingClientRect().top-document.querySelector('header').getBoundingClientRect().bottom)<25);
      await parent.click('#open-toc');
      assert.equal(await parent.locator('#toc a[aria-current]').getAttribute('href'),'#l08');
      await parent.click('#close-toc');
      await parent.click('.return-family');
      await parent.click('#back');
    }
    await request('/api/admin',{action:'course',course:'bp-i02',stage:'off',scope:'off',audience:[],rev:0});
    assert.equal((await parent.request.get(url+'/family.bp-i02.html',{maxRedirects:0})).status(),403);
    console.log('PASS guides, 30 anchors, access, hidden, navigation, images');
    assert.deepEqual(errors, []);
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
