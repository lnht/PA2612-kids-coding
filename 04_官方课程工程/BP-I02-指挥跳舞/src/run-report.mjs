// A report describes a run. Only the existing judge decides whether it passes.
import { apply, initial, names } from './world.mjs';
import { shutterIndex } from './festival.mjs';

const same = (a,b) => a.length === b.length && a.every((v,i) => v === b[i]);
const distance = (a,b) => a.reduce((n,v,i) => n + Number(v !== b[i]), 0);
const say = {clap:'拍手',wave:'挥手',jump:'跳起来',pose:'摆造型',rest:'等一拍',
  kick:'踢腿',twist:'扭腰',crouch:'蹲下',left:'向左走一步',right:'向右走一步',
  swap:'换位置',highfive:'击掌',snap:'拍照'};
function describe(s, f) {
  const { actors, level } = s;
  const a = f.actions;
  const people = a.slice(0, level.roles.includes('o') ? 2 : a.length);
  if (f.crossing && level.swapRule) return f.caption;
  if (people.length === 1) return actors[0] + f.caption + '。';
  let text;
  if (people.every(k => k === people[0])) {
    text = (people.length === 2 ? '两人' : '三人') + '一起' + say[a[0]];
  } else if (people.filter(k => k !== 'rest').length === 1) {
    const i = people.findIndex(k => k !== 'rest');
    text = actors[i] + (['kick','jump'].includes(a[i]) ? '在' + (f.pos[i]+1) + '号位' : '') +
      say[a[i]] + (people.length === 2 ? '，另一人等一拍' : '，另外两人等一拍');
  } else text = people.map((k,i) => actors[i] + say[k]).join('，');
  if (a[2] === 'snap') text += '，摄影师拍照';
  return text + '。';
}

// Only used to explain mistakes. Keep all valid choices, including alternate swap
// routes. A single example is never a scoring key. Enumerate once per level.
const routes = new WeakMap();
function validRoutes(level) {
  if (routes.has(level)) return routes.get(level);
  const s = initial(level), answers = [];
  const options = Array.from({length:level.beats}, (_,k) => level.roles.reduce((rows, role, i) => {
    const keys = i < level.fixed ? [level.seeds[i][k]] :
      role === 'o' ? ['snap','rest'] : level.actions.filter(key => key !== 'snap');
    return rows.flatMap(row => keys.map(key => [...row,key]));
  }, [[]]));
  function visit(k) {
    if (k === level.beats) {
      answers.push(s.frames.slice());
      return;
    }
    for (const row of options[k]) {
      if (!apply(s, row, []).ok) continue;
      if (!s.frames.at(-1).problem) visit(k+1);
      s.frames.pop();
    }
  }
  visit(0);
  routes.set(level, answers);
  return answers;
}

// Prefer repairs which leave earlier choices intact, then change fewest blocks.
function closest(s) {
  let options = validRoutes(s.level);
  for (const [i,f] of s.frames.entries()) {
    if (options.length < 2) break;
    const costs = options.map(path => distance(path[i].actions, f.actions));
    const min = Math.min(...costs);
    options = options.filter((_,j) => costs[j] === min);
  }
  return options[0];
}
function changes(s, f, expected) {
  return expected.flatMap((key,i) => f.actions[i] === key ? [] :
    [s.actors[i] + '用了「' + names[f.actions[i]] + '」，改成「' + names[key] + '」。']).join('');
}
function explain(s, f, path) {
  const { actors, level } = s;
  const i = f.beat - 1;
  // The actors who exchanged correctly should not be asked to move again.
  if (level.swapRule && f.crossing && ((i >= 1 && i <= level.swaps) ||
      (level.number === 16 && i >= 7 && i <= 9))) {
    const other = f.actions.findIndex(k => k !== 'swap');
    const key = i >= 7 ? 'kick' : 'wave';
    if (f.actions[other] !== key) {
      const pair = actors.filter((_,j) => j !== other).join('和');
      const goal = i === 9 ? [0,1,2] : i === level.swaps ? level.goalOrder : null;
      const wrong = goal && goal.some((actor,p) => f.pos[actor] !== p);
      const note = wrong ? '换完后队形还没对。' : pair + '换位正确。';
      const correction = actors[other] + '用了「' + names[f.actions[other]] + '」，改成「' + names[key] + '」。';
      if (!wrong) return { state:'error', text:note + correction };
      return { state:'error', text:note + correction + '再检查前面的换位顺序。' };
    }
  }
  if (!path) return {state:'error', text:describe(s,f) + f.problem};
  const earlier = s.frames.slice(0,i).filter((r,j) => !same(r.actions,path[j].actions));
  // If the same row works after an earlier correction, avoid teaching a second,
  // unnecessary edit. Try it against the corrected prefix, never the live scene.
  const trial = initial(level);
  trial.frames = path.slice(0,i);
  if (earlier.length && apply(trial, f.actions, []).ok && !trial.frames.at(-1).problem) {
    const cause = earlier.filter(r => !same([r.pos].flat(), [path[r.beat-1].pos].flat())).at(-1) ||
      earlier.filter(r => r.problem).at(-1) || earlier.at(-1);
    return { state:'linked', text:describe(s,f) + '先检查第' + cause.beat + '拍，这一拍先不用改。' };
  }
  const edit = changes(s, f, path[i].actions);
  const rule = level.swapRule && f.actions.includes('swap') && !f.crossing ? f.problem :
    f.problem.startsWith('换完后') ? f.problem : '';
  return { state:'error', text:rule + (edit || f.problem) };
}

