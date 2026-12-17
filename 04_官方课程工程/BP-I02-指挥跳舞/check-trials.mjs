import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initial, apply, judge, names } from './src/world.mjs';
import { glyph } from './src/action-icons.js';
const lessons = JSON.parse(readFileSync(new URL('./src/trials.json', import.meta.url)));
const [shadow, shutter, cover] = lessons;
const actors = ['小老鼠', '大熊猫', '摄影师'];
function play(level, lanes) {
  const scene = initial({ ...level, actors });
  let result = { ok: true };
  for (let i = 0; i < Math.max(...lanes.map((l) => l.length)); i++) {
    result = apply(
      scene,
      lanes.map((l) => l[i]),
      lanes.map((l, j) => j + '-' + i),
    );
    if (!result.ok) break;
  }
  return { ...judge(scene, result), frames: scene.frames };
}
for (const l of lessons) {
  for (const action of l.actions)
    assert.doesNotMatch(decodeURIComponent(glyph(action)), /<text|\p{Script=Han}/iu);
  const moves = l.hint.split('<br>').map((line) =>
    line
      .split('　')[1]
      .replace('。', '')
      .split(' → ')
      .map((word) => Object.keys(names).find((k) => names[k] === word)),
  );
  if (l === cover) moves.unshift(moves[0]);
  const lanes = l.seeds.slice(0, l.fixed).concat(moves);
  assert.equal(play(l, lanes).ok, true, l.id + ' hint');
  assert.equal(play(l, l.seeds).ok, false);
  for (const [index] of lanes.entries()) {
    for (const diff of [-1, 1]) {
      const changed = lanes.map((row, j) =>
        j !== index ? row : diff === 1 ? [...row, 'rest'] : row.slice(0, -1),
      );
      assert.equal(play(l, changed).ok, false, l.id + ' lane length ' + index);
    }
  }
}
function* permutations(alphabet, n) {
  if (n === 0) {
    yield [];
    return;
  }
  for (const rest of permutations(alphabet, n - 1)) for (const k of alphabet) yield [k, ...rest];
}
let total = 0,
  wins = 0;
for (const row of permutations(shadow.actions, 5)) {
  const r = play(shadow, [shadow.seeds[0], row]);
  assert.equal(r.ok, row.join() === 'rest,wave,kick,twist,jump');
  total++;
  if (r.ok) wins++;
}
assert.equal(wins, 1);
for (const row of permutations(shutter.actions, 4)) {
  const r = play(shutter, [...shutter.seeds.slice(0, 2), row]);
  assert.equal(r.ok, row.join() === 'rest,rest,snap,rest');
  assert.equal(r.frames.filter((f) => f.photo).length, Number(row.includes('snap')));
  if (row.indexOf('snap') === 3) assert.match(r.message, /晚/);
  if (row.indexOf('snap') === 1) assert.match(r.message, /早/);
  total++;
}
assert.equal(play(cover, [['snap'], ['pose'], ['rest']]).ok, false);
assert.equal(play(cover, [['wave'], ['wave'], ['swap']]).ok, false);
// All paired gestures, and all 9 independent filler pairs, with exactly one shutter.
const pairs = [
  ['swap', 'swap'],
  ['highfive', 'highfive'],
];
for (const x of ['rest', 'pose', 'wave']) for (const y of ['rest', 'pose', 'wave']) pairs.push([x, y]);
let accepted = 0;
for (const rows of permutations(pairs, 4)) {
  const lanes = [0, 1].map((i) => rows.map((r) => r[i]));
  for (let t = 0; t < 4; t++) {
    const shot = rows.map((_, i) => (i === t ? 'snap' : 'rest'));
    const r = play(cover, [...lanes, shot]);
    const correct =
      rows[t][0] === 'highfive' && rows.slice(0, t).filter((row) => row[0] === 'swap').length % 2 === 1;
    assert.equal(r.ok, correct);
    if (r.ok) accepted++;
    assert.equal(r.frames.filter((f) => f.photo).length, 1);
    total++;
  }
}
for (const [a, b] of [
  ['swap', 'wave'],
  ['highfive', 'pose'],
  ['swap', 'highfive'],
]) {
  const r = play(cover, [
    [a, 'swap', 'highfive', 'pose'],
    [b, 'swap', 'highfive', 'pose'],
    ['rest', 'rest', 'snap', 'rest'],
  ]);
  assert.equal(r.ok, false);
  assert.equal(r.beat, 1);
  assert.equal(r.frames[0].swapped, false);
}
for (const shot of permutations(shutter.actions, 4)) {
  const lane = ['swap', 'highfive', 'highfive', 'pose'];
  assert.equal(
    play(cover, [lane, lane, shot]).ok,
    ['rest,snap,rest,rest', 'rest,rest,snap,rest'].includes(shot.join()),
  );
}
console.log(
  'PASS',
  total,
  'core combinations; cover',
  accepted,
  'solutions; hints, lengths, skipped beats, mismatched gestures and duplicate shutter checked',
);
