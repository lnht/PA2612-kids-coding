// Online presentation patch. Preserve the course IDs, awards, drafts and release history.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const sha = b => require('node:crypto').createHash('sha256').update(b).digest('hex');
const base = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
const name = 'PA2612-online-V1.4.3', dest = path.join(out, name);
const manifest = fs.readFileSync(path.join(base,'SHA256SUMS'),'utf8');
assert.equal(sha(manifest),'372173d556c66e83bd5ae101b1079f8bf4442e38ade111c45bb29ed894fb0a58');
const files = {};
for (const line of manifest.trim().split('\n')) {
  const [hash, key] = line.split('  ');
  files[key] = fs.readFileSync(path.join(base,key));
  assert.equal(sha(files[key]),hash,key);
}
function edit(file, from, to, count = 1) {
  const pieces = files[file].toString().split(from);
  assert.equal(pieces.length - 1, count, file + ' ' + from.slice(0,60));
  files[file] = pieces.join(to);
}
const catalog=JSON.parse(files['catalog.json']);
const guides=[
  ['bp-i02','第2课森林劲舞团家长说明-V1.0.0.html','42b3e9c1b6691f8b40dca5f2847ee684fc04015ea9352cfa08f93fb63b0fbcf3'],
  ['bp-i03','第3课星光印刷坊家长说明-V1.7.1.html','74246221e9c3842169019fe7020892dcd58144d5a0e485e9ba3df867b6efd860'],
];
for(const [id,source,hash] of guides){
  const html=fs.readFileSync(path.join(__dirname,'../../../01_wiki/课程设计',source),'utf8');
  assert.equal(sha(html),hash);
  const levels=[...html.matchAll(/<article id="(l\d+)" data-level-id="([^"]+)"/g)];
  assert.deepEqual(levels.map(m=>m[2]),Object.keys(catalog[id].awards));
  levels.forEach((m,i)=>assert.equal(m[1],'l'+String(i+1).padStart(2,'0')));
  files['family.'+id+'.html']=html.replace('<header>', '<header><a class="return-family" href="/family.html#'+id+'">‹ 返回家长端</a>')
    .replace('</style>', '.return-family{grid-row:1;grid-column:1/-1;padding-top:6px;font-size:14px;text-decoration:none} @media(min-width:680px){header{row-gap:0}.chapters,#open-toc,header h1{grid-row:2}} </style>');
}
edit('server.cjs',"'adult.js','signup.html'", "'family.bp-i02.html','family.bp-i03.html','adult.js','signup.html'");
edit('server.cjs',"      const shared = [",`      const guide = /^\\/family\\.(bp-i02|bp-i03)\\.html$/.exec(url);
      if (guide) {
        if (!parent || u.limited || u.mustSetup || access.missing(u)) return send(403);
        const children=db.prepare('SELECT child FROM guardians WHERE adult=?').all(u.id);
        if (!children.some(c=>ops.visible(c.child,guide[1]))) return send(403);
      }
      const shared = [`);
edit('family.js','function levelRow(l,i,m,open){',`function guideLink(m,i){
  if(limited||!['bp-i02','bp-i03'].includes(m.course))return '';
  const anchor=i==null?'':'#l'+String(i+1).padStart(2,'0');
  return '<a class="parent-guide" href="/family.'+m.course+'.html'+anchor+'">'+(anchor?'本关家长说明':'家长说明')+' ›</a>';
}
function levelRow(l,i,m,open){`);
edit('family.js','<div class="title"><h2>关卡表现</h2></div>',
  '<div class="row title"><h2>关卡表现</h2>${guideLink(m)}</div>');
edit('family.js','</button>`}</details>', '</button>`}${guideLink(m,i)}</details>');
edit('family.js','    draw();\n    const digits=',`    const returnTo=location.hash.slice(1);
    if(!limited && ['bp-i02','bp-i03'].includes(returnTo)){
      course=returnTo;history.replaceState(null,'',location.pathname);
    }
    draw();
    const digits=`);
files['family.css']+='\n.parent-guide{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border-radius:14px;background:#e4f3db;color:#205838;font-weight:700;text-decoration:none;font-size:15px}.levels .parent-guide{margin:5px 4px}\n';
const keys=Object.keys(files).sort();
files.SHA256SUMS=keys.map(k=>sha(files[k])+'  '+k+'\n').join('');
fs.mkdirSync(out,{recursive:true});
assert(!fs.existsSync(dest+'.zip'));
fs.mkdirSync(dest);
for (const [key,b] of Object.entries(files)) {
  const f=path.join(dest,key);
  fs.mkdirSync(path.dirname(f),{recursive:true});
  fs.writeFileSync(f,b); fs.chmodSync(f,0o644); fs.utimesSync(f,1704067200,1704067200);
}
execFileSync('zip',['-DXq',name+'.zip',...Object.keys(files).sort().map(k=>name+'/'+k)],{cwd:out,env:{TZ:'UTC',PATH:process.env.PATH}});
console.log(sha(fs.readFileSync(dest+'.zip')),dest);