export function report(s, execution = null, segment = null) {
  const { level, frames } = s;
  const ended = execution !== null;
  const path = frames.some(f => f.problem) ? closest(s) : null;
  const entries = frames.map(f => {
    const result = f.problem ? explain(s,f,path) : {state:'ok',text:describe(s,f)};
    let camera = '';
    if (level.manual && !segment) {
      const i = shutterIndex(level,f);
      if (i >= 0) {
        const taken = s.album[i];
        if (!taken && (ended || f !== frames.at(-1))) {
          result.state = 'missed';
          camera = '动作正确。重播补拍，看到「快拍！」就点一下。';
        } else camera = taken === f ? '拍到了' : taken ? '已保留上次的照片' :
          '现在拍照';
      } else if (f.missedShot) camera = '这拍没拍对，等「快拍！」亮起';
    }
    if (level.swapRule && f.crossing) {
      const order = [0,1,2].map(p => s.actors[f.pos.indexOf(p)]);
      result.text += '换完后，从左到右是' + order.join('、') + '。';
    }
    return { beat:f.beat, frame:f, ...result, camera };
  });
  // A legal pair can still leave no way to reach the required formation.
  // Flag that choice only once the child's segment has actually missed its goal.
  if (level.swapRule && path) {
    const ranges = [[2,1+level.swaps,level.goalOrder]];
    if (level.number === 16) ranges.push([8,10,[0,1,2]]);
    for (const [start,end,order] of ranges) {
      const last = frames[end-1];
      if (!last?.problem || order.every((actor,p) => last.pos[actor] === p)) continue;
      for (const entry of entries.slice(start-1,end)) {
        const f = entry.frame, wanted = path[f.beat-1];
        if (!f.crossing || same(f.actions,wanted.actions) || same(f.pos,wanted.pos)) continue;
        if (entry.state === 'linked') continue;
        const edit = changes(s,f,wanted.actions);
        entry.state = 'error';
        entry.text = '第' + end + '拍结束时队形没排对。可以这样改。' + edit;
        break;
      }
    }
  }
  // A rehearsal is seeded with earlier example frames for positioning only.
  // They were not performed by the child, so never include them in the log.
  const limit = segment?.end ?? level.beats;
  if (segment) entries.splice(0,segment.start);
  if (ended && !execution.ok && frames.length >= limit) {
    const extra = execution.blockId?.flatMap((id,i) => id ? [s.actors[i]] : []) || [];
    entries.push({beat:frames.length+1, state:'extra', ids:execution.blockId, text:
      '这支舞只有' + level.beats + '拍。请去掉' + extra.join('、') + '多接的积木。'});
  } else if (ended && (!execution.ok || frames.length < limit)) {
    const n = frames.length + 1;
    const message = execution.ok ? '还缺第' + n + '拍的积木。' :
      execution.message.replace(/^第\s*\d+\s*拍\s*·\s*/, '');
    const interrupted = segment && execution.ok;
    if (!interrupted) entries.push({beat:n, state:'blocked',text:message,ids:execution.blockId});
    for (let k=interrupted?n:n+1;k<=limit;k++) entries.push({beat:k,state:'pending',text:'尚未执行'});
  }
  const count = state => entries.filter(e => e.state === state).length;
  const parts = [count('ok')+'拍正确'];
  const bad = count('error');
  if (bad) parts.push(bad+'拍要改');
  if (count('extra')) parts.push('多接了积木');
  if (count('blocked')) parts.push('1拍未完成');
  if (count('linked')) parts.push(count('linked')+'拍受影响');
  if (count('pending')) parts.push(count('pending')+'拍未执行');
  const missed = entries.filter(e => e.state === 'missed');
  if (ended && missed.length) {
    const beats = missed.map(e => '第' + e.beat + '拍').join('、');
    const reason = beats + '没有拍照';
    const more = parts.slice(1);
    return {entries, summary:['未通过', reason, ...more].join(' · '), ended, segment, missed:true};
  }
  if (level.manual && ended && !segment) {
    const missing = level.targets.filter((_,i) => !s.album[i]).length;
    parts.push(missing ? '还差'+missing+'张照片' : '拍照完成');
  }
  if (segment) parts.unshift('分段排练');
  return {entries, summary:parts.join(' · '), ended, segment};
}
