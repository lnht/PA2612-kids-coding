import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initial, apply, judge } from './src/world.mjs';
import { takeShot, shutterIndex } from './src/festival.mjs';
import { report } from './src/run-report.mjs';
const read = name => JSON.parse(readFileSync(new URL('./src/' + name + '.json',import.meta.url)));
const levels = [...read('levels').levels.slice(0,5),...read('festival')];
function run(n, rows, photo = true) {
  const level = levels[n-1];
  level.actors = ['甲','乙',level.roles[2] === 'o' ? '摄影师' : '丙'];
  const s = initial(level);
  let execution = {ok:true};
  for (const row of rows) {
    execution = apply(s,row,row.map((key,i)=>key ? 'block'+i : null));
    if (!execution.ok) break;
    const f = s.frames.at(-1);
    if (photo && level.manual && shutterIndex(level,f)>=0) takeShot(s,f);
  }
  const before = JSON.stringify(s);
  const result = report(s,execution);
  assert.equal(JSON.stringify(s),before,'diagnostics changed the attempt');
  const verdict = judge(s,execution);
  assert.equal(verdict.ok,result.entries.every(e=>e.state==='ok') &&
    (!level.manual || level.targets.every((_,i)=>s.album[i])),level.id+' '+JSON.stringify(rows));
  return result;
}
const rows = l => Array.from({length:l.beats},(_,i)=>(l.model||l.example).map(col=>col[i]));
let mutations = 0;
for (const l of levels) {
  const good = rows(l);
  assert.equal(run(l.number,good).entries.filter(e=>e.state==='ok').length,l.beats);
  assert.equal(run(l.number,[...good,good[0]]).entries.at(-1).state,'extra');
  assert.equal(run(l.number,good.slice(0,1)).entries[1].state,'blocked');
  for(const [k,row] of good.entries()) for (const [i,key] of row.entries()) {
    if (i<l.fixed) continue;
    for (const replacement of l.actions) {
      if (key===replacement) continue;
      const bad = rows(l);
      bad[k][i] = replacement;
      const r = run(l.number,bad);
      assert.equal(r.entries.length,l.beats);
      for (const e of r.entries) assert.doesNotMatch(e.text,/undefined|null|\{[012]\}/);
      mutations++;
    }
  }
}
const example = ['clap clap clap','swap swap rest','swap rest swap','kick rest rest','rest rest kick',
  'rest kick rest','twist wave kick','crouch crouch crouch','jump jump jump','pose pose pose'].map(line=>line.split(' '));
const r = run(15,example);
assert.equal(r.summary,'8拍正确 · 2拍要改 · 拍照完成');
assert.match(r.entries[1].text,/甲和乙换位正确。丙用了「等一拍」，改成「挥挥手」/);
assert.match(r.entries[2].text,/甲和丙换位正确。乙用了「等一拍」，改成「挥挥手」/);
const noPhoto = run(15,rows(levels[14]),false);
assert.equal(noPhoto.summary,'未通过 · 第9拍没有拍照');
assert.equal(noPhoto.entries[8].state,'missed');
assert.equal(noPhoto.entries[9].state,'ok');
assert.equal(run(15,example,false).summary,'未通过 · 第9拍没有拍照 · 2拍要改');
assert.equal(run(16,rows(levels[15]),false).summary,'未通过 · 第7拍、第12拍没有拍照');
assert.equal(run(11,rows(levels[10]),false).summary,'未通过 · 第6拍没有拍照');
assert.match(noPhoto.entries[8].camera,/重播补拍/);
const blocked = run(15,[example[0],['swap','swap',undefined]]);
assert.equal(blocked.entries[1].state,'blocked');
assert.equal(blocked.entries[2].state,'pending');
const drift = rows(levels[13]);
drift[1]=['wave','swap','swap'];
drift[2]=['swap','swap','wave'];
const affected = run(14,drift);
assert.deepEqual(affected.entries.map(e=>e.state),['ok','ok','error','ok','linked','linked','linked','ok']);
assert.match(affected.entries[4].text,/第3拍/);
console.log('PASS 16 levels,',mutations,'single-block changes, multiple errors, missed photo, stopped and linked beats');

// The soloist may jump on beat 5 or beat 7. Only one of those is the photo opportunity.
for (const reverse of [false,true]) {
  const level = levels[15], steps = rows(level);
  if (reverse) [steps[4],steps[6]] = [steps[6],steps[4]];
  const s = initial(level), beat = reverse ? 5 : 7;
  for (const row of steps) {
    assert(apply(s,row,[]).ok);
    const n = s.frames.length;
    if (n === beat) {
      assert.equal(report(s).entries.at(-1).camera,'现在拍照');
      assert.equal(report(s).entries.at(-1).state,'ok');
    }
    if (n === beat+1) assert.equal(report(s).entries[beat-1].state,'missed');
  }
  assert.equal(report(s).entries.at(-1).state,'ok');
  assert.equal(report(s,{ok:true}).summary,'未通过 · 第'+beat+'拍、第12拍没有拍照');
  assert(!report(s,{ok:true},{start:4,end:12}).entries.some(e=>e.camera || e.state==='missed'));
  s.album[0] = {...s.frames[beat-1]};
  assert.equal(report(s,{ok:true}).summary,'未通过 · 第12拍没有拍照');
  assert.match(report(s,{ok:true}).entries[beat-1].camera,/已保留/);
  takeShot(s,s.frames.at(-1));
  assert(judge(s,{ok:true}).ok);
  assert(!report(s,{ok:true}).missed);
}
console.log('PASS solo photo on 5 or 7, final shutter open, rehearsal, retained shot and retry');
