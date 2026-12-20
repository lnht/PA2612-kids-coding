import { danceBeat } from './festival.mjs';
import { trialBeat } from './trials.mjs';
export const names = {
  swap: '换个位置',
  highfive: '击掌',
  snap: '拍照',
  left: '向左一步',
  right: '向右一步',
  clap: '拍拍手',
  jump: '跳起来',
  pose: '摆个造型',
  crouch: '蹲一下',
  rest: '等一拍',
  twist: '扭一扭',
  kick: '踢踢腿',
  wave: '挥挥手',
};
export const places = ['1号位', '2号位', '3号位'];
export function initial(level) {
  return { frames: [], album: {}, level, actors: level.actors, duo: level.id === 'duet' };
}
export const signatures = ['twist', 'kick', 'wave'];
function waveFeedback(s, { actions, beat }) {
  const actor = (index) => s.actors[index];
  if (beat === 1 || beat === 6) {
    const required = beat === 1 ? 'clap' : 'pose';
    const wrong = actions.findIndex((k) => k !== required);
    return wrong === -1 ? '' : '这一拍大家一起' + names[required] + '。看看' + actor(wrong) + '这一列。';
  }
  if (beat === 5) {
    const other = actions.findIndex((k) => !signatures.includes(k));
    if (other >= 0) return '给' + actor(other) + '选「扭一扭」「踢踢腿」或「挥挥手」，别和另外两位重复。';
    const duplicate = actions.findIndex((k, i) => actions.indexOf(k) !== i);
    if (duplicate < 0) return '';
    const same = actions.indexOf(actions[duplicate]);
    const unused = signatures.filter((key) => !actions.includes(key));
    return (
      actor(same) +
      '和' +
      actor(duplicate) +
      '选了一样的动作。' +
      (unused.length === 1 ? '谁来做「' + names[unused[0]] + '」？' : '三人要各做一个不同的动作。')
    );
  }
  const jumpers = actions.filter((k) => k === 'jump').length;
  const start = s.frames[1]?.actions.indexOf('jump');
  const next = beat === 3 ? 1 : beat === 4 && (start === 0 || start === 2) ? 2 - start : null;
  if (beat === 4 && next === null) return '先看看第二拍，波浪是从哪边开始的？';
  const cue = next === null ? '先让1号位或3号位的舞伴跳。' : '轮到' + actor(next) + '跳起来了。';
  if (jumpers !== 1) return (jumpers ? '这一拍只能有一位跳。' : '还没人跳。') + cue;
  const at = actions.indexOf('jump');
  if (beat === 2 ? at === 1 : next !== null && at !== next) return cue;
  const wrong = actions.findIndex((k) => !['jump', 'rest', 'crouch'].includes(k));
  return wrong < 0 ? '' : actor(wrong) + '这一拍没跳，可以蹲一下或等一拍。';
}
function rehearsal(s, f) {
  const { level, frames } = s;
  const {
    actions: [a, b],
    pos,
    beat: i,
  } = f;
  const first = frames[0]?.actions[0];
  const expect = (move, where, prompt) => (a === move && (where == null || pos === where) ? '' : prompt);
  const sideClap = () => {
    if (f.from === 1) return '拍手前要先走到1号位或3号位。看看第一拍往哪儿走了。';
    return a === 'clap' ? '' : '已经走到' + places[f.from] + '了。现在该拍手了。';
  };
  const center = () =>
    f.from !== 1
      ? '摆造型前要先回到2号位。看看上一拍往哪边走了。'
      : expect('pose', 1, '已经回到2号位了，最后一拍要摆个造型。');
  switch (level.id) {
    case 'entrance':
      return i === 1
        ? expect('clap', 1, '先拍手。看看「开始」下面接的是哪一块。')
        : expect('jump', 1, '拍完手，接下来要跳起来。');
    case 'greeting':
      if (i === 1) return pos === 1 ? '先走到1号位或3号位，下一拍再问好。' : '';
      if (i === 2) {
        if (f.from === 1) return '问好前要先走到1号位或3号位。';
        return f.from === 0
          ? expect('clap', 0, '到了1号位，要拍手向观众问好。')
          : expect('wave', 2, '到了3号位，要挥手向观众问好。');
      }
      return i === 4 ? center() : '';
    case 'filling':
      if (i === 2) return expect('crouch', 1, '拍手和跳起来之间要蹲一下。');
      if (i === 4) return expect('pose', 1, '最后一拍要摆个造型。看看最后接的是哪块积木。');
      if (!['clap', 'jump'].includes(a)) return '这一拍要拍手或跳起来。';
      return i === 3 && a === first
        ? '和第一拍的动作一样了。还差' + (first === 'clap' ? '跳起来' : '拍手') + '。'
        : '';
    case 'echo':
      return expect(level.demo[i - 1], 1, '照着原来的顺序跳。再看一遍原舞的第 ' + i + ' 拍。');
    case 'rewind': {
      const n = level.beats + 1 - i;
      const prompt =
        i === 1
          ? '这次要倒过来跳。原舞最后做了什么？把那个动作放在第一拍。'
          : '倒过来跳，这里要做原舞第 ' + n + ' 拍的动作。可以再点「看原舞」。';
      return expect(level.demo[n - 1], 1, prompt);
    }
    case 'missing':
      if (i === 2) return sideClap();
      if (i === 3) return expect('jump', frames[1].pos, '拍完手先在原地跳一下，下一拍再往回走。');
      return i === 5 ? center() : '';
    case 'mixup':
      if (i === 2 || i === 5) {
        const side = i === 2 ? 0 : 2;
        const action = i === 2 ? 'wave' : 'kick';
        if (f.from !== side)
          return (action === 'wave' ? '挥手' : '踢腿') + '前要先走到' + places[side] + '。往前看看走了几步。';
        return a === action ? '' : '位置对了！把这一拍换成「' + names[action] + '」。';
      }
      return i === 7 ? center() : '';
    case 'encore':
      if (i === 1) return signatures.includes(a) ? '' : '开场可以选「扭一扭」「踢踢腿」或「挥挥手」。';
      if (i === 3)
        return f.from === 1
          ? '先在第二拍走到1号位或3号位，再跳起来。'
          : expect('jump', f.from, '位置对了！这一拍要跳起来。');
      if (i === 6)
        return f.from !== 2 - frames[2].pos
          ? '刚才在' +
              places[frames[2].pos] +
              '起跳。要先走到' +
              places[2 - frames[2].pos] +
              '，再做招牌动作。'
          : expect(first, f.from, '位置对了！还记得第一拍的招牌动作吗？');
      return i === 8 ? center() : '';
    case 'greet':
      if (i === 1) return a === 'clap' && b === 'clap' ? '' : '先让两位一起拍手。';
      if (i === 4) return a === 'pose' && b === 'pose' ? '' : '最后一起摆造型。';
      if (!f.actions.includes('wave') || !f.actions.includes('rest'))
        return '一个挥手，另一个要接「等一拍」。';
      return i === 3 && a === frames[1].actions[0] ? '上一拍挥过手了，这回轮到另一位。' : '';
    default:
      throw Error('Missing dance rule ' + level.id);
  }
}
function feedback(s, f) {
  // A return step takes its own beat, before the final pose.
  if (f.beat === s.level.beats - 1 && s.level.actions.includes('left') && f.pos !== 1 && f.from !== 1) {
    return '下一拍要在2号位摆造型。这一拍先从' + places[f.from] + '走回2号位。';
  }
  if (s.level.example) return rehearsal(s, f);
  if (s.level.id === 'wave') return waveFeedback(s, f);
  const i = f.beat;
  if (s.duo) {
    const [a, b] = f.actions;
    if (i === 1)
      return f.actions.includes('jump') && f.actions.every((k) => k === 'jump' || k === 'rest')
        ? ''
        : '开场可以一起跳，也可以一个跳、一个等。';
    if (i === 4) return a === 'pose' && b === 'pose' ? '' : '谢幕时，两位演员要一起摆个造型。';
    if (!f.actions.includes('jump') || !f.actions.includes('crouch'))
      return '两人要一个跳、一个蹲。横着看这一排，哪块积木需要换？';
    if (i === 3 && !s.frames[1].problem && a === s.frames[1].actions[0])
      return '两人都没换动作。上一拍跳的要蹲下，蹲着的要跳起来。';
  } else {
    const a = f.actions[0];
    if (i === 7) return f.pos === 1 && a === 'pose' ? '' : '谢幕时，' + s.actors[0] + '要在2号位摆个造型。';
    if (![2, 5].includes(i)) return '';
    if (i === 5 && !s.frames[1].problem) {
      const side = 2 - s.frames[1].pos;
      const move = side === 2 ? 'jump' : 'clap';
      if (f.from !== side)
        return (
          '要在' +
          places[side] +
          (side === 2 ? '跳起来' : '拍手') +
          '。看看第四拍，已经走到' +
          places[side] +
          '了吗？'
        );
      return a === move ? '' : '位置对了！这一拍要做「' + names[move] + '」。';
    }
    if (f.from === 1) return '先走到1号位或3号位，再做动作。看看上一拍走到哪儿了。';
    if (f.from === 0 && a !== 'clap') return '已经在1号位了，这一拍要拍手。';
    if (f.from === 2 && a !== 'jump') return '已经在3号位了，这一拍要跳起来。';
  }
  return '';
}
// Commit a beat only after every lane supplies a block. A missing block is never a rest.
export function apply(s, actions, id) {
  const beat = s.frames.length + 1 + (s.offset || 0);
  const fail = (message) => ({ ok: false, blockId: id, beat, message: '第 ' + beat + ' 拍 · ' + message });
  if (beat > s.level.beats) return fail('演出已经结束，多接了积木。');
  const missing = Array.from({ length: s.level.roles.length }, (_, i) => i).find((i) => !actions[i]);
  if (missing === 2 && s.level.id === 'shutter' && !s.frames.some((f) => f.photo))
    return fail('还没拍照呢！把「拍照」插进摄影师这一列，排满四拍。');
  if (missing !== undefined)
    return fail(
      s.actors[missing] +
        '这一列少了一块。' +
        (s.duo && beat === 1 ? '想站着不动，就接「等一拍」。' : '看看这一拍该做什么？'),
    );
  if (s.level.festival) {
    if (actions.length !== s.level.roles.length || actions.some((k) => !s.level.actions.includes(k)))
      return fail('换成本关的积木吧。');
    if (actions.some((k, i) => k === 'snap' && s.level.roles[i] !== 'o'))
      return fail('「拍照」要放在摄影师那一列。');
    if (actions.some((key,i) => i < s.level.fixed && key !== s.level.seeds[i][beat-1]))
      return fail('领舞的动作变了，请点「重置」再试。');
    if (s.level.roles[2] === 'o' && !['rest', 'snap'].includes(actions[2]))
      return fail('摄影师只用「拍照」和「等一拍」。');
    return danceBeat(s, actions, id, names);
  }
  if (s.level.seeds) {
    if (actions.length !== s.level.roles.length) return fail('看看每一列都排好了吗？');
    for (const [i, k] of actions.entries()) {
      if (i < s.level.fixed) {
        if (k !== s.level.seeds[i][beat - 1]) return fail('舞步变了，点「重置」再试试。');
      } else if (i === 2 && !['rest', 'snap'].includes(k)) return fail('摄影师只用「等一拍」和「拍照」。');
      else if (i !== 2 && k === 'snap') return fail('把「拍照」给摄影师吧！');
      else if (!s.level.actions.includes(k)) return fail('换成本关的动作积木吧。');
    }
    return trialBeat(s, actions, id, names);
  }
  if (actions.length !== s.level.roles.length || actions.some((k) => !s.level.actions.includes(k)))
    return fail('换成本关的动作积木吧。');
  const key = actions[0];
  const from = s.frames.at(-1)?.pos ?? 1;
  const pos = from + (key === 'left' ? -1 : key === 'right' ? 1 : 0);
  if (pos < 0 || pos > 2) return fail('已经到舞台边上了，' + s.actors[0] + '走不动啦。');
  const caption =
    s.level.roles.length > 1
      ? actions.map((k, i) => s.actors[i] + names[k]).join('，')
      : pos === from
        ? '在' + places[pos] + names[key]
        : '走到' + places[pos];
  const frame = { beat, from, pos, actions, caption, id, photo: s.level.photos.includes(beat) };
  frame.problem = feedback(s, frame);
  s.frames.push(frame);
  return { ok: true, message: caption };
}
export function judge(s, execution) {
  const first = s.frames.find((f) => f.problem);
  if (first)
    return {
      ok: false,
      beat: first.beat,
      blockId: first.id,
      message: '第 ' + first.beat + ' 拍 · ' + first.problem,
    };
  if (!execution.ok) return execution;
  const n = s.frames.length;
  if (n < s.level.beats)
    return {
      ok: false,
      beat: n + 1,
      message: '排了 ' + n + ' 拍。还有 ' + (s.level.beats - n) + ' 拍没排。看看哪里少了动作？',
    };
  if (s.level.manual) {
    const missing = s.level.targets.findIndex((_, i) => !s.album[i]);
    if (missing >= 0)
      return { ok: false, message: '舞跳对了！重播补拍「' + s.level.targets[missing] + '」，不用改积木。' };
  }
  if (s.level.seeds) return { ok: true, message: s.level.win };
  return {
    ok: true,
    message: s.level.example
      ? {
          entrance: '鼓点对上啦！先拍手，再跳起。',
          greeting: '向观众问完好，正好回到2号位摆造型！',
          filling: '蹲一下，正好夹在拍手和跳起来之间！',
          echo: '四个动作都和原舞一样！下一关试试把这支舞倒过来跳。',
          rewind: '从原舞的第四拍跳到第一拍，四个动作都倒过来啦！',
          missing: '补上这一跳，五拍刚刚好！',
          mixup: '1号位挥手、3号位踢腿，两张都拍对了！',
          encore: '招牌动作在另一边又出现了！',
          greet: '两人轮流挥手，谁也没抢拍！',
        }[s.level.id]
      : s.level.id === 'wave'
        ? '人浪传到另一边了！三位舞伴还各做了一个不同的招牌动作。'
        : s.duo
          ? s.actors[0] + '和' + s.actors[1] + '一个跳，一个蹲，下一拍也换对了！'
          : '两张特写都拍到啦，' + s.actors[0] + '也回到了2号位！',
  };
}
