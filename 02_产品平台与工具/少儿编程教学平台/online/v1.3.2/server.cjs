process.umask(0o077);
const http = require('node:http');
const fs = require('node:fs');
const { timingSafeEqual } = require('node:crypto');
const { open, random, derive, digest, transaction } = require('./db.cjs');
const catalog = require('./catalog.json');
const db = open();
const ops = require('./operations.cjs')(db);
const family = require('./family.cjs')(db,ops);
const access=require('./access.cjs')(db);
const review=require('./review.cjs')(db,ops,catalog);
const ranking = require('./ranking.cjs')(db, catalog, ops);
const courses = Object.values(catalog);
const levelCount = courses.reduce((n, m) => n + Object.keys(m.awards).length, 0);
const port = Number(process.env.PORT || 3011);
const origin = process.env.PA_ORIGIN || 'http://127.0.0.1:' + port;
const secure = origin.startsWith('https://');
if (new URL(origin).origin !== origin || (!secure && origin !== 'http://127.0.0.1:' + port))
  throw Error('请配置 HTTPS 站点源');
const cookieName = secure ? '__Host-pa' : 'pa';
const assets = new Map();
for (const f of [
  'login.html',
  'sync.js',
  'setup.html',
  'profile.js',
  'avatars.js',
  'profile.css',
  'index.html',
  'manifest.json',
  'favicon.svg',
  'licenses/Blockly/LICENSE',
  ...Object.values(catalog).map((c) => c.entry),
])
  assets.set(
    '/' + f,
    fs.readFileSync(
      __dirname +
        '/' +
        (['sync.js', 'login.html', 'profile.js', 'profile.css', 'avatars.js', 'setup.html'].includes(f)
          ? ''
          : 'web/') +
        f,
    ),
  );
for (const f of [
  'adult.js','signup.html','household.js','review.js','admin.html','family.html','family.css','family.js',
  'admin.css',
  'admin.js',
  'admin.analysis.js',
  'study.js',
  'drafts.js',
  'home.css',
  'ranking.js',
])
  assets.set('/' + f, fs.readFileSync(__dirname + '/' + f));
