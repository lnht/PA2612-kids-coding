// Mount exactly the reviewed offline page into the verified V1.3.2 family site.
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
const edition = 'PA2612-online-V1.3.2-BP-I02-V0.7.1';
const sums = read(join(base, 'SHA256SUMS'), 'utf8');
assert(
  [
    '1767bec95c9a3f941d2a6f4d8972aaa57bfbacdc2675874e4228359352644c5c',
    'd7fabbe60873e66027115d6a1a1c4093c90e8a073725cc81fd9f8fd38eacb2e9',
  ].includes(sha(sums)),
  'unexpected V1.3.2 base',
);
const files = {};
for (const line of sums.trim().split('\n')) {
  const [sum, f] = line.split('  '),
    bytes = read(join(base, f));
  assert.equal(sha(bytes), sum, f);
  if (!/^README-V1\.(2\.[01]|3\.[01])\.md$/.test(f)) files[f] = bytes;
}
const html = read(
  existsSync(join(here, 'bp-i02-V0.7.1.html'))
    ? join(here, 'bp-i02-V0.7.1.html')
    : join(course, 'dist/V0.7.1/少儿编程教学平台/bp-i02.html'),
  'utf8',
);
assert.equal(sha(html), '755e1d8cd93dc1dded774d389808b132fe868b4d1893e4710b8f26973a4e8248');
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
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16],
);
const id = 'bp-i02',
  entry = id + '.html',
  title = '森林劲舞团';
const awards = Object.fromEntries(current.map((l) => [l.id, 1]));
const catalog = JSON.parse(files['catalog.json']),
  design = JSON.parse(files['design.json']);
const meta = { entry, title, key: storageKey, awards, releases: ['V0.7.1'], format: 1 };
const ordered = Object.entries(catalog);
assert.equal(ordered.length, 4);
ordered.splice(1, 0, [id, meta]);
files['catalog.json'] = JSON.stringify(Object.fromEntries(ordered), null, 2);
const questions = [
  '哪块积木应该先亮？',
  '蹲下前后分别做什么？',
  '你站在几号位，要怎么问好？',
  '原舞接下来做了什么？',
  '原舞最后做了什么？',
  '拍手以后，还没做什么就走了？',
  '领舞上一拍做了什么？',
  '哪一拍两人都跳起来了？',
  '如果换个人先跳，应该在哪一拍按下快门？',
  '现在谁站在2号位？哪个位置空着？',
  '两只手在哪一拍碰到一起？',
  '下一个轮到几号位的人跳？',
  '换好队形后，谁站在1号位？',
  '如果换个方向轮流跳，第一张照片要提前还是推后？',
];
const dimensions = read(join(course, '教学设计/森林劲舞团难度-V0.7.0.csv'), 'utf8').trim().split(/\r?\n/);
const old = { 6: [1, 1, 0, 0, 1, 1], 8: [0, 1, 2, 0, 1, 0], 12: [1, 2, 2, 2, 1, 1] };
design[id] = {};
for (const [i, l] of current.entries()) {
  const fill = (s) => s.replace(/\{([012])\}/g, (_, i) => actors[i]).replaceAll('<br>', '\n');
  const dims = old[l.number] || dimensions[l.number].split(',').slice(6, 12).map(Number);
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
    basis: fill(l.focus),
    source: '森林劲舞团 V0.7.1 · ' + l.id,
  };
}
files['design.json'] = JSON.stringify(design, null, 2);
const src = files['web/index.html'].toString().match(/var GAMES = (.*);/)[1];
const cards = JSON.parse(src);
assert.equal(cards[0].file, 'bp-i01.html');
cards.splice(1, 0, {
  name: title,
  by: '第 2 课 · 顺序与表示',
  file: entry,
  icon: 'dance',
  theme: 'blue',
  tip: '排舞步、换队形，拍下精彩瞬间',
  progress: { key: storageKey, format: 'drafts-stars-v1', reader: 'stars', total: 14, awards },
});
patch('web/index.html', src, JSON.stringify(cards));
patch('web/index.html','var ICONS = {',`var ICONS = {
 dance:'<svg viewBox="0 0 80 80" aria-hidden="true"><g stroke="#35376b" stroke-width="4" stroke-linejoin="round"><path d="M24 56V18L65 9v39h-6V25l-29 6v25Z" fill="#8c80e8"/><ellipse cx="19" cy="58" rx="12" ry="9" transform="rotate(-18 19 58)" fill="#ffad39"/><ellipse cx="54" cy="50" rx="12" ry="9" transform="rotate(-18 54 50)" fill="#ffad39"/></g><path fill="#ffb32b" d="m10 13 3 7 6 2-6 2-3 7-2-7-6-2 6-2zm58 42 3 7 7 3-7 2-3 7-2-7-7-2 7-3z"/></svg>',`);

const manifest = JSON.parse(files['web/manifest.json']);
manifest.description = cards.map((c) => c.name).join('、');
files['web/manifest.json'] = JSON.stringify(manifest, null, 2);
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
// Instrument only a complete performance. Preview and rehearsal use independent paths.
patch(
  'web/' + entry,
  'let r=NI(je,s);Ui=null',
  'let r=NI(je,s);window.paStudy?.attempt(ee.id,r.ok,r.message,()=>Ns.workspaces.save(Ae),Ae);Ui=null',
);
// Preserve lesson numbers when two challenge levels are still being designed.
patch(
  'family.cjs',
  'return {id,title:l.title,goal:l.goal',
  'return {id,number:l.number,title:l.title,goal:l.goal',
);
patch('family.js', "'上次学到第 '+(at+1)", "'上次学到第 '+(m.levels[at].number??at+1)");
patch('family.js', '${i+1}. ${safe(l.title)}', '${l.number??i+1}. ${safe(l.title)}');
patch(
  'family.js',
  'const icons={',
  'const icons={\'bp-i02\':\'<path d="M9 17V5l12-3v13M9 9l12-3"/><circle cx="6" cy="17" r="3"/><circle cx="18" cy="15" r="3"/>\',',
);
patch(
  'admin.analysis.js',
  'n: i + 1, design: data.design[c.course][level]',
  'n: data.design[c.course][level].number ?? i + 1, design: data.design[c.course][level]',
);
patch(
  'drafts.js',
  'const number=Object.keys(me.catalog[r.course].awards).indexOf(r.level)+1;',
  'const number=(r.course==="bp-i02"&&({places:14,concert:16})[r.level])||Object.keys(me.catalog[r.course].awards).indexOf(r.level)+1;',
);
files['README-BP-I02-V0.7.1.md'] = read(join(here, 'README-V0.7.1.md'));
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
