const failed = (text) => ({ ok: false, text });

export function judge(world, level) {
  if (world.error) return failed(world.error);
  if (!world.flagTaken && world.ammo === 0) {
    if (world.enemies[level.supportTarget]) {
      return failed('导弹已经用在别处。重新试跑，把导弹留给被山丘围住的目标。');
    }
    if ([...world.radar].some(([cell, enemy]) => enemy === 'plane' && world.enemies[cell] === 'plane')) {
      return failed('导弹已经用完。请把导弹留给雷达探明的敌方飞机。');
    }
  }
  const tacticalIssue = world.tactics?.issues.values().next().value;
  if (tacticalIssue) return failed(tacticalIssue);
  const blockedOrder = world.blockedOrders?.values().next().value;
  if (!world.flagTaken && blockedOrder) return failed(blockedOrder);
  if (Object.keys(world.enemies).length) return failed('还有红方棋子在棋盘上。清除后再夺旗。');
  if (world.board?.airSupport && !world.flagTaken) {
    const pending = Object.keys(world.board.checkpoints).filter((key) => !world.reports.has(key));
    if (pending.length) return failed('两个目标都已清除。请让完成任务的角色广播' +
      pending.map((key) => '「' + level.messageLabels[key] + '」').join('和') + '。');
  }
  if (!world.flagTaken) return failed('让士兵到旗台格，执行「夺旗」。');
  return { ok: true, text: '任务完成，士兵已夺旗！' };
}
