import { colOf } from '../world.js';

function usedRepeatedRoute({ actor, actions, count }, scripts) {
  return scripts.some(({ actor: runner, trace }) => runner === actor && trace.some((event) => {
    if (event.kind !== 'repeatEnd' || event.count !== count) return false;
    const actual = trace.filter((item) => item.kind === 'action' && item.ok && item.parents.some(({ id }) => id === event.id));
    return actual.length === actions.length * count && actual.every(({ key }, index) => key === actions[index % actions.length]);
  }));
}

function usedReportGuard(actor, reports, scripts) {
  const last = [...reports].at(-1);
  return scripts.some((script) => script.actor === actor && script.trigger === last && script.trace.some((event) =>
    event.kind === 'if' && event.key === 'lastReport' && event.pass && script.trace.some((action) =>
      action.kind === 'action' && action.key === 'missile' && action.ok &&
      action.parents.some(({ id, branch }) => id === event.id && branch))));
}

export function judge(world, level, { sent, received, scripts = [] }) {
  if (world.error) return { ok: false, text: world.error };
  if (!world.bridge && level.board.build) return { ok: false, text: '桥还没架好。检查士兵的程序。' };
  if (level.board.build && !sent.has('bridge') && !received?.has('tank') && !level.radioCrossing) {
    return { ok: false, text: '坦克还在等「桥已修好」。看看广播记录。' };
  }
  if (level.requiredSignals?.some((signal) => !sent.has(signal))) return { ok: false, text: '有一条任务消息还没发出。对照任务说明和广播记录检查。' };
  if (level.radioCrossing) {
    const { actor, message } = level.radioCrossing;
    const broadcasts = scripts.flatMap((script) => script.trace.filter((item) => item.kind === 'broadcast'));
    const sentBySoldier = scripts.some((script) => {
      if (script.actor !== 'foot') return false;
      const bridge = script.trace.findIndex((item) => item.kind === 'action' && item.key === 'build' && item.ok);
      return bridge !== -1 && script.trace.slice(bridge + 1).some((item) => item.kind === 'broadcast' && item.key === message);
    });
    const movedAfterReceiving = scripts.some((script) => script.actor === actor && script.trigger === message &&
      script.trace.some((item) => item.kind === 'action' && item.key === 'east' && item.ok));
    if (broadcasts.length > 1) {
      return { ok: false, text: '这一关只需要一次「桥已修好」广播。检查程序里是否多了一块广播模块。' };
    }
    if (!sentBySoldier) {
      return { ok: false, text: '让士兵先架桥，再广播「桥已修好」。' };
    }
    if (!movedAfterReceiving || colOf(world.actors[actor].cell) <= level.board.river) {
      return { ok: false, text: '让坦克收到「桥已修好」后从桥上过河。' };
    }
    return world.flagTaken ? { ok: true, text: '坦克收到消息后过了桥，士兵也夺到旗了！' } :
      { ok: false, text: '坦克已经过桥。让士兵一路向右到 C8，再夺旗。' };
  }
  if (Object.keys(world.enemies).length) return { ok: false, text: '还有红队玩具在棋盘上。查看运行记录，找找哪个角色还没出发。' };
  if (!world.flagTaken) return { ok: false, text: '红队已清除，士兵还没夺旗。检查「可以夺旗」的广播和接收程序。' };
  if (Object.entries(level.destinations ?? {}).some(([id, cell]) => world.actors[id].cell !== cell)) {
    return { ok: false, text: '南坦克还没到 C3 接应。检查它收到「分头出发」后的程序。' };
  }
  if (level.repeatRoute && !usedRepeatedRoute(level.repeatRoute, scripts)) {
    return { ok: false, text: '到达了目标。再用「重复 2 次」写出坦克的两个台阶。' };
  }
  if (level.reportGuard && !usedReportGuard(level.reportGuard, world.reports, scripts)) {
    return { ok: false, text: '已经夺旗。还要在第二份回执启动的程序里，用「最后报到」判断后再发射。' };
  }
  return { ok: true, text: '红队玩具全部清除，士兵已夺旗！' };
}
