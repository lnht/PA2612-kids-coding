import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { apply, initial, judge } from './src/world.mjs';
const { levels, actors } = JSON.parse(readFileSync(new URL('./src/levels.json', import.meta.url)));
const [solo, duet, trio] = ['spotlight', 'duet', 'wave'].map((id) => ({
  ...levels.find((l) => l.id === id),
  actors,
}));
const codes = { J: 'jump', D: 'crouch', S: 'rest', P: 'pose' };
function run(level, keys) {
  const scene = initial(level);
  let outcome = { ok: true };
  for (const [i, code] of keys.entries()) {
    outcome = apply(scene, level === solo ? [code] : [...code].map((c) => codes[c]), [i + 1]);
    if (!outcome.ok) break;
  }
  return judge(scene, outcome);
}

function enumerate(level, actions, solutions, seq = []) {
  if (seq.length === level.beats) {
    const v = run(level, seq);
    if (v.ok) solutions.push(seq.join(','));
    return 1;
  }
  return actions.reduce((n, a) => n + enumerate(level, actions, solutions, [...seq, a]), 0);
}
for (const [l, actions, answers] of [
  [solo, solo.actions, ['left,clap,right,right,jump,left,pose', 'right,jump,left,left,clap,right,pose']],
  [
    duet,
    Object.keys(codes).flatMap((a) => Object.keys(codes).map((b) => a + b)),
    ['JJ', 'JS', 'SJ'].flatMap((start) => [start + ',JD,DJ,PP', start + ',DJ,JD,PP']),
  ],
]) {
  const solutions = [];
  const count = enumerate(l, actions, solutions);
  assert.deepEqual(solutions.sort(), answers.sort());
  for (const a of answers) {
    const seq = a.split(',');
    assert.equal(run(l, seq.slice(0, -1)).ok, false);
    assert.equal(run(l, [...seq, seq.at(-1)]).ok, false);
  }
  console.log(l.id, count, 'programs', solutions);
}
for (const [l, s, beat] of [
  [solo, 'left clap right jump right left pose', 5],
  [solo, 'left left', 2],
  [solo, 'left clap right left clap right pose', 5],
  [solo, 'clap clap right right pose', 2],
  [duet, 'JJ JD JD PP', 3],
  [duet, 'JJ JJ DD PP', 2],
  [duet, 'JJ JS SD DJ PP', 2],
  [duet, 'JJ PP', 2],
  [duet, 'JJ SJ JS PP', 2],
  [duet, 'JJ JD DJ P-', 4],
  [duet, 'JJ JD DJ -P', 4],
  [duet, 'SS JD DJ PP', 1],
  [duet, 'JJ JD DJ SP', 4],
]) {
  const verdict = run(l, s.split(' '));
  assert.equal(verdict.ok, false);
  assert.equal(verdict.beat, beat, s);
}
console.log('PASS · short, extra, bounds, first divergence, same side, split beats, missed swap');

