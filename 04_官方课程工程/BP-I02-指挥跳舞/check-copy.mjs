// Validate the actual reference text against the action names and scoring rules.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initial, apply, judge, names } from './src/world.mjs';
import { glyph } from './src/action-icons.js';
const { levels, actors } = JSON.parse(readFileSync(new URL('./src/levels.json', import.meta.url)));
const keys = new Set(levels.flatMap((l) => l.actions));
const icons = new Set();
for (const key of keys) {
  const icon = decodeURIComponent(glyph(key));
  assert.match(icon, /^data:image\/svg\+xml.*<svg /);
  assert.doesNotMatch(icon, /<text|\p{Script=Han}|<image|<foreignObject/iu);
  icons.add(icon);
}
assert.equal(keys.size, 10);
assert.equal(icons.size, keys.size);
function play(level, rows) {
  const scene = initial({ ...level, actors });
  let result = { ok: true };
  for (const row of rows) {
    result = apply(scene, row, scene.frames.length);
    if (!result.ok) break;
  }
  return judge(scene, result);
}
for (const l of levels) {
  assert.equal(l.photos.length, l.labels.length, l.id);
  for (const k of ['story', 'goal', 'help', 'hint', 'focus', 'coach', 'short'])
    assert.ok(l[k]?.trim(), l.id + ' ' + k);
  const lanes = l.hint
    .split('<br>')
    .slice(0, l.roles.length)
    .map((line, index) => {
      const prefix = l.roles.length > 1 ? '{' + index + '}　' : '';
      assert.ok(line.startsWith(prefix), l.id);
      return line
        .slice(prefix.length)
        .split('。')[0]
        .split(' → ')
        .map((word) => {
          const key = l.actions.find((k) => names[k] === word);
          assert.ok(key, l.id + ' ' + word);
          return key;
        });
    });
  assert.equal(lanes.length, l.roles.length);
  assert.ok(lanes.every((lane) => lane.length === l.beats));
  assert.equal(
    play(
      l,
      lanes[0].map((_, i) => lanes.map((lane) => lane[i])),
    ).ok,
    true,
    l.id,
  );
}
function feedback(id, seq, beat, pattern) {
  const v = play(
    levels.find((l) => l.id === id),
    seq.split(' ').map((row) => row.split(',')),
  );
  assert.equal(v.ok, false, id);
  assert.equal(v.beat, beat, id);
  assert.match(v.message, pattern, id);
}
feedback('greeting', 'left wave right pose', 2, /1号位.*拍手/);
feedback('greeting', 'right clap left pose', 2, /3号位.*挥手/);
feedback('filling', 'clap crouch clap pose', 3, /跳起来/);
feedback('filling', 'jump crouch clap clap', 4, /最后一拍要摆个造型/);
feedback('echo', 'jump clap crouch wave', 1, /照着原来的顺序/);
feedback('rewind', 'wave crouch clap jump', 1, /倒过来跳/);
feedback('rewind', 'jump clap wave crouch', 3, /原舞第 2 拍/);
feedback('greeting', 'left clap clap pose', 3, /1号位走回2号位/);
feedback('missing', 'right clap jump clap pose', 4, /3号位走回2号位/);
feedback('spotlight', 'left clap right right jump jump pose', 6, /3号位走回2号位/);
feedback('spotlight', 'left clap right jump right left pose', 5, /第四拍.*走到3号位/);
feedback('spotlight', 'right jump left jump left right pose', 5, /第四拍.*走到1号位/);
feedback('mixup', 'left kick', 2, /位置对了.*挥挥手/);
feedback('mixup', 'right wave', 2, /先走到1号位/);
feedback('encore', 'wave left jump right right wave kick pose', 7, /3号位走回2号位/);
feedback('duet', 'jump,jump jump,crouch jump,crouch', 3, /两人都没换/);
feedback('wave', 'clap,clap,clap rest,rest,jump rest,jump,rest rest,jump,rest', 4, /轮到米奇/);
feedback('wave', 'clap,clap,clap jump,rest,rest rest,jump,rest rest,rest,rest', 4, /轮到阿旺/);
console.log('PASS', icons.size, 'text-free icons,', levels.length, 'playable answers and targeted feedback');
