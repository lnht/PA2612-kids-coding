// C05 世界规则的实现：lane.start、move.right、mail.take、mail.drop、mail.done 与 repeat.n。
// 判定只读“本次运行是否合法结束且信是否落在收件格”，见各关 assessment.condition。
export const world = {
  create: (level) => ({
    position: level.lane.start,
    carrying: false,
    onDesk: true,
    delivered: false,
    stopped: null,
  }),
  apply(state, action, _amount, _target, level) {
    const reception = level.reception;
    if (action === 'pick') {
      if (state.position === 0 && state.onDesk) {
        state.onDesk = false;
        state.carrying = true;
        return { ok: true, message: '取信：信到阿邮手上，取件台空了。' };
      }
      // 规则公开：非 0 格或信已不在台面时取不到，信不动，程序继续。
      return { ok: true, message: '这里取不到信。', notice: true };
    }
    if (action === 'move') {
      if (state.position >= level.lane.end) {
        state.stopped = 'lane-end';
        return { ok: false, message: '格道到头了。', blockKind: 'move' };
      }
      state.position += 1;
      return { ok: true, message: '走到了第 ' + state.position + ' 格。' };
    }
    if (action === 'deliver') {
      if (!state.carrying) {
        state.stopped = 'empty-hands';
        return { ok: false, message: '阿邮手上没有信，放不下。', blockKind: 'deliver' };
      }
      if (state.position !== reception) {
        state.stopped = 'wrong-cell';
        return { ok: false, message: '这里不是收件格，信没有放下，还在阿邮手上。', blockKind: 'deliver' };
      }
      state.carrying = false;
      state.delivered = true;
      return { ok: true, message: '放信：信落在第 ' + reception + ' 格的收件窗口。' };
    }
    if (action === 'look') {
      return { ok: true, message: '看一眼：阿邮在第 ' + state.position + ' 格。', notice: true };
    }
    return { ok: false, message: '这块积木在这一关不能用。' };
  },
  // 运行合法结束（未越界、未在错误格放件）且信落在收件格
  judge: (state) => state.delivered
    ? { ok: true, message: '信送到了！收件格亮起“送到”。' }
    : { ok: false, message: state.carrying ? '信还在阿邮手里。最后还要让它把信放下。' : '信还在取件台上，没有送到。' },
};

