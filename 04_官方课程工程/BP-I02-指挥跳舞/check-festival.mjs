import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { apply, initial, judge, names } from './src/world.mjs';
import { cueIndex, shutterIndex, takeShot } from './src/festival.mjs';
const levels = JSON.parse(readFileSync(new URL('./src/festival.json', import.meta.url))).map((l) => ({
  ...l,
  actors: ['M', 'P', l.roles[2] === 'o' ? '摄影师' : 'D'],
}));
const by = (n) => levels.find((l) => l.number === n);
function run(l, rows, photo = true) {
  const s = initial(l);
  let execution = { ok: true };
  for (const row of rows) {
    execution = apply(s, row, []);
    if (!execution.ok) break;
    const f = s.frames.at(-1);
    if (photo && l.manual && shutterIndex(l, f) >= 0) assert(takeShot(s, f));
  }
  return { ...judge(s, execution), s };
}
const rows = (l) => l.model[0].map((_, i) => l.model.map((a) => a[i]));
const results = [];
for (const l of levels) {
  const script = rows(l);
  assert.equal(run(l, script).ok, true, l.id);
  for (const [i, seed] of l.seeds.entries()) {
    let j = 0;
    for (const k of l.model[i]) if (k === seed[j]) j++;
    if(l.number !== 6) assert.equal(j, seed.length);
    if (i >= l.fixed) assert(l.hint.includes(l.model[i].map((a) => names[a]).join(' → ')));
    const short = rows(l);
    short.at(-1)[i] = undefined;
    assert.equal(run(l, short).ok, false);
  }
  assert(!run(l, script.slice(1)).ok);
  assert(!run(l, [...script, script[0]]).ok);
  if (l.manual) {
    const { s, ok } = run(l, script, false);
    assert.equal(ok, false);
    assert(!takeShot(s, s.frames[l.number === 11 ? 5 : 6]));
    assert(!Object.keys(s.album).length);
    if (l.number === 16) {
      assert(takeShot(s, s.frames.at(-1)));
      assert(!judge(s, { ok: true }).ok);
    }
  }
  // Rebuild every admissible action row by row. Prefixes with a local error cannot win.
  let solutions = 0,
    visited = 0;
  const choices = l.roles.map((role, i) =>
    i < l.fixed ? null : role === 'o' ? ['snap', 'rest'] : l.actions.filter((k) => k !== 'snap'),
  );
  const product = (sets) =>
    sets.reduce((a, ks) => a.flatMap((prefix) => ks.map((k) => [...prefix, k])), [[]]);
  const opts = script.map((_, beat) => product(choices.map((keys, i) => keys || [l.seeds[i][beat]])));
  const s = initial(l);
  function visit(k) {
    if (k === l.beats) {
      const actual = run(
        l,
        s.frames.map((f) => f.actions),
      );
      if (actual.ok) {
        solutions++;
        if (l.manual) {
          // The preliminary cue is shown one beat before the photo, for every legal route.
          const script = s.frames.map(f => f.actions);
          const targets = l.number === 11 ? [script.findIndex(r => r[0] === 'highfive') + 1]
            : l.number === 15 ? [9] : [script.findIndex(r => r[0] === 'jump') + 1, 12];
          for (const f of s.frames) {
            assert.equal(cueIndex(l, f.beat, script), targets.indexOf(f.beat + 1));
            assert.equal(shutterIndex(l, f), targets.indexOf(f.beat));
          }
        }
      }
      return;
    }
    for (const row of opts[k]) {
      visited++;
      const r = apply(s, row, []);
      if (!r.ok) continue;
      if (!s.frames.at(-1).problem) visit(k + 1);
      s.frames.pop();
    }
  }
  visit(0);
  results.push(solutions);
  console.log(l.id, solutions, 'solutions', visited, 'rows');
}
assert.deepEqual(results, [1, 1, 1, 4, 4, 8, 1, 12, 3, 12, 8]);
const t = by(10),
  duo = by(11),
  trio = by(14);
for (const [l, bad] of [
  [t, ['right', 'left']],
  [t, ['swap', 'swap']],
  [t, ['left', 'rest']],
  [duo, ['highfive', 'highfive']],
  [by(15), ['swap', 'wave', 'swap']],
  [by(16), ['swap', 'wave', 'swap']],
  [trio, ['swap', 'wave', 'wave']],
  [trio, ['swap', 'swap', 'swap']],
]) {
  const r = run(l, [bad]);
  assert(!r.ok);
  assert.deepEqual(r.s.frames[0].pos, r.s.frames[0].from);
}
// Swap eligibility follows current floor positions. Check each route independently of the sample.
for (const [id, routes] of [[14, ['12 13', '13 23', '23 12']], [15, ['12 23']], [16, ['12 23 12', '23 12 23']]]) {
  const level = by(id);
  for (const route of routes) {
    const script = rows(level);
    const order = [0, 1, 2];
    for (const [i, pair] of route.split(' ').entries()) {
      const [a, b] = [...pair].map(x => Number(x) - 1);
      script[i+1] = order.map((_, actor) => [order[a], order[b]].includes(actor) ? 'swap' : 'wave');
      [order[a], order[b]] = [order[b], order[a]];
    }
    assert(run(level, script).ok, id + ' ' + route);
  }
  const wrong = rows(level);
  wrong[2] = wrong[1];
  const { s, ok } = run(level, wrong);
  assert(!ok);
  assert.equal(s.frames.find(f => f.problem).beat, 1 + level.swaps);
  assert.match(s.frames[level.swaps].problem, /号位站着/);
}
const illegal = rows(by(9));
illegal[0][0] = 'snap';
assert(!run(by(9), illegal).ok);
console.log(
  'PASS solutions, starter subsequences, help, collision safety, wrong lane, missed shots and length guards',
);
