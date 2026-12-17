// 只在回环地址使用一次性合成家庭和临时数据库。
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),{spawn,execFileSync}=require('node:child_process'),{once}=require('node:events');
const {DatabaseSync}=require('node:sqlite');
const cwd=path.resolve(process.argv[2]),dir=fs.mkdtempSync(path.join(os.tmpdir(),'house-'));
const port=40000+Math.floor(Math.random()*8000),url='http://127.0.0.1:'+port,env={...process.env,PA_DATA:dir,PORT:String(port),PA_PROCESS:'1',PA_ORIGIN:url};
const pass=randomUUID(),manage=(...args)=>execFileSync(process.execPath,['manage.cjs',...args],{input:pass,env,cwd});
let server,browser,db;
const errors=[],pages=[];
async function page(w=1180,h=810){
 const p=await (await browser.newContext({viewport:{width:w,height:h}})).newPage();pages.push(p);
 p.setDefaultTimeout(5000);p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
 p.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource:'))errors.push(m.text());});
 return p;
}
async function shot(p,id){
 assert.ok(await p.title());assert.ok((await p.innerText('body')).trim().length>4);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,id+' overflow');
 if(process.env.PA_SHOTS)await p.screenshot({path:path.join(process.env.PA_SHOTS,id+'.png')});
}
async function login(p,name,route='/login.html'){
 await p.goto(url+route);await p.fill('#name',name);await p.fill('#password',pass);await p.click('button');
}
async function api(p,key,body=null,status=200){
 const [code,data]=await p.evaluate(async([key,body])=>{
   const r=await fetch(key.startsWith('/')?key:'/api/'+key,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-PA-Tab':localStorage.getItem('pa.session')},body:body?JSON.stringify(body):undefined});
   return [r.status,await r.json()];
 },[key,body]);assert.equal(code,status,key+' '+body?.action+' '+(data.error||code));return data;
}
async function run(){
 // Build v7 fixtures from the supplied previous database implementation, never from live data.
 const prev=process.argv[3]?path.resolve(process.argv[3]):null;
 if(prev){
   const old=(...args)=>execFileSync(process.execPath,['manage.cjs',...args],{cwd:prev,env,input:pass});
   old('init');for(const n of ['mentor','system','operator'])old('create-admin',n);
   for(const n of ['legacy','reserved','blank'])old('create',n);
   const prior=new DatabaseSync(path.join(dir,'learning.sqlite'));
   prior.exec("UPDATE users SET nickname='豆豆',avatar=1,gender='boy',mustSetup=0 WHERE name IN ('legacy','reserved');INSERT INTO wins SELECT id,'bp-i01','bend',1,1234 FROM users WHERE name IN ('legacy','reserved')");
   prior.close();manage('migrate',path.join(dir,'pre.sqlite'));
 }else{manage('init');for(const n of ['mentor','system','operator'])manage('create-admin',n);}
 db=new DatabaseSync(path.join(dir,'learning.sqlite'));
 db.exec("DELETE FROM permissions WHERE uid=2 AND role='operator' OR uid=3 AND role='system'");
 server=spawn(process.execPath,['server.cjs'],{cwd,env,stdio:['ignore','pipe','inherit']});
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('start')})]);
 browser=await require(process.env.PWAY||'playwright').chromium.launch({executablePath:process.env.CHROME});
 const admin=await page(),mom=await page(390,844),tab=await page(1024,768),other=await page();
 await admin.goto(url+'/op');await shot(admin,'op');
 await login(admin,'mentor','/op');await admin.waitForSelector('.metric');
 assert.equal(await admin.locator('#pa-switch,a[href="/family.html"]').count(),0);
 await api(admin,'family',null,403);
 await admin.click('a[href="#system"]');await admin.click('#issueInvite');await admin.waitForSelector('#inviteResult:not(:empty)');
 const invite=(await admin.innerText('#inviteResult')).match(/[a-zA-Z0-9_-]{24}/)[0];
 await mom.goto(url+'/');await shot(mom,'mobile');assert.ok(await mom.isChecked('[value=parent]'));
 await mom.click('#join');await mom.fill('[name=code]',invite);await mom.fill('[name=aname]','parent01');await mom.fill('[name=apw]',pass);await mom.fill('[name=anick]','小林');
 await mom.locator('label:has([name=aavatar])').nth(1).click();await mom.selectOption('[name=relation]','妈妈');
 assert.equal(await mom.locator('[name=cname],[name=cpw]').count(),0);await mom.fill('[name=repeat]',pass);await mom.selectOption('[name=gender]','boy');await mom.fill('[name=cnick]','小竹');
 await mom.locator('label:has([name=cavatar])').nth(3).click();await shot(mom,'register');
 await mom.click('button');await mom.waitForSelector('h1:text("家庭注册完成")');await api(mom,'signup',{code:invite},400);
 await login(mom,'parent01');await mom.waitForSelector('button[data-course]');await shot(mom,'parent');
 assert.equal(await mom.locator('header strong + #go').count(),1);
 assert.ok(await mom.isVisible('#go'));
 const id=(await api(mom,'family')).children[0].id;
 await api(mom,'admin',null,403);
 const kid=()=>({nickname:'云朵',avatar:3,gender:'girl',sharing:false});
 const input={relation:'爸爸',adult:{...kid(),name:'parent02',password:pass},child:kid('child02')};
 await api(mom,'signup',{...input,code:(await api(admin,'admin',{action:'invite'})).code});
 await login(other,'parent02','/login.html?parent');await other.waitForSelector('button[data-course]');
 await api(other,'start',{child:id},403);await api(other,'family',{action:'link',child:id},403);
 await api(other,'review',{action:'history',child:id,course:'bp-i01',level:'bend'},403);
 await api(mom,'family',{action:'add',relation:'妈妈',child:kid('child03')});
 await tab.goto(url+'/');await shot(tab,'tablet');assert.ok(await tab.isChecked('[value=learn]'));
 await login(tab,'parent01');await tab.waitForSelector('#chooser .kid:nth-child(2)');await shot(tab,'chooser');
 await api(tab,'family',null,403);await tab.click('#chooser .kid:first-child');await tab.waitForSelector('#summary');
 await api(tab,'family',null,403);await api(tab,'admin',null,403);await api(tab,'start',{child:id},403);
 assert.equal((await api(tab,'me')).name,'小竹');
 await api(tab,'password',{current:pass,password:randomUUID()},403);
 await api(tab,'profile',{},403);
 assert.equal(await tab.locator('#pa-password').count(),0);
 await api(mom,'family',{action:'childPassword',child:id,password:pass},403);
 assert.equal(db.prepare('SELECT count(*) n FROM users WHERE NOT parent AND NOT admin AND (hash IS NOT NULL OR salt IS NOT NULL)').get().n,0);
 console.log('PASS mobile family registration, one-use invite, multi-child, tablet handoff, other family denied');
 const ev={course:'bp-i01',level:'bend',phase:'formal',kind:'attempt',ok:false,reason:'还差一份货',seconds:0};
 for(const cards of ['P3D','PP3D'])await api(tab,'study',{...ev,event:randomUUID(),at:Date.now(),program:{phase:0,cards}});
 await shot(tab,'learning');await tab.click('#pa-account');await tab.click('#attempts');tab.on('dialog',d=>d.accept());
 await tab.locator('[data-flag]').first().click();await tab.waitForSelector('text=已提交，等待复核');
 const r=(await api(admin,'review',{action:'queue'})).tickets[0];
 await api(other,'review',{action:'read',child:id,attempt:r.attempt},403);
 await admin.click('a[href="#review"]');await admin.click('[data-open-ticket]');await admin.waitForSelector('#inbox pre');
 await admin.fill('#inbox textarea','第二份货物也需要卸下。');await admin.click('[data-resolve]');await admin.waitForSelector('text=已反馈',{state:'visible'});
 await mom.reload();await mom.waitForSelector('button[data-course]');
 assert.equal(await mom.locator('button[data-course]').count(),4);
 assert.equal(await mom.locator('details').count(),0);
 await mom.click('[data-course="bp-i01"]');await shot(mom,'levels');
 assert.match(await mom.innerText('#level-11'),/尝试 2 次/);assert.match(await mom.innerText('#level-11'),/还差一份货/);
 assert.match(await mom.innerText('.metrics'),/0%/);
 await mom.click('[data-filter=active]');await shot(mom,'practicing');assert.equal(await mom.locator('details').count(),1);
 await mom.click('[data-filter=new]');assert.equal(await mom.locator('details').count(),13);
 await mom.click('[data-filter=all]');await mom.click('#level-11');
 await mom.click('[data-history=bend]');await mom.locator('[data-read]').first().click();await mom.waitForSelector('.pa-log pre');
 assert.match(await mom.innerText('.pa-log'),/复核反馈/);await shot(mom,'history');await mom.click('.pa-log button');
 assert.equal((await api(tab,'me')).wins.length,0);
 const courses=(await api(tab,'me')).catalog;
 for(const {entry} of Object.values(courses)){
    const res=await tab.goto(url+'/'+entry);assert.equal(res.status(),200);
    await tab.waitForSelector('#attempts',{state:'attached'});assert.ok((await tab.innerText('body')).trim().length>5,entry);
    await tab.waitForSelector('#toParent svg');await shot(tab,entry.split('.')[0]);
 }
 const offline=await page();
 const file=require('node:url').pathToFileURL(path.resolve(__dirname,'../../../05_release/少儿编程平台_V0.3.7/index.html'));
 await offline.context().setOffline(true);await offline.goto(file.href);
 assert.ok((await offline.innerText('body')).includes('机器人厨房'));
 await offline.goto(new URL('U1-2.html',file).href);
 assert.ok((await offline.innerText('body')).length>10);
 console.log('PASS 4 online entries, independent offline V0.3.7 home and kitchen');
 console.log('PASS attempt, compare, report, reply, no automatic stars');
 await mom.click('#pa-account');await mom.click('#pa-edit');await mom.fill('#pa-nick','木木');
 await mom.click('.pa-form [type=submit]');await mom.waitForSelector('#pa-account:has-text("木木")');
 await mom.click('#back');await mom.click('#currentKid');await mom.click('#kids button:nth-child(2)');
 assert.match(await mom.innerText('#currentKid'),/云朵/);
 await mom.click('#pa-account');await shot(mom,'parent-menu');
 assert.match(await mom.innerText('#kidActions'),/云朵/);assert.equal(await mom.getAttribute('#share','aria-checked'),'false');
 mom.on('dialog',d=>d.accept());
 await Promise.all([mom.waitForResponse(r=>r.url().endsWith('/api/family')&&r.request().method()==='POST'),mom.click('#share')]);
 await mom.waitForSelector('#share[aria-checked=true]',{state:'attached'});
 assert.equal((await api(mom,'family')).children[1].sharing,1);
 await mom.click('#currentKid');await mom.click('#kids button:first-child');
 await mom.click('#currentKid');await mom.click('#settings');await mom.waitForSelector('#editChild');
 assert.equal(await mom.locator('#editChild [type=password],#editChild [name=share]').count(),0);
 await mom.selectOption('#editChild [name=relation]','妈妈');await mom.click('#editChild button');await mom.waitForSelector('#editChild',{state:'detached'});
 const sibling=(await api(mom,'family')).children[1].id;
 const issue=child=>api(mom,'family',{action:'issue',child,issued:null,unit:'hour',duration:2});
 const otherCode=await issue(sibling);
 await mom.click('#pa-account');await mom.click('#issue');await mom.click('#duration button');
 await mom.waitForSelector('#digits');assert.match(await mom.innerText('#sheet'),/parent01/);
 const auth={code:(await mom.innerText('#digits')).replace(/\s/g,''),issued:Number(await mom.getAttribute('#digits','data-issued'))};
 assert.notEqual(auth.code,otherCode.code);
 await mom.click('#sheet .close');
 const redeem=(p,code,portal='learn',status=200)=>api(p,'login',{name:'parent01',portal,password:code},status);
 await redeem(other,auth.code,'parent',403);
 await api(other,'login',{name:'parent02',password:auth.code,portal:'learn'},401);
 await api(other,'code',{name:'parent01',code:auth.code},403);
 await tab.goto(url+'/login.html');assert.equal(await tab.locator('input[type=password]').count(),1);
 await tab.fill('#name','parent01');await tab.fill('#password',auth.code);await tab.click('button');await tab.waitForSelector('#summary');
 assert.equal((await api(tab,'me')).name,'小竹');
 await api(tab,'switch',{portal:'parent'},403);
 await api(tab,'switch',{portal:'choose'},403);
 await tab.click('#toParent');await tab.waitForSelector('button[data-course]');
 assert.equal(await tab.locator('#kidActions,#currentKid,#share,#issue').count(),0);
 const scope=await api(tab,'my-report');assert.equal(scope.children.length,1);assert.equal(scope.children[0].id,id);
 await api(tab,'family',null,403);
 await tab.click('#go');await tab.waitForSelector('#summary');assert.equal((await api(tab,'me')).name,'小竹');
 await redeem(other,auth.code,'learn',401);
 const peer=await page();await peer.goto(url+'/login.html');
 const got=await redeem(peer,otherCode.code);await peer.evaluate(t=>localStorage.setItem('pa.session',t),got.tag);
 assert.equal((await api(peer,'me')).name,'云朵');
 await api(mom,'family',{action:'revoke',child:id,issued:auth.issued});await api(tab,'me',null,401);
 assert.equal((await api(peer,'me')).name,'云朵');
 assert.match((await api(admin,'admin')).accounts.find(r=>r.id===id).name,/小竹.*家长 parent01/);
 const resetMinute=()=>db.exec("DELETE FROM limits WHERE bucket LIKE 'try:%'");
 const wrong=async code=>redeem(other,code==='000000'?'000001':'000000','learn',401);
 const pending=await issue(id);
 for(let i=0;i<10;i++){if(i%5===0)resetMinute();await wrong(pending.code);}
 const again=await issue(id);resetMinute();await wrong(again.code);
 assert.equal(db.prepare('SELECT count(*) n FROM passes WHERE child=?').get(id).n,0);
 assert.equal((await api(peer,'me')).name,'云朵');
 const valid=await issue(id);
 const next=await redeem(other,valid.code);
 assert.equal(db.prepare("SELECT count(*) n FROM limits WHERE bucket LIKE 'wrong:%' AND hits>=9").get().n,0);
 db.prepare("UPDATE sessions SET expiry=0 WHERE tag=?").run(next.tag);
 await other.evaluate(t=>localStorage.setItem('pa.session',t),next.tag);await api(other,'me',null,401);
 await login(other,'parent02','/login.html?parent');await other.waitForSelector('#currentKid');
 console.log('PASS failed attempts across reissue, successful reset, timed session expiry');
 console.log('PASS two siblings one parent login, wrong portal, other account, replay and revoke isolation');
 await login(tab,'parent01');await tab.click('#demo');await tab.waitForSelector('#summary');assert.ok((await api(tab,'me')).demo);
 await api(tab,'family',null,403);await api(tab,'ranking',null,403);
 for(const n of ['system','operator']){
   const a=await page();await login(a,n,'/op');await a.waitForSelector(n==='system'?'#issueInvite':'.metric');
   if(n==='system'){assert.equal((await api(a,'admin')).users.length,0);await api(a,'review',{action:'queue'},403);}
   else await api(a,'admin',{action:'invite'},403);
 }
 await api(admin,'login',{name:'mentor',password:pass,portal:'learn'},403);await api(mom,'/op/login',{name:'parent01',password:pass},403);
 if(prev){
 const former=name=>db.prepare('SELECT child FROM reserved_names WHERE name=?').get(name).child;
 const oldID=former('legacy');
 for(const action of ['create','reset'])await api(admin,'admin',{action,name:'legacy',password:pass},403);
 assert.equal(db.prepare('SELECT hash FROM users WHERE id=?').get(oldID).hash,null);
 await api(admin,'admin',{action:'invite',child:oldID},400);
 assert.equal(await admin.locator('#recipient').count(),0);
 assert.ok(!('unlinked' in await api(admin,'admin')));
 const code=(await api(admin,'admin',{action:'invite'})).code;
 const reg={...input,code,adult:{...input.adult,name:'legacy'}};
 await api(mom,'signup',reg,400);
 await api(mom,'signup',{...reg,existing:true,adult:{...reg.adult,name:'newname'}},400);
 await api(mom,'family',{action:'add',existing:true,relation:'爸爸',child:kid(),legacy:'legacy',code},400);
 assert.equal(db.prepare('select count(*) n from guardians where child=?').get(oldID).n,0);
 console.log('PASS old credential management and linking removed, reserved name still protected');
 }
 // Emulate an existing household with two children. No production data or real passwords.
 const user=db.prepare("select * from users where name='parent01'").get();
 const before=db.prepare("select * from wins order by uid,course,level").all();
 db.prepare("UPDATE users SET nickname='家长', avatar=null WHERE id=?").run(user.id);
 db.prepare("UPDATE guardians SET relation='' WHERE adult=?").run(user.id);
 const phone=await page(390,844),pad=await page(1024,768);
 await login(phone,'parent01');await phone.waitForSelector('#parentDetails');await shot(phone,'first-mobile');
 await login(pad,'parent01');await pad.waitForSelector('#parentDetails');await shot(pad,'first-tablet');
 assert.equal(await pad.locator('#parentDetails select').count(),2);
 assert.equal(await pad.locator('#parentDetails input[name=aavatar]').count(),16);
 assert.equal(await phone.locator('#parentDetails input[type=password]').count(),0);
 assert.equal(await phone.locator('#add:visible,#go:visible,#chooser').count(),0);
 await api(mom,'family',null,403);
 for(const client of [pad,phone]){
   await api(client,'family',null,403);
   await api(client,'start',{child:id},403);
   await api(client,'start',{demo:true},403);
   await api(client,'review',{action:'history',child:id,course:'bp-i01',level:'bend'},403);
   await api(client,'profile',{nickname:'小林',avatar:1,profileRev:user.profileRev},403);
 }
 await pad.goto(url+'/bp-i01.html');await pad.waitForSelector('#parentDetails');
 await phone.reload();await phone.waitForSelector('#parentDetails');
 const ready={nickname:'小林',avatar:2,profileRev:user.profileRev,relations:[{child:id,relation:'妈妈'},{child:sibling,relation:'妈妈'}]};
 for(const patch of [{nickname:' '},{avatar:null},{avatar:17},{relations:[]},{relations:[ready.relations[0]]},
    {relations:[ready.relations[0],ready.relations[0]]},{relations:[ready.relations[0],{child:id+999,relation:'爸爸'}]},
    {relations:[ready.relations[0],{child:sibling,relation:'未知'}]},{password:pass}])
    await api(pad,'parent-profile',{...ready,...patch},400);
 assert.equal(db.prepare('select avatar from users where id=?').get(user.id).avatar,null);
 assert.equal((await api(peer,'me')).name,'云朵');
 await api(peer,'parent-profile',ready,403);await api(admin,'parent-profile',ready,403);
 const fillParent=async client=>{
   await client.fill('[name=anick]','小林');await client.locator('label:has([name=aavatar])').nth(1).click();
   for(const select of await client.locator('#parentDetails select').all())await select.selectOption('妈妈');
   await client.click('#parentDetails button');
 };
 await fillParent(pad);await pad.waitForSelector('#chooser .kid');
 await api(phone,'parent-profile',{...ready,nickname:'冲突'},409);
 await phone.reload();await phone.waitForSelector('button[data-course]');
 assert.equal((await api(phone,'account')).profile.nickname,'小林');
 assert.ok((await api(phone,'family')).children.every(c=>c.relation==='妈妈'));
 await login(pad,'parent01');await pad.waitForSelector('#chooser .kid');
 await login(phone,'parent01');await phone.waitForSelector('button[data-course]');
 assert.deepEqual(db.prepare('select hash from users where id=?').get(user.id).hash,user.hash);
 assert.deepEqual(db.prepare('select * from wins order by uid,course,level').all(),before);
 db.exec("UPDATE guardians SET relation='' WHERE adult=(SELECT id FROM users WHERE name='parent02')");
 await login(phone,'parent02');await phone.waitForSelector('#parentDetails');
 assert.equal(await phone.locator('#parentDetails select').count(),1);
 await fillParent(phone);await phone.waitForSelector('button[data-course]');
 console.log('PASS parent setup on both portals, deep link, reload, lost race, single/multi-child, child and admin exemption, passwords and wins unchanged');
 db.exec("UPDATE users SET parent=1,nickname='小林',avatar=1 WHERE name='mentor'");
 const both=await page();await login(both,'mentor','/login.html?parent');await both.waitForSelector('#currentKid');
 await api(both,'admin',null,403);await api(admin,'family',null,403);
 await api(both,'family');await api(admin,'admin');
 const stale=await mom.context().newPage();stale.setDefaultTimeout(5000);await stale.goto(url+'/family.html');await stale.waitForSelector('button[data-course]');
 await mom.click('#go');await mom.waitForSelector('#summary');await shot(mom,'mobile-learn');await stale.waitForURL('**/login.html?parent');
 const deadline=(await api(mom,'me')).expiry;
 await mom.click('#toParent');await mom.waitForSelector('button[data-course]');
 assert.match(await mom.innerText('#currentKid'),/小竹/);
 await mom.click('#currentKid');await mom.click('#kids button:nth-child(2)');await mom.click('#go');await mom.waitForSelector('#summary');
 assert.equal((await api(mom,'me')).name,'云朵');assert.equal((await api(mom,'me')).expiry,deadline);
 await mom.click('#pa-account');await mom.click('#swapChild');await mom.waitForSelector('#chooser');
 await mom.click('#toParent');await mom.waitForSelector('button[data-course]');
 assert.match(await mom.innerText('#currentKid'),/云朵/);
 await api(admin,'switch',{portal:'parent'},403);await api(mom,'switch',{portal:'op'},403);
 await tab.click('#toParent');await tab.waitForSelector('button[data-course]');
 console.log('PASS course drilldown, filters, two-way session switch without password, demo and limited scope, sibling selection');
 await mom.click('#go');await mom.waitForSelector('#summary');
 await api(tab,'password',{current:pass,password:randomUUID()});
 await api(mom,'switch',{portal:'parent'},401);
 await api(peer,'me',null,401);
 await api(tab,'family');
 db.exec("UPDATE users SET mustSetup=1,nickname=null,avatar=null WHERE name='parent02'");
 const init=await page();await login(init,'parent02','/login.html?learn');
 await init.waitForSelector('#pa-nick');
 assert.equal(await init.locator('[name=gender]').count(),0);
 await init.fill('#pa-nick','小南');await init.locator('label:has([name=avatar])').first().click();
 const nextPass=randomUUID();
 await init.fill('#pa-new',nextPass);await init.fill('#pa-repeat',nextPass);await init.click('button[type=submit]');
 await init.waitForSelector('#chooser .kid');
 console.log('PASS password change invalidates all linked learning sessions, legacy setup through learning');
 const bk=path.join(dir,'test.sqlite');manage('backup',bk);
 const copy=path.join(dir,'restore');
 execFileSync(process.execPath,['manage.cjs','restore',bk],{cwd,env:{...env,PA_DATA:copy}});
 const replica=new DatabaseSync(path.join(copy,'learning.sqlite'),{readOnly:true});
 for(const name of ['users','guardians','wins','study','reviews','permissions','reserved_names'])assert.equal(replica.prepare('SELECT count(*) n FROM '+name).get().n,db.prepare('SELECT count(*) n FROM '+name).get().n);
 for(const name of ['sessions','passes','invites'])assert.equal(replica.prepare('SELECT count(*) n FROM '+name).get().n,0);
 replica.close();
 console.log('PASS dual role split, sibling tab, backup restore');
 console.log('PASS role separation, revocation, parent practice');
 assert.deepEqual(errors,[]);
}
run().catch(async e=>{
 console.error(e);
 for(const p of pages)console.error(p.url(),(await p.innerText('body',{timeout:500}).catch(()=>'' )).slice(-125).replace(/[a-zA-Z0-9_-]{24,}/g,'***'));
 process.exitCode=1;
}).finally(async()=>{await browser?.close();server?.kill();db?.close();fs.rmSync(dir,{recursive:true,force:true});});
