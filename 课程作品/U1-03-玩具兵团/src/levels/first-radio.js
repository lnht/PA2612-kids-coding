import { broadcast, chain, go, receive, receiveAll, start, step, target } from './scripts.js';

export const firstRadio = {
  id: 'first-radio',
  starterActor: 'foot',
  title: '桥修好再出发',
  roles: ['foot', 'tank'],
  stars: 1,
  signals: ['bridge', 'clear'],
  legacyOwners: { 'foot-flag': 'foot' },
  board: {
    rows: 4, columns: 8, river: 3, build: 'C3', bridgeCell: 'C4', flag: 'C8', flagEscort: 'tank',
    starts: { foot: ['C1'], tank: ['C2'] },
  },
  scenarios: [{ id: 'A', enemies: { C7: 'tank' } }],
  blocks: ['build', 'shell', 'broadcast', 'flag'],
  story: '一条河挡住了士兵和坦克。士兵能架桥，也能用电台告诉坦克什么时候出发。',
  goal: '士兵架桥后广播「桥已修好」。坦克过桥清除旗台前的红方坦克，回报「可以夺旗」，士兵再去旗台夺旗。',
  taskRules: [
    '士兵到架桥区才能架桥。士兵和坦克都从桥上过河。',
    '可以经过友军所在的格子，停下的格子要空着。',
    '坦克走到红方坦克旁边，向相邻一格开炮。只有士兵能在旗台格执行「夺旗」。',
  ],
  questions: ['谁发消息？谁在等这条消息？', '士兵走到哪里才能架桥？'],
  exampleActors: ['foot', 'tank'],
  teaching: [
    ['认识广播', '广播和「当收到」里的消息名要一样。', [broadcast('bridge'), receive('bridge')]],
    ['清除守卫再夺旗', '坦克向右开炮后回报。士兵收到「可以夺旗」，走到旗台格执行「夺旗」。',
      [target('shell', 'east'), receive('clear'), step('flag')]],
  ],
  hints: [
    '先找到架桥区，数数士兵要走几格。架桥之后再发消息。',
    '坦克收到同名消息后过桥，到红方坦克左边一格，向右开炮，然后回报「可以夺旗」。',
    '士兵收到回报，再沿着旗台所在的一行向右走到旗台格，接上「夺旗」。',
  ],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () =>
      chain(start(), go('east', 2), step('build'), broadcast('bridge')) },
    { id: 'tank', actor: 'tank', y: 70, body: () =>
      chain(receive('bridge'), go('east', 4), target('shell', 'east'), broadcast('clear')) },
    { id: 'foot-flag', actor: 'foot', y: 190, body: () => chain(receive('clear'), go('east', 5), step('flag')) },
  ],
};

const roles = ['foot', 'tank', 'tank2'];
export const parallelRadio = {
  id: 'wrong-radio',
  starterActor: 'foot',
  draftVersion: 1,
  title: '一声出发，两岸开路',
  roles,
  roleNames: { tank: '坦克1', tank2: '坦克2' },
  stars: 1,
  signals: ['depart', 'northReady', 'southReady'],
  messageLabels: { northReady: '坦克1任务完成', southReady: '坦克2任务完成' },
  radioPractice: {
    message: 'depart',
    actions: [
      { actor: 'tank', commands: [go('south', 1), target('shell', 'east')], report: 'northReady' },
      { actor: 'tank2', commands: [target('shell', 'south')], report: 'southReady' },
    ],
  },
  board: {
    rows: 4, columns: 8, river: 3, flag: 'D8', actorTypes: { tank2: 'tank' },
    starts: { foot: ['C5'], tank: ['A2'], tank2: ['C7'] },
    hills: ['C8'],
    checkpoints: { northReady: { owner: 'tank', cell: 'B3' }, southReady: { owner: 'tank2', cell: 'D7' } },
  },
  scenarios: [{ id: 'A', enemies: { B3: 'tank', D7: 'tank' } }],
  blocks: ['shell', 'flag', 'broadcast', 'receive_all'],
  story: '河的两边各有一辆红方坦克。右岸的守卫堵在旗台入口。两辆绿方坦克已经在各自岸边待命。',
  goal: '士兵广播一次「分头出发」。两辆坦克各自清除一岸的守卫并回报，士兵等齐两条消息再夺旗。',
  questions: ['士兵只发一次，哪两辆坦克应该收到？', '只收到「坦克2任务完成」时，还在等哪条消息？'],
  teaching: [
    ['士兵发一次', '一次广播可以让两辆坦克各自开始行动。', [broadcast('depart')]],
    ['两辆坦克都接收', '在两辆坦克的泳道里各放一个「当收到」，选同一个消息名。', [receive('depart')]],
    ['向相邻一格开炮', '坦克走到守卫旁边，再选开炮方向。', [target('shell', 'east')]],
    ['两路回报齐了再行动', '两辆坦克各发一条不同的回报。士兵记住先到的一条，等另一条也到了才出发。',
      [receiveAll('northReady', 'southReady')]],
  ],
  taskRules: [
    '这段河没有桥。每辆坦克负责自己这一岸的守卫。',
    '坦克可以向上、下、左、右的相邻一格开炮。士兵负责夺旗。',
    '只有士兵从「开始」出发，两辆坦克等「当收到」。',
  ],
  hints: [
    '士兵发出「分头出发」。两辆坦克都等这条消息。',
    '坦克1先向下一格，再向右开炮。坦克2已经在守卫旁边，直接向下开炮。',
    '两辆坦克各发自己的任务完成消息。士兵等齐后，向下走到旗台所在的一行，再向右夺旗。',
    '单步看一条广播和两条接收记录。把一辆坦克的整段程序在同一泳道里往下拖，再运行一次。',
  ],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () =>
      chain(start(), broadcast('depart')) },
    { id: 'north', actor: 'tank', y: 56, body: () =>
      chain(receive('depart'), go('south', 1), target('shell', 'east'), broadcast('northReady')) },
    { id: 'south', actor: 'tank2', y: 105, body: () =>
      chain(receive('depart'), target('shell', 'south'), broadcast('southReady')) },
    { id: 'foot-flag', actor: 'foot', y: 145, body: () =>
      chain(receiveAll('northReady', 'southReady'), go('south', 1), go('east', 3), step('flag')) },
  ],
};