// Each beat is judged before the next one. Prune on first error, try every possible
// triple after every legal prefix. Check against the independent choreography below.
Object.assign(codes, { C: 'clap', T: 'twist', K: 'kick', W: 'wave' });
const all = Object.keys(codes);
const triples = all.flatMap((a) => all.flatMap((b) => all.map((c) => a + b + c)));
assert.deepEqual(Object.values(codes).sort(), [...trio.actions].sort());
const expected = new Set();
for (const order of [
  [0, 1, 2],
  [2, 1, 0],
]) {
  for (let mask = 0; mask < 64; mask++) {
    let bit = 0;
    const jump = order.map((at) =>
      [0, 1, 2].map((i) => (i === at ? 'J' : mask & (1 << bit++) ? 'D' : 'S')).join(''),
    );
    for (const signature of ['TKW', 'TWK', 'KTW', 'KWT', 'WTK', 'WKT'])
      expected.add(['CCC', ...jump, signature, 'PPP'].join(','));
  }
}
const actual = new Set();
let tested = 0;
function explore(scene, prefix) {
  if (prefix.length === 6) {
    assert.ok(judge(scene, { ok: true }).ok);
    actual.add(prefix.join(','));
    return;
  }
  for (const row of triples) {
    const next = { ...scene, frames: scene.frames.slice() };
    tested++;
    const result = apply(
      next,
      [...row].map((k) => codes[k]),
      [1, 2, 3],
    );
    if (result.ok && !next.frames.at(-1).problem) explore(next, [...prefix, row]);
  }
}
explore(initial(trio), []);
assert.equal(actual.size, 768);
assert.deepEqual(actual, expected);
const good = ['CCC', 'JSS', 'SJS', 'SSJ', 'TKW', 'PPP'];
for (const [beat, variant] of [
  [1, 'CCJ'],
  [2, 'SJS'],
  [2, 'SSS'],
  [2, 'JJS'],
  [3, 'SSJ'],
  [4, 'JSS'],
  [4, 'JKS'],
  [5, 'TTW'],
  [5, 'PWT'],
  [6, 'P-P'],
  [6, 'PPS'],
]) {
  const trial = good.slice();
  trial[beat - 1] = variant;
  const verdict = run(trio, trial);
  assert.equal(verdict.ok, false);
  assert.equal(verdict.beat, beat);
}
assert.equal(run(trio, good.slice(0, 5)).ok, false);
assert.equal(run(trio, [...good, 'PPP']).ok, false);
console.log('PASS wave', tested, 'row checks,', actual.size, 'complete solutions');

// Explore all legal prefixes for the remaining levels, including both columns in 10.
for (const data of levels.filter((l) => l.example)) {
  const l = { ...data, actors };
  const rows = l.roles.reduce((prev) => prev.flatMap((p) => l.actions.map((k) => [...p, k])), [[]]);
  const runRows = (seq) => {
    const s = initial(l);
    let result = { ok: true };
    for (const row of seq) {
      result = apply(s, row, []);
      if (!result.ok) break;
    }
    return judge(s, result);
  };
  const valid = [];
  function visit(s, seq) {
    if (seq.length === l.beats) {
      assert.ok(judge(s, { ok: true }).ok);
      valid.push(seq);
      return;
    }
    for (const row of rows) {
      const t = { ...s, frames: s.frames.slice() };
      if (apply(t, row, []).ok && !t.frames.at(-1).problem) visit(t, [...seq, row]);
    }
  }
  visit(initial(l), []);
  assert.equal(valid.length, [1, 2, 2, 1, 1, 2, 2, 1, 6, 2][l.number - 1], l.id);
  const solos = valid.map((seq) => seq.flat().join(' ')).sort();
  if (l.id === 'filling') assert.deepEqual(solos, ['clap crouch jump pose', 'jump crouch clap pose']);
  if (l.id === 'greeting') assert.deepEqual(solos, ['left clap right pose', 'right wave left pose']);
  if (l.demo) {
    assert.deepEqual(l.demo, ['wave', 'crouch', 'clap', 'jump']);
    const forward = l.demo.map((a) => [a]);
    const backward = [...forward].reverse();
    for (const [rows, correct] of [
      [forward, l.id === 'echo'],
      [backward, l.id === 'rewind'],
    ]) {
      const v = runRows(rows);
      assert.equal(v.ok, correct);
      if (!correct) assert.equal(v.beat, 1);
    }
    assert.notDeepEqual(l.actions, l.demo);
    assert.notDeepEqual(l.actions, [...l.demo].reverse());
  }
  const example = l.example[0].map((_, i) => l.example.map((col) => col[i]));
  assert.ok(runRows(example).ok, l.id);
  assert.ok(!runRows(l.seed.map((k) => l.roles.map(() => k))).ok);
  for (const seq of valid) {
    assert.ok(!runRows(seq.slice(0, -1)).ok);
    assert.ok(!runRows([...seq, seq.at(-1)]).ok);
    if (l.roles.length > 1) assert.equal(runRows([seq[0], [seq[1][0]]]).beat, 2);
  }
  console.log(l.id, valid.length, 'solutions');
}
