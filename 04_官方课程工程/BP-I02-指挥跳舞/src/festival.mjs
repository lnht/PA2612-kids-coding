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
    if (swapped.length && !adjacent(swapped))
      return swapped.length !== 2 ? '每次要有两位舞伴一起换位置。' : '隔得太远啦！先靠近，才能换位置。';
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
    }
    pos.splice(0, pos.length, ...dest);
    f.contact = !!hands.length;
    return '';
  }
  const error = move();
  const prev = frames.at(-1);
  function judgeStep() {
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
    if (beat <= 4 || (n === 16 && beat >= 8 && beat <= 10)) {
      const back = beat >= 8;
      if (!f.crossing || !moves.includes(back ? 'kick' : 'wave'))
        return back ? '两人换位，另一位踢腿。' : '两人换位，另一位挥手。';
      if (beat === 4 && !same(pos, [2, 1, 0]))
        return (
          '再看第4拍。1号位应该是' +
          s.actors[2] +
          '，2号位是' +
          s.actors[1] +
          '，3号位是' +
          s.actors[0] +
          '。'
        );
      if (beat === 10 && !same(pos, [0, 1, 2])) return '还没回到开场的队形。回看三次换位。';
      return '';
    }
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
  if (l.number === 11) return f.contact ? 0 : -1;
  if (l.number === 16) {
    if (f.beat === 12) return 1;
    if (f.beat >= 5 && f.beat <= 7 && f.actions[0] === 'jump') return 0;
  }
  return -1;
}
export function cueIndex(l, beat, plan) {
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
