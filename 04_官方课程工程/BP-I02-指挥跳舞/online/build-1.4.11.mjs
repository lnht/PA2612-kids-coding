// Mount exactly the reviewed offline page into the verified V1.4.10 family site.
// Never assemble from an in-progress platform checkout or any user data.
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  existsSync,
  utimesSync,
  chmodSync,
} from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { playable, plain } from '../src/tasks.mjs';
const here = dirname(fileURLToPath(import.meta.url)),
  course = dirname(here);
const sha = (b) => createHash('sha256').update(b).digest('hex');
const base = resolve(process.argv[2]),
  out = resolve(process.argv[3]);
const edition = 'PA2612-online-V1.4.11';
const sums = read(join(base, 'SHA256SUMS'), 'utf8');
assert.equal(sha(sums),'45c7dbb6567ca47798868dad828c7002f2c20b7b236e5beb05cf77d7a17322dc','unexpected V1.4.10 baseline');
const files = {};
for (const line of sums.trim().split('\n')) {
  const [sum, f] = line.split('  '),
    bytes = read(join(base, f));
  assert.equal(sha(bytes), sum, f);
  files[f] = bytes;
}
const local = join(course,'dist/V0.8.6/少儿编程教学平台/bp-i02.html');
const html = read(existsSync(local) ? local : join(here,'bp-i02-V0.8.6.html'),'utf8');
assert(html.includes('paStudy') && html.includes('spotlight-photo'));
function once(s, from, to) {
  const pieces = s.toString().split(from);
  assert.equal(pieces.length, 2, from);
  return pieces.join(to);
}
function patch(f, from, to) {
  files[f] = once(files[f], from, to);
}
function json(f) {
  return JSON.parse(read(join(course, 'src', f + '.json')));
}
const { actors, levels, storageKey } = json('levels');
const current = [
  ...new Map([...levels, ...json('trials'), ...json('festival')].map((l) => [l.number, l])).values(),
];
assert.deepEqual(
  current.map((l) => l.number),
  Array.from({length:16},(_,i)=>i+1),
);
const id = 'bp-i02',
  entry = id + '.html',
  title = '森林劲舞团';
const grading = json('awards');
const awards = Object.fromEntries(current.map(l=>[l.id,grading[l.id].stars]));
const total = Object.values(awards).reduce((x,y)=>x+y,0);
assert.equal(total,25);
const catalog = JSON.parse(files['catalog.json']),
  design = JSON.parse(files['design.json']);
assert.equal(Object.keys(catalog).length,6);
assert.deepEqual(catalog[id].awards,awards);
assert.equal(catalog[id].key,storageKey);
catalog[id].releases=['V0.8.6'];
files['catalog.json']=JSON.stringify(catalog,null,2);
const questions = [
  '哪块积木应该先亮？',
  '蹲下前后分别做什么？',
  '你站在几号位，要怎么问好？',
  '原舞接下来做了什么？',
  '原舞最后做了什么？',
  '哪一拍两位舞伴的动作第一次不一样？',
  '领舞上一拍做了什么？',
  '谁要拍照？两张照片分别拍什么？',
  '如果换个人先跳，应该在哪一拍按下快门？',
  '现在谁站在2号位？哪个位置空着？',
  '两只手在哪一拍碰到一起？',
  '阿旺应该跟着谁做上一拍的动作？',
  '谁还没有跳过？哪种招牌动作还没人选？',
  '换好队形后，谁站在1号位？',
  '三人一起蹲下以后，你要准备做什么？',
  '如果换个方向轮流跳，第一张照片要提前还是推后？',
];
const dimensions = read(join(course, '教学设计/森林劲舞团难度-V0.8.6.csv'), 'utf8').trim().split(/\r?\n/);
design[id] = {};
for (const [i, l] of current.entries()) {
  const fill = (s) => s.replace(/\{([012])\}/g, (_, i) => actors[i]).replaceAll('<br>', '\n');
  const dims = dimensions[l.number].split(',').slice(6, 12).map(Number);
  assert(dims.length === 6 && dims.every(Number.isInteger));
  design[id][l.id] = {
    number: l.number,
    title: l.title,
    goal: fill(l.focus),
    task: plain(playable(l, actors)),
    mode: '积木编程',
    question: questions[i],
    guide: fill(l.help),
    solution: fill(l.hint),
    dims,
    basis: grading[l.id].basis,
    difficulty: grading[l.id].difficulty,
    reward: grading[l.id].reward,
    source: '森林劲舞团 V0.8.6 · ' + l.id,
  };
}
files['design.json'] = JSON.stringify(design, null, 2);
const scripts = ['avatars', 'profile', 'drafts', 'study', 'sync']
  .map((n) => '<script src="/' + n + '.js"></script>')
  .join('');
assert.equal(html.split('<script>').length, 3);
files['web/' + entry] = html.replaceAll('<script>', '<script type="text/pa-course">');
patch(
  'web/' + entry,
  '</head>',
  '<style>html:not(.ready) body{visibility:hidden}</style><link rel="stylesheet" href="/profile.css"></head>',
);
patch('web/' + entry, '</body>', scripts + '</body>');
patch('web/' + entry, '()=>globalThis.localStorage', '()=>window.paStore');
// Preserve the exact return link, CSS and family notice from the running site.
const guide = v => read(resolve(course,'../../01_wiki/课程设计/第2课森林劲舞团家长宝典-'+v+'.html'),'utf8');
const oldGuide = guide('V1.0.1');
let newGuide = guide('V1.1.0');
const family = 'family.bp-i02.html';
const live = files[family].toString();
function adapt(page) {
  return page.replace('<header>', '<header><a class="return-family" href="/family.html#bp-i02">‹ 返回家长端</a>')
    .replace('</style>', '.return-family{grid-row:1;grid-column:1/-1;padding-top:6px;font-size:14px;text-decoration:none} @media(min-width:680px){header{row-gap:0}.chapters,#open-toc,header h1{grid-row:2}} </style>');
}
assert(adapt(oldGuide)===live,'family adapter changed');
files[family]=adapt(newGuide);
assert(files[family].includes('未通过 · 第9拍没有拍照'));
delete files['README-BP-I02-V0.8.2.md'];
files['README-BP-I02-V0.8.6.md']=read(join(here,'README-V0.8.6.md'));

files.SHA256SUMS = Object.keys(files)
  .sort()
  .map((k) => sha(files[k]) + '  ' + k + '\n')
  .join('');
const dest = join(out, edition);
mkdirSync(out, { recursive: true });
assert(!existsSync(dest + '.zip'));
mkdirSync(dest);
for (const [k, v] of Object.entries(files)) {
  const p = join(dest, k);
  mkdirSync(dirname(p), { recursive: true });
  write(p, v);
  chmodSync(p, 0o644);
  utimesSync(p, 1704067200, 1704067200);
}
execFileSync(
  'zip',
  [
    '-DXq',
    edition + '.zip',
    ...Object.keys(files)
      .sort()
      .map((k) => edition + '/' + k),
  ],
  { cwd: out, env: { ...process.env, TZ: 'UTC' } },
);
console.log(sha(read(dest + '.zip')), edition);
