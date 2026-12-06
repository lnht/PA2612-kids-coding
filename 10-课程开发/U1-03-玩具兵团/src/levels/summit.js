import { broadcast, chain, go, receive, receiveAll, start, step, target } from './scripts.js';

export const summit = {
  id: 'summit',
  starterActor: 'foot',
  title: '山顶夺旗',
  roles: ['foot', 'tank', 'tank2', 'launcher'],
  roleNames: { tank: '坦克1', tank2: '坦克2' },
  legacyOwners: { 'dispatch-north': 'launcher', 'dispatch-south': 'launcher' },
  stars: 3,
  signals: ['depart', 'northReady', 'southReady', 'clear'],
  messageLabels: { depart: '执行任务1和2', northReady: '任务1完成', southReady: '任务2完成', clear: '任务3完成' },
  supportTarget: 'B8',
  story: '两辆坦克分别负责两条山路。未知敌人1被山丘围住，导弹车要等两条路都报到，才能用唯一一枚导弹支援。',
  goal: '同一次广播让两辆坦克出发。每辆坦克清除自己路线的守卫后回报。导弹车只在第二份不同的回报到达后发射，再让士兵夺旗。',
  questions: ['先收到一条回执时还在等谁？', '如果到达顺序反过来，导弹还会发几次？'],
  teaching: [
    ['一条命令，两路行动', '两辆坦克都等「执行任务1和2」。北路回报「任务1完成」，南路回报「任务2完成」。', [broadcast('depart'), receive('depart')]],
    ['两路都报到才支援', '导弹车用一个事件等北路和南路两条消息。先到的一条会被记住，收齐才发射。', [receiveAll('northReady', 'southReady')]],
  ],
  hints: [
    '士兵先呼叫雷达，再同时通知两辆坦克。每辆坦克清除自己路线上的守卫。',
    '给导弹车接上等待两条消息的积木。收齐后只发射一次，再通知士兵。',
    '试着把某一路的前进拆成两段，看看回报顺序换了以后，导弹是否还是只发一次。',
  ],
  board: {
    rows: 4, columns: 8, flag: 'D8', ammo: 1, hides: ['B8'], hills: ['A8', 'B7', 'C8'],
    actorTypes: { tank2: 'tank' },
    checkpoints: { northReady: { owner: 'tank', cell: 'A6' }, southReady: { owner: 'tank2', cell: 'C6' } },
    missileNeedsReports: true,
    starts: { foot: ['D1'], tank: ['A1'], tank2: ['C1'], launcher: ['B1'] },
  },
  scenarios: [{ id: 'A', enemies: { A6: 'tank', C6: 'tank', B8: 'plane' } }],
  blocks: ['radar', 'shell', 'missile', 'flag', 'broadcast', 'if', 'last_report', 'receive_all'],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () => chain(start(), target('radar', 'B8'), broadcast('depart')) },
    { id: 'foot-flag', actor: 'foot', y: 180, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
    { id: 'north', actor: 'tank', y: 56, body: () =>
      chain(receive('depart'), go('east', 4), target('shell', 'east'), broadcast('northReady')) },
    { id: 'south', actor: 'tank2', y: 78, body: () =>
      chain(receive('depart'), go('east', 4), target('shell', 'east'), broadcast('southReady')) },
    { id: 'dispatch-all', actor: 'launcher', y: 42,
      body: () => chain(receiveAll('northReady', 'southReady'), target('missile', 'B8'), broadcast('clear')) },
  ],
};