const oldPress = fs.readFileSync(__dirname + '/web/press-0.2.0.html');
const failures = new Map();
const passwordFailures = new Map();
function allowed(name) {
  const now = Date.now();
  for (const [k, f] of failures) if (f.until < now) failures.delete(k);
  return (failures.get(name)?.n || 0) < 8;
}
function valid({ course, level } = {}) {
  return (
    typeof course === 'string' &&
    Object.hasOwn(catalog, course) &&
    typeof level === 'string' &&
    Object.hasOwn(catalog[course].awards, level)
  );
}
function versions(uid) {
  return Object.fromEntries(
    db
      .prepare('SELECT course,rev FROM positions WHERE uid=?')
      .all(uid)
      .map((p) => [p.course, p.rev]),
  );
}
function profile({ nickname, gender, avatar, profileRev, sharing }) {
  return { nickname, gender, avatar, profileRev, sharing: !!sharing };
}
function validProfile({ nickname, gender, avatar, profileRev },parent=false) {
  return (
    typeof nickname === 'string' &&
    /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ·•'-]{0,19}$/u.test(nickname) &&
    nickname === nickname.trim() &&
    (parent||['boy', 'girl'].includes(gender)) &&
    Number.isInteger(avatar) &&
    avatar >= 1 &&
    avatar <= 16 &&
    Number.isSafeInteger(profileRev)
  );
}
function state(u) {
  const wins = ['wins', 'trial_wins'].flatMap((table, i) =>
    db
      .prepare('SELECT course,level,stars FROM ' + table + ' WHERE uid=?')
      .all(u.id)
      .filter((w) => catalog[w.course] && ops.offering(w.course).stage === (i ? 'trial' : 'formal')),
  );
  const last = Object.fromEntries(
    db
      .prepare('SELECT course,level FROM positions WHERE uid=?')
      .all(u.id)
      .map((p) => [p.course, p.level]),
  );
  const available = Object.fromEntries(
    Object.entries(catalog)
      .filter(([c]) => ops.visible(u.id, c))
      .map(([c, m]) => [c, { ...m, version: ops.offering(c).version, stage: ops.offering(c).stage }]),
  );
  const allowed = (c) => Object.hasOwn(available, c);
  const drafts = db
    .prepare('SELECT course,level,rev,format,payload FROM drafts WHERE uid=?')
    .all(u.id)
    .filter((d) => allowed(d.course) && d.format === available[d.course].format)
    .map(({ payload, ...d }) => ({ ...d, program: JSON.parse(payload) }));
  const filter = (o) => Object.fromEntries(Object.entries(o).filter(([c]) => allowed(c)));
  return {
    parent: !!u.parent, admin: !!u.admin,
    limited:!!u.limited, expiry:u.expiry, now:Date.now(),
    recording: !u.admin && ops.recording,
    name: u.name,
    profile: profile(u),
    tag: u.tag,
    vault: u.vault,
    rev: u.rev,
    recent: allowed(u.recent) ? u.recent : null,
    last: filter(last),
    wins: wins.filter((w) => allowed(w.course)),
    drafts,
    catalog: available,
    versions: filter(versions(u.id)),
  };
}
const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  );
  function send(status, obj = {}, headers = {}) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
    res.end(Buffer.isBuffer(obj) ? obj : JSON.stringify(obj));
  }
  function cookie(value, device = '',age=28800) {
    res.setHeader('Set-Cookie', [
      cookieName +
        '=' +
        value +
        '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
        (value ? age : 0) +
        (secure ? '; Secure' : ''),
      'paDevice=' +
        device +
        '; Path=/; SameSite=Strict; Max-Age=' +
        (value ? age : 0) +
        (secure ? '; Secure' : ''),
    ]);
  }
  function newSession(uid, pending = false, tag = random(), expires=0, portal='learn',deadline=0) {
    const sid = random(),
      device = random();
    db.prepare('INSERT INTO sessions(token,uid,tag,expiry,limited,portal) VALUES(?,?,?,?,?,?)').run(
      digest(sid + device),
      uid,
      tag,
      deadline || expires || Date.now() + (pending ? 900000 : 28800000), Number(!!expires),portal,
    );
    return { sid, tag, device };
  }
  try {
    let url = req.url.split('?')[0].replace(/^\/$/, '/index.html');
    if(['/op','/op/'].includes(url))url='/login.html';
    const post = req.method === 'POST';
    if (!post && req.method !== 'GET') return send(405);
    if (req.headers.host !== new URL(origin).host) return send(403);
    let body;
    if (post) {
      if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return send(403);
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > (['/api/study', '/api/draft'].includes(url) ? 210000 : 16384)) return send(413);
      }
      try {
        body = JSON.parse(raw);
      } catch {
        return send(400);
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return send(400);
    }
    const getCookie = (k) =>
      (req.headers.cookie || '')
        .split(/; */)
        .find((c) => c.startsWith(k + '='))
        ?.slice(k.length + 1) || '';
    const token = digest(getCookie(cookieName) + getCookie('paDevice'));
    if(post&&url==='/api/login'&&typeof body.password==='string'&&/^\d{6}$/.test(body.password)){
      if(body.portal!=='learn')return send(403);
      const [status,result]=family.redeem({name:body.name,code:body.password},token,newSession);
      if(status!==200)return send(status,result);
      cookie(result.sid,result.device,Math.max(1,Math.ceil((result.expires-Date.now())/1000)));
      return send(200,{tag:result.tag});
    }
    if(post&&url==='/api/signup')return send(...access.join(body));
    if (post && (url === '/api/login'||url==='/op/login')) {
      const { name, password } = body;
      if (
        typeof name !== 'string' ||
        !/^[a-zA-Z0-9_-]{3,24}$/.test(name) ||
        typeof password !== 'string' ||
        password.length > 128
      )
        return send(400);
      if(url==='/api/login'&&!['learn','parent'].includes(body.portal))return send(400);
      if (!allowed(name)) return send(429);
      const row = db.prepare('SELECT * FROM users WHERE name=? AND (admin=1 OR parent=1)').get(name);
      const hash = derive(password, row?.salt || random());
      if (!row?.active || !timingSafeEqual(hash, row.hash)) {
        if (!failures.has(name) && failures.size >= 500) failures.delete(failures.keys().next().value);
        failures.set(name, { n: (failures.get(name)?.n || 0) + 1, until: Date.now() + 60000 });
        return send(401);
      }
      const portal=url==='/op/login'?'op':body.portal==='parent'?'parent':'choose';
      if(portal==='op'?(!row.admin||!access.roles(row.id).length):
        !row.parent)return send(403);
      failures.delete(name);
      const { sid, device, tag } = transaction(db, () => {
        db.prepare('DELETE FROM sessions WHERE token=? OR expiry<=?').run(token, Date.now());
        return newSession(row.id,row.mustSetup,random(),0,portal);
      });
      cookie(sid, device);
      return send(200, { tag, setup: !!row.mustSetup, portal });
    }
    const u = db
      .prepare(
        'SELECT users.*,sessions.portal,sessions.tag,sessions.limited,sessions.expiry FROM sessions JOIN users ON uid=id WHERE token=? AND expiry>? AND active=1',
      )
      .get(token, Date.now());
    const publicFiles=['/login.html','/favicon.svg','/manifest.json','/signup.html','/adult.js','/avatars.js','/household.js','/family.css'];
    const op=u?.portal==='op',parent=u?.portal==='parent',choose=u?.portal==='choose',demo=u?.portal==='demo';
    const roles=op?access.roles(u.id):[];
    if(u){
      if(op&&(!u.admin||!roles.length)||((parent||choose||demo)&&!u.parent)||u.portal==='learn'&&(u.admin||u.parent))return send(403);
      if(u.portal==='learn'){
        if(!db.prepare('SELECT 1 FROM guardians g JOIN users a ON a.id=g.adult WHERE g.child=? AND a.parent=1 AND a.active=1').get(u.id))return send(401);
        u.name=u.nickname;
      }
      u.admin=op;u.parent=parent||choose;
    }
    if(!post&&url==='/op/home')url='/admin.html';
    if(!post&&url==='/admin.html'&&!op)return send(303,{},{Location:'/op'});
    if(!post&&publicFiles.includes(url))return send(200,assets.get(url),{'Content-Type':({html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',json:'application/json'})[url.split('.').pop()]+'; charset=utf-8'});
    if (!post && url === '/U1-1.html' && !catalog['command-car']) return send(410);
    if (!post && assets.has(url)) {
      if (!u && !['/login.html', '/favicon.svg', '/manifest.json'].includes(url))
        return send(303, {}, { Location: '/login.html' });
      const shared = [
        '/login.html',
        '/favicon.svg',
        '/manifest.json',
        '/profile.css',
        '/avatars.js',
        '/profile.js',
        '/setup.html',
      ];
      if (u?.mustSetup && !shared.includes(url)) return send(303, {}, { Location: '/setup.html' });
      if (u && !u.mustSetup && url === '/setup.html') return send(303, {}, { Location: '/index.html' });
      const report=u?.limited&&u.portal==='learn'&&['/family.html','/family.js'].includes(url);
      if(url.startsWith('/family.')&&!u?.parent&&!report)return url==='/family.html'?send(303,{},{Location:'/login.html?parent'}):send(403);
      if(op&&!shared.includes(url)&&!url.startsWith('/admin.')&&url!=='/review.js')return send(303,{},{Location:'/login.html'});
      if(url==='/review.js')shared.push(url);
      if(u?.parent&&!shared.includes(url)&&!url.startsWith('/family.'))return send(303,{}, {Location:'/family.html'});
      const staff = url.startsWith('/admin.');
      if (staff && !u?.admin) return send(403);

      const course = Object.keys(catalog).find((c) => '/' + catalog[c].entry === url);
      if (course && !ops.visible(u.id, course)) return send(403);
      const previous = course === 'bp-i03' && ops.offering(course).version === 'V0.2.0';
      const mime = {
        html: 'text/html',
        json: 'application/json',
        svg: 'image/svg+xml',
        js: 'text/javascript',
        css: 'text/css',
      };
      return send(200, previous ? oldPress : assets.get(url), {
        'Content-Type': (mime[url.split('.').pop()] || 'text/plain') + '; charset=utf-8',
      });
    }
    if (!u) return send(401);
    if (
      url.startsWith('/api/') &&
      req.headers['x-pa-tab'] !== u.tag
    )
      return send(403);
    if (!post && url === '/api/setup' && u.mustSetup)
      return send(200, { name: u.name, parent: !!u.parent, admin: !!u.admin, tag: u.tag, profileRev: u.profileRev, reset: !!u.nickname });
    if (u.mustSetup && !(post && ['/api/setup', '/api/logout'].includes(url))) return send(403);
    if(url==='/api/logout'&&post){
      db.prepare('DELETE FROM sessions WHERE token=?').run(token);cookie('');return send(200);
    }
    if((parent||choose)&&!u.mustSetup){
      const details=access.missing(u);
      if(post&&url==='/api/parent-profile')return send(...access.complete(u,body));
      if(details){
        if(!post&&url==='/api/account')return send(200,{parentSetup:details,choose,tag:u.tag});
        return send(403,{error:'请先补全家长信息。'});
      }
    }
    // 仅用本次会话的身份及所属家庭切换。授权截止时间固定，不续时。
    if(!post&&url==='/api/my-report'&&u.limited&&u.portal==='learn')
      return send(...family.report(u));
    if(post&&url==='/api/switch'){
      if(op||u.limited||!['choose','parent'].includes(body.portal)||Object.keys(body).length!==1)return send(403);
      const fromChild=u.portal==='learn';
      if(!fromChild&&!choose&&!demo&&!parent)return send(403);
      const adult=fromChild?db.prepare('SELECT adult FROM guardians WHERE child=?').get(u.id)?.adult:u.id;
      if(!adult||!db.prepare('SELECT 1 FROM users WHERE id=? AND active AND parent=1').get(adult))return send(403);
      const result=transaction(db,()=>{
        db.prepare('DELETE FROM sessions WHERE token=?').run(token);
        return newSession(adult,false,random(),0,body.portal,u.expiry);
      });
      cookie(result.sid,result.device);
      return send(200,{tag:result.tag,child:fromChild?u.id:null});
    }
    if(url==='/api/start'&&!(parent||choose))return send(403);
    if((parent||choose)&&post&&url==='/api/start'){
      const target=body.demo===true?u:access.mine(u,body.child);
      if(!target||target.mustSetup)return send(403);
      const result=transaction(db,()=>{
        db.prepare('DELETE FROM sessions WHERE token=?').run(token);
        return newSession(target.id,false,random(),0,target===u?'demo':'learn',u.expiry);
      });
      cookie(result.sid,result.device);return send(200,{tag:result.tag});
    }
    if(choose&&!u.mustSetup){
      if(!post&&url==='/api/account')return send(200,{choose:true,tag:u.tag,children:db.prepare('SELECT id,nickname,avatar,active FROM users JOIN guardians ON child=id WHERE adult=? AND NOT admin AND NOT parent').all(u.id)});
      return send(403);
    }
    if(demo&&!['/api/me','/api/draft','/api/progress'].includes(url))return send(403);
    if(url==='/api/review'&&!demo)return send(...review(u,roles,body));
    if(parent&&post&&url==='/api/family'){
      if(body.action==='add')return send(...access.join(body,u));
      if(body.action==='editChild')return send(...access.change(u,body));
    }
    if(u.parent&&!['/api/account','/api/setup','/api/profile','/api/logout','/api/password','/api/family'].includes(url))return send(403);
    if(u.portal==='learn'&&!['/api/me','/api/progress','/api/draft','/api/study','/api/ranking','/api/logout','/api/lease'].includes(url))return send(403);
    if(url==='/api/family')return send(...family.request(u,body));
    if(!post&&url==='/api/lease'&&u.limited)return send(200,{expiry:u.expiry,now:Date.now()});
    if (url === '/api/admin') {
      if (!u.admin || req.headers['x-pa-tab'] !== u.tag) return send(403);
      const system=roles.includes('system'),operator=roles.includes('operator');
      if(body?.action==='invite')return system?send(...access.invite(u,body)):send(403);
      if(body&&['disable','enable'].includes(body.action))return system?send(...access.status(u,body)):send(403);
      if(body&&!(operator&&['snapshot','course','note'].includes(body.action)))return send(403);
      if(body)return send(...ops.admin(u,body));
      const [status,d]=ops.admin(u);
      if(!operator)Object.assign(d,{users:[],courses:[],events:[],notes:[],design:{}});
      if(!system)Object.assign(d,{audit:[],backup:null});
      if(system)d.accounts=db.prepare(`SELECT c.id,c.active,
        coalesce(c.nickname,'待补资料')||' · '||coalesce('家长 '||a.name,'未关联')||' · '||c.name AS name
        FROM users c LEFT JOIN guardians g ON g.child=c.id LEFT JOIN users a ON a.id=g.adult
        WHERE NOT c.admin AND NOT c.parent ORDER BY c.id`).all();
      return send(status,{...d,system,operator});
    }
    if (!post && url === '/api/account')
      return send(200, { name:u.name,parent,admin:op,roles,tag:u.tag,profile: profile(u) });
    // 切换工作台仅改变当前页面。权限和写入归属均来自本次会话。
    if (op && !['/api/setup','/api/profile','/api/password','/api/logout'].includes(url))
      return send(403);
    if (post && url === '/api/password') {
      const { current, password } = body;
      if (Object.keys(body).length !== 2 || typeof current !== 'string' || typeof password !== 'string' ||
          current.length > 128 || !current || password.trim().length < 10 || password.length > 128 || current === password)
        return send(400, { error: 'format' });
      const key = u.id;
      const now = Date.now();
      for(const [id,value] of passwordFailures) if(value.until <= now) passwordFailures.delete(id);
      if ((passwordFailures.get(key)?.n || 0) >= 8) return send(429);
      if (!timingSafeEqual(derive(current, u.salt), u.hash)) {
        passwordFailures.set(key, { n: (passwordFailures.get(key)?.n || 0) + 1, until: Date.now()+60000 });
        return send(400, { error: 'current' });
      }
      passwordFailures.delete(key);
      const salt = random(), hash = derive(password, salt);
      // 保留本浏览器标签，轮换两枚会话凭证。旧凭证即使在同一浏览器也不可复用。
      const {sid,device} = transaction(db, () => {
        db.prepare('UPDATE users SET hash=?,salt=? WHERE id=?').run(hash, salt, u.id);
        db.prepare('DELETE FROM sessions WHERE uid=? OR uid IN (SELECT child FROM guardians WHERE adult=?)').run(u.id,u.id);
        return newSession(u.id,false,u.tag,0,u.portal);
      });
      cookie(sid,device);
      return send(200);
    }
    if (!post && url === '/api/ranking') {
      if (!u.sharing) return send(403, { error: 'private', profileRev: u.profileRev });
      const course = new URL(origin + req.url).searchParams.get('course') ?? 'all';
      const board = ranking(u.id, course);
      return board ? send(200, board) : send(404);
    }
    if (post && url === '/api/sharing') {
      if (
        Object.keys(body).length !== 2 ||
        typeof body.sharing !== 'boolean' ||
        !Number.isSafeInteger(body.profileRev)
      )
        return send(400);
      const updated = db
        .prepare('UPDATE users SET sharing=?,profileRev=profileRev+1 WHERE id=? AND profileRev=?')
        .run(Number(body.sharing), u.id, body.profileRev);
      if (!updated.changes) return send(409);
      return send(200, profile({ ...u, sharing: body.sharing, profileRev: u.profileRev + 1 }));
    }
    if (post && url === '/api/study') return send(...ops.study(u.id, body));
    if (post && url === '/api/draft') return send(...ops.draft(u.id, body));
    if (!post && url === '/api/me') return send(200,demo?{...state(u),demo:true,recording:false}:state(u));
    if (!post) return send(404);
    if (url === '/api/setup' || url === '/api/profile') {
      const initial = url === '/api/setup';
      if (initial !== !!u.mustSetup) return send(403);
      const reset = initial && !!u.nickname;
      const keys = reset ? ['profileRev'] : ['nickname', 'gender', 'avatar', 'profileRev', 'sharing'];
      if ((u.admin||u.parent) && Object.hasOwn(body,'sharing')) return send(403);
      if (Object.hasOwn(body, 'sharing') && typeof body.sharing !== 'boolean') return send(400);
      if (initial) keys.push('password');
      if (Object.keys(body).some((k) => !keys.includes(k)) || (!reset && !validProfile(body,u.parent))) return send(400);
      if (body.profileRev !== u.profileRev) return send(409);
      const { nickname, gender, avatar } = reset ? u : body;
      const sharing = body.sharing ?? !!u.sharing;
      const update = () => {
        const result = db
          .prepare(
            'UPDATE users SET nickname=?,gender=?,avatar=?,sharing=?,profileRev=profileRev+1 WHERE id=? AND profileRev=?',
          )
          .run(nickname, u.parent?null:gender, avatar, Number(sharing), u.id, u.profileRev);
        if (result.changes !== 1) throw Error('profile changed');
      };
      if (initial) {
        const pw = body.password;
        if (
          typeof pw !== 'string' ||
          pw.trim().length < 10 ||
          pw.length > 128 ||
          timingSafeEqual(derive(pw, u.salt), u.hash)
        )
          return send(400, { error: 'password' });
        const salt = random(),
          hash = derive(pw, salt);
        const { sid, device, tag } = transaction(db, () => {
          update();
          db.prepare('UPDATE users SET mustSetup=0,salt=?,hash=? WHERE id=?').run(salt, hash, u.id);
          db.prepare('DELETE FROM sessions WHERE uid=? OR uid IN (SELECT child FROM guardians WHERE adult=?)').run(u.id,u.id);
          return newSession(u.id,false,random(),0,u.portal);
        });
        cookie(sid, device);
        return send(200, { tag });
      }
      transaction(db, update);
      return send(200, profile({ ...body, sharing, profileRev: u.profileRev + 1 }));
    }
    if (url !== '/api/progress') return send(404);
    const { wins, positions, rev } = body;
    if (
      Object.keys(body).some((k) => !['wins', 'positions', 'rev'].includes(k)) ||
      !Array.isArray(wins) ||
      wins.length > levelCount ||
      !wins.every((w) => w && valid(w) && w.stars === catalog[w.course].awards[w.level]) ||
      !Array.isArray(positions) ||
      positions.length > courses.length ||
      !positions.every((p) => p && valid(p) && Number.isSafeInteger(p.rev) && p.rev >= 0) ||
      new Set(positions.map((p) => p.course)).size !== positions.length ||
      !Number.isSafeInteger(rev) ||
      rev < 0
    )
      return send(400);
    const blocked = [
      ...new Set(
        [...wins, ...positions]
          .filter((x) => !ops.visible(u.id, x.course) || (x.phase ?? 'formal') !== ops.offering(x.course).stage)
          .map((x) => x.course),
      ),
    ];
    if (blocked.length) return send(409, { blocked });
    const result = transaction(db, () => {
      const awards = ['wins', 'trial_wins'].map((table) =>
        db.prepare(
          'INSERT INTO ' +
            table +
            ' VALUES(?,?,?,?,?) ON CONFLICT(uid,course,level) DO UPDATE SET stars=excluded.stars,updated=excluded.updated WHERE excluded.stars>' +
            table +
            '.stars',
        ),
      );
      for (const w of wins) {
        const inserted = awards[Number(w.phase === 'trial')].run(u.id, w.course, w.level, w.stars, Date.now());
        if (!u.admin && !ops.recording && inserted.changes)
          db.prepare('INSERT OR IGNORE INTO legacy VALUES(?,?,?,?)').run(
            u.id,
            w.course,
            w.level,
            w.phase || 'formal',
          );
      }
      // 每门课独立做条件写入。全站续学卡单独比较版本，旧补传不能覆盖新的选择。
      const before = versions(u.id),
        accepted = [];
      for (const p of positions) {
        if ((before[p.course] || 0) !== p.rev) continue;
        db.prepare('INSERT OR REPLACE INTO positions VALUES(?,?,?,?)').run(u.id, p.course, p.level, p.rev + 1);
        accepted.push(p.course);
      }
      const latest = positions.at(-1);
      const moved =
        !!latest &&
        accepted.includes(latest.course) &&
        !!db.prepare('UPDATE users SET recent=?,rev=rev+1 WHERE id=? AND rev=?').run(latest.course, u.id, rev)
          .changes;
      return {
        moved,
        accepted,
        versions: versions(u.id),
        rev: db.prepare('SELECT rev FROM users WHERE id=?').get(u.id).rev,
      };
    });
    send(200, result);
  } catch (e) {
    console.error('请求未完成', e.code || e.name);
    if (!res.headersSent) send(500);
  }
});
server.listen(port, '127.0.0.1', () => console.log('READY', origin));
