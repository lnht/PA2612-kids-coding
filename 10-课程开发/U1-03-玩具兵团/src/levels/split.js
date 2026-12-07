import { broadcast, chain, go, receive, receiveAll, start, step, target } from './scripts.js';

const revealRule = '未知敌人只有探测后才能打击。';
const attackRule = '导弹能打任何类型的敌方棋子。己方坦克只能打上下左右相邻格的敌方坦克和士兵。';

export const radarRelay = {
  id: 'two-receivers',
  starterActor: 'launcher',
  title: '雷达接力',
  roles: ['foot', 'tank', 'launcher'],
  stars: 1,
  signals: ['engage', 'support', 'clear'],
  legacyOwners: { 'foot-start': 'foot', launcher: 'launcher' },
  board: {
    rows: 4, columns: 8, flag: 'D8', hides: ['B6'], hills: ['C6'], ammo: 1,
    starts: { foot: ['D1'], tank: ['B1'], launcher: ['A1'] },
  },
  scenarios: [{ id: 'A', enemies: { B6: 'tank', B8: 'tank' } }, { id: 'B', enemies: { B6: 'plane', B8: 'tank' } }],
  blocks: ['shell', 'missile', 'flag', 'broadcast', 'radar'],
  story: '前方有一张编号为 1 的问号卡，后面还有一辆看得见的红方坦克。侦察机会飞过问号格并回传结果。',
  goal: '未知敌人只有探测后才能打击。清除两名敌人后，由士兵夺旗。',
  questions: ['问号还没探明时，能打击它吗？', '为什么看得见的红方坦克可以交给己方坦克？'],
  teaching: [
    ['先探测，再打击', revealRule + ' 雷达积木里的「?-1」对应 B6 的 1 号问号卡。侦察机飞过后，才会看见它是坦克还是飞机。', [target('radar', 'B6')]],
    ['按能力分工', attackRule, [target('missile', 'B6'), target('shell', 'east')]],
  ],
  taskRules: [
    revealRule, attackRule,
    '本关只有一枚导弹，由导弹车发射。',
    '可以经过友军所在的格子，停下的格子要空着。山丘挡住地面角色，需要绕过去。',
  ],
  hints: [
    '让导弹车先探明 B6 的「?-1」，再向 B6 发射导弹。',
    '导弹命中后广播「坦克出发」。己方坦克走到 B8 红方坦克的旁边，再选方向开炮。',
    '坦克打击成功后广播「可以夺旗」。士兵收到后去 D8 夺旗。',
  ],
  scripts: [
    { id: 'launcher-start', actor: 'launcher', y: 20, body: () =>
      chain(start(), target('radar', 'B6'), target('missile', 'B6'), broadcast('engage')) },
    { id: 'foot-flag', actor: 'foot', y: 260, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
    { id: 'tank', actor: 'tank', y: 54, body: () =>
      chain(receive('engage'), go('east', 6), target('shell', 'east'), broadcast('clear')) },
  ],
};

export const twoRoutes = {
  id: 'two-routes',
  starterActor: 'foot',
  finishOnFlag: true,
  title: '双路开道',
  roles: ['foot', 'tank', 'tank2'],
  roleNames: { tank: '坦克1', tank2: '坦克2' },
  stars: 2,
  signals: ['depart', 'northReady', 'southReady'],
  retiredSignals: ['clear'],
  messageLabels: { northReady: '任务1完成', southReady: '任务2完成' },
  board: {
    rows: 4, columns: 8, flag: 'D8', hills: ['B4', 'B5'], actorTypes: { tank2: 'tank' },
    starts: { foot: ['D1'], tank: ['B2'], tank2: ['B3'] },
    checkpoints: { northReady: { cell: 'A6' }, southReady: { cell: 'C6' } },
  },
  scenarios: [{ id: 'A', enemies: { A6: 'tank', C6: 'foot' } }],
  blocks: ['shell', 'strike', 'broadcast', 'flag', 'receive_all'],
  story: '两座山丘挡住直路。清除北边的红坦是任务1，清除南边的红方士兵是任务2。',
  goal: '任务1由坦克清除红坦。任务2可以交给坦克，也可以由士兵从下方打击。完成两项任务后，士兵到旗台夺旗。',
  questions: ['哪些角色能清除南边的红方士兵？', '哪一处守卫清除后，可以广播「任务1完成」？'],
  teaching: [['两项任务各有回报', '北边红坦清除后可以发「任务1完成」，南边守卫清除后可以发「任务2完成」。',
    [broadcast('northReady'), broadcast('southReady')]],
    ['两辆坦克分工', '如果两项任务都交给坦克，士兵可以等齐两条回报再出发。', [receiveAll('northReady', 'southReady')]],
    ['士兵也能清除守卫', '士兵可以走到红方士兵的相邻格，选对方向打击，再去旗台。', [target('strike', 'north')]]],
  hints: [
    '找两座山丘的上方和下方，分别为两辆坦克选一条路。',
    '炮弹的方向以积木选项为准。先到守卫旁边，再选择方向。',
    '可以让两辆坦克同时出发，也可以让士兵接到「任务1完成」后从 D6 向上打击，再去夺旗。',
  ],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () => chain(start(), broadcast('depart')) },
    { id: 'foot-flag', actor: 'foot', y: 143, body: () => chain(receiveAll('northReady', 'southReady'), go('east', 7), step('flag')) },
    { id: 'north', actor: 'tank', y: 62, body: () =>
      chain(receive('depart'), go('north', 1), go('east', 3), target('shell', 'east'), broadcast('northReady')) },
    { id: 'south', actor: 'tank2', y: 100, body: () =>
      chain(receive('depart'), go('south', 1), go('east', 2), target('shell', 'east'), broadcast('southReady')) },
  ],
};

// The soldier can handle the southern target after tank 1 reports.
export const twoRoutesWithSoldier = [
  ...twoRoutes.scripts.filter(({ id }) => id === 'foot-start' || id === 'north'),
  { id: 'foot-flag', actor: 'foot', y: 143, body: () => chain(receive('northReady'),
    go('east', 5), target('strike', 'north'), broadcast('southReady'), go('east', 2), step('flag')) },
];
