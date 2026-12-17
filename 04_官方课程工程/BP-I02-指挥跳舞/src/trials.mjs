// The clock reads one row at a time. A photograph records the same pose as replay.
export function trialBeat({ level, frames, actors }, actions, id, names) {
  const beat = frames.length + 1;
  const [a, b, c] = actions;
  const previous = frames.at(-1);
  const fromSwap = previous?.swapped ?? false;
  const crossing = a === 'swap' && b === 'swap';
  const swapped = crossing ? !fromSwap : fromSwap;
  const contact = a === 'highfive' && b === 'highfive';
  const photo = c === 'snap' && !frames.some((f) => f.photo);
  const caption = actions.map((k, i) => actors[i] + names[k]).join('，');
  const frame = { beat, id, actions, fromSwap, crossing, swapped, contact, photo, caption };
  function problem() {
    if (level.roles.length === 2) {
      if (beat === 1) return b === 'rest' ? '' : '小影子出发早啦！先等一拍。';
      if (b !== previous.actions[0]) return '看看上一拍，' + actors[0] + '做了什么？小影子现在跟着做。';
      return '';
    }
    if (c === 'snap' && !photo) return '这一轮已经拍过啦。只留一块「拍照」。';
    if (level.id === 'cover') {
      if (!crossing && [a, b].includes('swap'))
        return actors[a === 'swap' ? 1 : 0] + '还没准备好。两人要一起换位置。';
      if (!contact && [a, b].includes('highfive')) return '只伸出了一只手。让两人一起击掌吧！';
    }
    if (photo) {
      if (level.id === 'shutter') {
        if (a === 'jump' && b === 'jump') return '';
        return beat < level.seeds[0].indexOf('jump') + 1
          ? '拍早啦，脚还没离地。把「拍照」往后挪。'
          : '拍晚啦，已经落地了。把「拍照」往前挪。';
      }
      if (!swapped) return '照片里两人还站在原来的位置。换好位置再拍吧！';
      if (!contact)
        return frames.some((f) => f.contact && f.swapped)
          ? '拍晚啦，击掌已经结束了。'
          : '没拍到击掌。让「拍照」和两块「击掌」排在同一行。';
    }
    if (beat === level.beats && !frames.some((f) => f.photo) && !photo)
      return '四拍都在等呢。把一块「等一拍」换成「拍照」吧！';
    return '';
  }
  frame.problem = problem();
  frames.push(frame);
  return { ok: true, message: caption };
}
