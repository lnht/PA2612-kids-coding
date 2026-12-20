// Stage positions are stored per actor. Lane order never follows the floor order.
export const opening = (l) => (l.roles.includes('d') ? [0, 1, 2] : [0, 2]);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
export function danceBeat(s, actions, id, names) {
  const { level: l, frames } = s,
    n = l.number;
  const beat = frames.length + 1 + (s.offset || 0);
  const from = frames.at(-1)?.pos || opening(l);
  const moves = actions.slice(0, from.length);
  const pos = from.slice();
  const each = (k) => moves.every((x) => x === k);
  const pair = (x, y) => moves.includes(x) && moves.includes(y);
  const who = (k) => moves.reduce((a, x, i) => (x === k ? [...a, i] : a), []);
  const [a, b, c] = actions;
  const f = {
    id,
    beat,
    actions,
    from,
    pos,
    photo: false,
    contact: false,
    problem: '',
    caption: actions.map((k, i) => s.actors[i] + names[k]).join('，'),
  };
  const swapped = who('swap'),
    hands = who('highfive');
  const adjacent = (idx) => idx.length === 2 && Math.abs(from[idx[0]] - from[idx[1]]) === 1;
  function move() {
    if (swapped.length && swapped.length !== 2)
      return swapped.length === 1 ? '只有' + s.actors[swapped[0]] + '要换位。再给一位舞伴在同一行放「换个位置」。' : '三个人都要换位了。这一拍只能选两人互换。';
    if (swapped.length && l.swapRule !== 'any' && !adjacent(swapped))
      return l.swapRule === 'adjacent'
        ? '1号位和3号位不能直接换。现在2号位是' + s.actors[from.indexOf(1)] + '，让他和1号位或3号位的人换。'
        : '隔得太远啦！先靠近，才能换位置。';
    if (hands.length && !adjacent(hands))
      return hands.length !== 2
        ? '只有一只手伸出来了。两人要一起击掌。'
        : '站得太远，手碰不到。先靠近再击掌。';
    const dest = moves.map((k, i) => from[i] + (k === 'left' ? -1 : k === 'right' ? 1 : 0));
    if (dest.some((x) => x < 0 || x > 2)) return '已经到舞台边上了，换个方向试试。';
    if (dest.some((x, i) => x !== from[i] && from.includes(x))) return '那里有人。试试两人一起换位置。';
    if (new Set(dest).size !== dest.length) return '2号位只能站一位，让另一位等一拍。';
    if (swapped.length) {
      const [i, j] = swapped;
      [dest[i], dest[j]] = [dest[j], dest[i]];
      f.crossing = true;
      if (l.swapRule) {
        const at = (actor) => s.actors[actor] + '（' + (from[actor] + 1) + '号位）';
        const other = moves.findIndex(k => k !== 'swap');
        f.caption = at(i) + '和' + at(j) + '互换，' + s.actors[other] + names[moves[other]] + '。';
      }
    }
    pos.splice(0, pos.length, ...dest);
    f.contact = !!hands.length;
    return '';
  }
  const error = move();
  const prev = frames.at(-1);
  function judgeStep() {
    const captures = {6:[2,3],12:[3,8],13:[6,7]}[n];
    if (captures?.includes(beat)) {
      f.photo = true;
      f.shot = captures.indexOf(beat);
    }
    if (n === 6 || n === 8 || n === 12) {
      if (n === 8 && c === 'snap') {
        f.photo = true;
        f.shot = frames.filter(x => x.photo).length;
      }
      const bad = actions.findIndex((v,i) => v !== l.model[i][beat-1]);
      if (bad < 0) return '';
      if (n === 6) return '看看同一行。' + s.actors[1] + '要和' + s.actors[0] + '做同一个动作。';
      if (n === 8) return bad === 1 ? '看看第二列。' + s.actors[1] + '这一拍应该做什么？' :
        c === 'snap' ? '这一拍不用拍照，把快门挪到合跳或踢腿和扭腰的那一拍。' : '这一拍要拍照。把「拍照」插到摄影师这一行。';
      return beat <= bad ? s.actors[bad] + '出发早了，先等一拍。' :
        s.actors[bad] + '要跟着' + s.actors[bad-1] + '做上一拍的动作。';
    }
    if (l.swapRule) {
      const back = n === 16 && beat >= 8 && beat <= 10;
      const end = back ? 10 : 1 + l.swaps;
      if (beat >= 2 && beat <= end) {
        if (!f.crossing || !moves.includes(back ? 'kick' : 'wave'))
          return back ? '两人换位，另一人踢腿。' : '两人换位，另一人挥手。';
        // Check the destination only at the end of the segment. Any legal path counts.
        if (beat === end) {
          const goal = back ? [0, 1, 2] : l.goalOrder;
          const place = goal.findIndex((actor, p) => pos[actor] !== p);
          if (place >= 0)
            return '换完后，' + (place + 1) + '号位站着' + s.actors[pos.indexOf(place)] +
              '，这里应该是' + s.actors[goal[place]] + '。';
        }
        return '';
      }
    }
    if (n === 13 || n === 15) {
      if (beat === 1) return each('clap') ? '' : '开场时三人一起拍手。';
      const start = n === 13 ? 2 : 4;
      if (beat < start+3) {
        const key = n === 13 ? 'jump' : 'kick';
        if (who(key).length !== 1 || who('rest').length !== 2) return '这一拍只有一人' + names[key] + '，另外两人等一拍。';
        const place = pos[who(key)[0]];
        if (beat === start) return place === 1 ? '先选1号位或3号位的舞伴。' : '';
        if (beat === start+1) return place === 1 ? '' : '这次轮到2号位的舞伴了。';
        return place === 1 || frames.at(-2)?.actions[who(key)[0]] === key ? '这位舞伴已经表演过啦，轮到另一位了。' : '';
      }
      if (beat === start+3) return ['wave','twist','kick'].every(k => moves.includes(k)) ? '' : '踢腿、扭腰、挥手，每人选一个不同的动作。';
      if (beat === l.beats) return each('pose') ? '' : '最后三人一起摆造型。';
      if (n === 15) return each(beat===8?'crouch':'jump') ? '' : beat===8?'三人一起蹲一下。':'三人一起跳起来。';
      const middle = beat === 6 ? 'crouch' : 'jump', side = beat === 6 ? 'jump' : 'crouch';
      return a === side && b === middle && c === side ? '' : '看看2号位的动作，1号位和3号位要和他做相反的动作。';
    }
    if (n === 9) {
      const target = a === 'jump' && b === 'crouch' ? 0 : each('jump') ? 1 : -1;
      const index = frames.filter((x) => x.photo).length;
      if (c === 'snap' && index < 2) {
        f.photo = true;
        f.shot = index;
      }
      if (beat === 1 && !each('clap')) return '开场时，两人一起拍手。';
      if (beat === 2 && !each('wave')) return '拍完手，两人一起挥手。';
      if ([3, 4].includes(beat) && !pair('jump', 'crouch'))
        return '一个跳，一个蹲，看看两人是不是做了一样的动作。';
      if ([5, 6].includes(beat) && !pair('kick', 'twist')) return '一位踢腿，另一位扭腰。';
      if ([4, 6].includes(beat) && a === prev?.actions[0]) return '和上一拍一样啦。两人要交换动作。';
      if (beat === 7 && !each('jump')) return '这次两人要一起跳起来。';
      if (beat === 8 && !each('pose')) return '最后一起摆个造型。';
      if (c === 'snap' && index >= 2) return '两张都拍过了，去掉多余的「拍照」。';
      if (f.photo && target !== index)
        return index === 0
          ? '第一张要拍到' + s.actors[0] + '跳、' + s.actors[1] + '蹲。'
          : '第二张要拍两人一起跳。';
      if (target >= 0 && !f.photo) return '这一拍正好！摄影师还在等，把「拍照」挪到这里。';
      return '';
    }
    if (n === 10) {
      if (beat === 4 || beat === 8) {
        f.photo = true;
        f.shot = beat === 4 ? 0 : 1;
        if (!same(pos, beat === 4 ? [2, 0] : [0, 2]))
          return beat === 4 ? '还没换到对面。' : '还没回到开场的位置。';
        return each(beat === 4 ? 'jump' : 'pose')
          ? ''
          : beat === 4
            ? '换好位置，一起跳！'
            : '回到原位，一起摆造型。';
      }
      if (beat === 2 || beat === 6) return f.crossing ? '' : '站到一起了，两人一起换位置吧。';
      return moves.includes('rest') && (moves.includes('left') || moves.includes('right'))
        ? ''
        : beat % 4 === 1
          ? '一位走到2号位，另一位等一拍。'
          : '站在2号位的舞伴要走到空位。';
    }
    if (n === 11) {
      if (beat <= 2)
        return !pair('jump', 'crouch')
          ? '一个跳，一个蹲。'
          : beat === 2 && prev.actions[0] === a
            ? '这一拍，两人交换跳和蹲。'
            : '';
      if (beat === 3 || beat === 7)
        return moves.includes('rest') && (moves.includes('left') || moves.includes('right'))
          ? ''
          : beat === 3
            ? '一位走到2号位，另一位等一拍。'
            : '一位走到空位，另一位等一拍。';
      if (beat === 4) return f.crossing ? '' : '两人靠近了，一起换位置吧。';
      if (beat === 5 || beat === 6)
        return !each('wave') && !f.contact
          ? '一起挥手或一起击掌。'
          : beat === 6 && a === prev.actions[0]
            ? '挥手和击掌各做一次。'
            : '';
      return same(pos, [2, 0]) && each('pose')
        ? ''
        : '站好再摆造型。1号位是' + s.actors[1] + '，3号位是' + s.actors[0] + '。';
    }
    if (n === 14 && [4, 5].includes(beat)) {
      f.photo = true;
      f.shot = beat - 4;
    }
    if (beat === 1) return each('clap') ? '' : '开场时三人一起拍手。';
    if (n === 14 && beat === 4) return each('crouch') ? '' : '换好队形了，三人一起蹲下。';
    if (beat <= 7) {
      if (who('jump').length !== 1 || who('rest').length !== 2) return '一位跳，另外两位等一拍。';
      const place = pos[who('jump')[0]];
      const first = frames.find((t) => t.beat === 5);
      const dir = n === 16 && (first ? first.pos[first.actions.indexOf('jump')] === 2 : place === 2) ? -1 : 1;
      const want = 1 + dir * (beat - 6);
      if (place !== want)
        return beat === 5 && n === 16
          ? '先让1号位或3号位的人跳。'
          : '看看现在谁站在' + (want + 1) + '号位' + '，轮到他跳啦。';
      return '';
    }
    if (beat === 11) return each('jump') ? '' : '三人一起跳起来！';
    return each('pose') ? '' : '三人一起摆造型，向观众谢幕。';
  }
  f.problem = error || judgeStep();
  frames.push(f);
  return { ok: true, message: f.caption };
}
export function shutterIndex(l, f) {
  if (!f || f.problem) return -1;
  if (l.number === 15) return f.beat === 9 ? 0 : -1;
  if (l.number === 11) return f.contact ? 0 : -1;
  if (l.number === 16) {
    if (f.beat === 12) return 1;
    if (f.beat >= 5 && f.beat <= 7 && f.actions[0] === 'jump') return 0;
  }
  return -1;
}
export function cueIndex(l, beat, plan) {
  if (l.number === 15) return beat === 8 ? 0 : -1;
  if (l.number === 11) return plan[beat]?.[0] === 'highfive' && [4, 5].includes(beat) ? 0 : -1;
  if (l.number === 16) return beat === 11 ? 1 : beat >= 4 && beat <= 6 && plan[beat]?.[0] === 'jump' ? 0 : -1;
  return -1;
}
export function takeShot(s, f) {
  if (!s.level.manual || !f || f !== s.frames.at(-1)) return;
  const i = shutterIndex(s.level, f);
  if (i < 0) {
    s.miss = f;
    return false;
  }
  s.album[i] = f;
  s.miss = null;
  return true;
}
