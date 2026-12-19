// Synthetic accounts only, always on loopback in a new temporary database.
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const { spawn, execFileSync } = require('node:child_process'), {once} = require('node:events');
const { randomUUID } = require('node:crypto');
const cwd = path.resolve(process.argv[2]), port = 34000+Math.floor(Math.random()*4000);
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'handbook-'));
const password = randomUUID(), url = 'http://127.0.0.1:'+port;
const env={...process.env, PA_DATA:dir, PA_ORIGIN:url, PORT:String(port), PA_PROCESS:'1'};
const catalog=require(path.join(cwd,'catalog.json'));
const errors=[];
let server,browser;
async function client(name,portal='parent',pass=password) {
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  const p=await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(url+'/login.html');
  p.api=async (endpoint,body,status=200)=>{
    const res=await p.evaluate(async([endpoint,body])=>{
      const r=await fetch(endpoint,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',
        'X-PA-Tab':localStorage.getItem('pa.session')||''},body:body?JSON.stringify(body):undefined});
      const data=await r.json();
      if(data.tag && r.ok)localStorage.setItem('pa.session',data.tag);
      return [r.status,data];
    },[endpoint,body]);
    assert.equal(res[0],status,endpoint);
    return res[1];
  };
  await p.api(portal==='op'?'/op/login':'/api/login',{name,password:pass,portal});
  return p;
}
async function test(){
  for(const args of [['init'],['create-admin','reviewer']])
    execFileSync(process.execPath,['manage.cjs',...args],{input:password,env,cwd});
  server=spawn(process.execPath,['server.cjs'],{cwd,env,stdio:['ignore','pipe','inherit']});
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('server')})]);
  browser=await require(process.env.PWAY||'playwright').chromium.launch({executablePath:process.env.CHROME});
  const admin=await client('reviewer','op');
  for(const name of ['testParent','otherParent']){
    const {code}=await admin.api('/api/admin',{action:'invite'});
    await admin.api('/api/signup',{code,relation:'妈妈',adult:{name,nickname:'样例',avatar:1,password},
      child:{nickname:'小鹿',gender:'boy',avatar:3,sharing:false}});
  }
  const parent=await client('testParent'), other=await client('otherParent');
  await parent.api('/api/family',{action:'add',relation:'妈妈',child:{nickname:'小橙',gender:'girl',avatar:5,sharing:false}});
  const kids=(await parent.api('/api/family')).children;
  assert.equal(kids.length,2);
  const playing=async()=> (await parent.api('/api/playing')).playing;
  await parent.goto(url+'/family.html');
  await parent.waitForSelector('#playing',{state:'attached'});
  if(process.argv.includes('--notice'))
    assert.equal(await parent.locator('#playing').evaluate(el=>el.offsetHeight),0);
  assert.deepEqual(await playing(),[]);
  const first=await client('testParent','learn');
  await first.api('/api/start',{child:kids[0].id});
  const {code}=await parent.api('/api/family',{action:'issue',child:kids[1].id,issued:null,duration:1,unit:'hour'});
  const second=await client('testParent','learn',code);
  const aa='#playing [data-playing="'+kids[0].id+'"]',bb='#playing [data-playing="'+kids[1].id+'"]';
  const go=async(p,route)=>{
    const sent=p.waitForResponse(r=>r.url()===url+'/api/playing'&&r.request().postDataJSON().live);
    await p.goto(url+'/'+route);assert.equal((await sent).status(),200);
  };
  if(process.argv.includes('--notice')) await parent.focus('#pa-account');
  await go(first,'bp-i01.html#map');
  await parent.waitForSelector(aa);
  assert.equal(await parent.locator(aa+' a').count(),1);
  assert.match(await parent.innerText(aa),/课程地图/);
  if(process.argv.includes('--notice')) assert.equal(await parent.evaluate(()=>document.activeElement.id),'pa-account');
  await first.evaluate(()=>location.hash='twin/code');
  await go(second,'bp-i02.html#snapshots');
  await parent.waitForSelector(bb+' .now-level');
  await parent.waitForSelector(aa+' .now-level');
  if(process.argv.includes('--notice')) {
    assert.equal(await parent.evaluate(()=>document.activeElement.id),'pa-account');
    console.log('PASS focus retained on appearance and level update');
  }
  assert.equal(await parent.locator(aa+' .now-level').getAttribute('href'),'/family.bp-i01.html#l11');
  assert.equal(await parent.locator(bb+' .now-level').getAttribute('href'),'/family.bp-i02.html#l08');
  assert.deepEqual((await other.api('/api/playing')).playing,[]);
  await admin.api('/api/playing',null,403);
  await second.api('/api/playing',null,403);
  await first.api('/api/playing',null,403);
  await parent.api('/api/playing',{},403);
  await first.api('/api/playing',{page:randomUUID(),seq:1,live:true,changed:true,course:'bp-i01',level:'l11'},400);
  for(const width of [320,390,768,1024,1280]){
    await parent.setViewportSize({width,height:844});
    assert(await parent.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      [...document.querySelectorAll('#playing a,#playing button')].every(el=>el.offsetHeight>=44&&el.getBoundingClientRect().right<=innerWidth)));
    if(process.argv.includes('--notice')){
      assert(await parent.locator('#playing a,#playing button').evaluateAll(items=>items.every(el=>el.offsetWidth>=44&&el.offsetHeight>=44)));
      const colors=await parent.locator('#playing [data-playing]').evaluateAll(rows=>rows.map(row=>{
        const style=getComputedStyle(row);
        const child=s=>getComputedStyle(row.querySelector(s));
        return [style.backgroundColor,style.borderTopColor,style.color,child('.now-place').color,
          child('.now-close').color,child('.now-level').backgroundColor,child('.now-level').color];
      }));
      const ink='rgb(122, 78, 29)';
      assert.equal(colors.length,2);
      for(const row of colors) assert.deepEqual(row,['rgb(255, 246, 224)','rgb(232, 201, 122)',ink,ink,ink,
        'rgb(30, 101, 69)','rgb(255, 255, 255)']);
    }
    if(process.env.PA_SHOTS)await parent.screenshot({path:path.join(process.env.PA_SHOTS,'two-'+width+'.png')});
  }
  console.log('PASS two children, map, exact stable IDs, permissions, five widths');
  if(process.argv.includes('--notice')){
    await parent.focus(aa+' .now-level');
    await parent.keyboard.press('Tab');
    assert(await parent.locator(aa+' .now-close').evaluate(el=>{
      const style=getComputedStyle(el);
      return document.activeElement===el && style.outlineWidth==='2px' &&
        style.outlineColor==='rgb(122, 78, 29)' && el.getAttribute('aria-label').includes('小鹿');
    }));
    await parent.keyboard.press('Enter');
    console.log('PASS notice palette, touch targets, empty layout, keyboard focus and activation');
  } else await parent.click(aa+' .now-close');
  await parent.waitForSelector(aa,{state:'detached'});
  await parent.click(bb+' .now-level');
  await parent.waitForSelector('#l08[data-level-id="snapshots"]');
  assert.equal(new URL(parent.url()).hash,'#l08');
  await parent.click('.return-family');
  await parent.waitForSelector(bb);
  assert.equal(await parent.locator(aa).count(),0);
  assert.match(await parent.innerText('#currentKid'),/小橙/);
  await second.evaluate(()=>location.hash='concert');
  await parent.waitForSelector(bb+' a[href$="#l16"]');
  await parent.click(bb+' a:first-child');
  await parent.waitForSelector('article');
  assert.equal(new URL(parent.url()).hash,'');
  await parent.click('.return-family');
  await parent.waitForSelector(bb);
  await second.goto(url+'/index.html');
  await parent.waitForSelector(bb,{state:'detached'});
  await first.evaluate(()=>location.hash='l02');
  await parent.waitForResponse(r=>r.url()===url+'/api/playing');
  assert.equal(await parent.locator(aa).count(),0);
  await first.goto(url+'/index.html');
  await first.waitForSelector('#summary');
  await go(first,'bp-i01.html#l02');
  await parent.waitForSelector(aa+' a[href$="#l02"]');
  await parent.click(aa+' .now-level');
  await parent.waitForSelector('#l02[data-level-id=l02]');
  assert.equal(new URL(parent.url()).hash,'#l02');
  await parent.click('.return-family');
  await parent.waitForSelector('#back');
  assert.match(await parent.innerText('#currentKid'),/小鹿/);
  await parent.click('#back');
  console.log('PASS dismiss separately, return to right child, advance, leave and re-enter');
  for(const [course,m] of Object.entries(catalog).slice(0,4)){
    const route='/family.'+course+'.html';
    assert.equal((await fetch(url+route,{redirect:'manual'})).status,303);
    for (const p of [admin,first,second])
      assert.equal((await p.request.get(url+route,{maxRedirects:0})).status(),403);
    await parent.click('button[data-course="'+course+'"]');
    assert.match(await parent.innerText('.title .parent-guide'),/家长宝典/);
    const links=await parent.locator('.levels .parent-guide').evaluateAll(ls=>ls.map(l=>l.hash));
    await parent.click('.title .parent-guide');
    await parent.waitForSelector('article');
    assert.match(await parent.title(),/家长宝典/);
    const results=await parent.evaluate(async links=>{
      for(const img of document.images)img.loading='eager';
      await Promise.all([...document.images].map(img=>img.decode()));
      const rows=[];
      for(const hash of links){
        location.hash=hash;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const a=document.querySelector(hash);
        rows.push([a.dataset.levelId,a.getBoundingClientRect().top]);
      }
      return rows;
    },links);
    assert.deepEqual(results.map(x=>x[0]),Object.keys(m.awards));
    assert(results.every(x=>x[1]>=0&&x[1]<650),JSON.stringify(results));
    await parent.click('a[href="/family.html#'+course+'"]');
    await parent.click('#back');
  }
  const linkCount = Object.values(catalog).slice(0,4).reduce((sum,c)=>sum+Object.keys(c.awards).length,0);
  console.log('PASS',linkCount,'links, four guide pages, titles, images, anchors, auth');
  const tab=await first.context().newPage();
  await go(tab,'bp-i03.html#bow/code');
  await parent.waitForSelector(aa+' a[href="/family.bp-i03.html#l08"]');
  assert.equal((await playing()).length,1);
  await tab.goto(url+'/index.html');
  await parent.waitForSelector(aa+' a[href="/family.bp-i01.html#l02"]');
  await tab.close();
  await go(first,'U1-2.html#l01');
  await parent.waitForSelector(aa+' .now-course');
  await parent.click(aa+' .now-course');
  assert.match(await parent.innerText('.summary h1'),/机器人厨房/);
  await first.api('/api/logout',{});
  assert.deepEqual(await playing(),[]);
  if (Object.hasOwn(catalog['bp-i04'].awards,'b17')) {
    await go(second,'bp-i04.html#b17');
    await parent.click(bb+' a[href="/family.bp-i04.html#l17"]');
    await parent.waitForSelector('#l17[data-level-id=b17]');
    assert.equal(new URL(parent.url()).hash,'#l17');
    await parent.click('a[href="/family.html#bp-i04"]');
    console.log('PASS live band b17 and return');
  } else await go(second,'bp-i04.html#b01');
  await parent.waitForSelector(bb+' .now-level');
  await admin.api('/api/admin',{action:'course',course:'bp-i04',stage:'off',scope:'off',audience:[],rev:0});
  assert.deepEqual(await playing(),[]);
  assert.equal((await parent.request.get(url+'/family.bp-i04.html',{maxRedirects:0})).status(),403);
  assert.deepEqual(errors,[]);
  console.log('PASS no handbook fallback, logout, visibility revoked');
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  await browser?.close();server?.kill();if(server&&server.exitCode===null&&!server.signalCode)await once(server,'exit');
  fs.rmSync(dir,{recursive:true,force:true});
});
