import { broadcast, chain, go, receive, start, step, target } from './scripts.js';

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
  scenarios: [{ id: 'A', enemies: {} }],
  blocks: ['build', 'broadcast', 'flag'],
  story: '一条河挡住了士兵和坦克。士兵能架桥，也能用电台告诉坦克什么时候出发。',
  goal: '士兵架桥后广播「桥已修好」。两位队友都到对岸后，士兵沿同一行继续走到旗台夺旗。',
  taskRules: [
    '士兵到架桥区才能架桥。士兵和坦克都从桥上过河。',
    '可以经过友军所在的格子，停下的格子要空着。',
    '坦克也要到达对岸，士兵才可以夺旗。',
  ],
  questions: ['谁发消息？谁在等这条消息？', '士兵走到哪里才能架桥？'],
  exampleActors: ['foot', 'tank'],
  teaching: [
    ['认识广播', '广播和「当收到」里的消息名要一样。', [broadcast('bridge'), receive('bridge')]],
  ],
  hints: [
    '先找到架桥区，数数士兵要走几格。架桥之后再发消息。',
    '坦克收到同名的消息后沿桥过河，在对岸找一个空格停下。',
    '士兵沿着旗台所在的一行一路向右，到了旗台再夺旗。',
  ],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () =>
      chain(start(), go('east', 2), step('build'), broadcast('bridge'), go('east', 5), step('flag')) },
    { id: 'tank', actor: 'tank', y: 70, body: () => chain(receive('bridge'), go('east', 5)) },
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
  signals: ['depart'],
  radioPractice: {
    message: 'depart',
    actions: [
      { actor: 'tank', block: go('south', 1), label: '向下移动 1 格' },
      { actor: 'tank2', block: target('shell', 'south'), label: '向下开炮' },
    ],
  },
  board: {
    rows: 4, columns: 8, river: 3, flag: 'D8', actorTypes: { tank2: 'tank' },
    starts: { foot: ['C5'], tank: ['A2'], tank2: ['C7'] },
    hills: ['C8'],
  },
  scenarios: [{ id: 'A', enemies: { B3: 'tank', D7: 'tank' } }],
  blocks: ['shell', 'flag', 'broadcast'],
  story: '河的两边各有一辆红方坦克。右岸的守卫堵在旗台入口。两辆绿方坦克已经在各自岸边待命。',
  goal: '士兵广播一次「分头出发」。两辆坦克各自清除一岸的守卫，士兵再夺旗。',
  questions: ['士兵只发一次，哪两辆坦克应该收到？', '如果只有右岸的守卫离开，士兵走到旗台就能夺旗吗？'],
  teaching: [
    ['士兵发一次', '一次广播可以让两辆坦克各自开始行动。', [broadcast('depart')]],
    ['两辆坦克都接收', '在两辆坦克的泳道里各放一个「当收到」，选同一个消息名。', [receive('depart')]],
    ['向相邻一格开炮', '坦克走到守卫旁边，再选开炮方向。', [target('shell', 'east')]],
  ],
  taskRules: [
    '这段河没有桥。每辆坦克负责自己这一岸的守卫。',
    '坦克可以向上、下、左、右的相邻一格开炮。士兵负责夺旗。',
    '只有士兵从「开始」出发，两辆坦克等「当收到」。',
  ],
  hints: [
    '士兵发出「分头出发」。两辆坦克都等这条消息。',
    '坦克1先向下一格，再向右开炮。坦克2已经在守卫旁边，直接向下开炮。',
    '士兵先往下走到旗台所在的那一行，再向右走到旗台夺旗。',
    '单步看一条广播和两条接收记录。把一辆坦克的整段程序在同一泳道里往下拖，再运行一次。',
  ],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () =>
      chain(start(), broadcast('depart'), go('south', 1), go('east', 3), step('flag')) },
    { id: 'north', actor: 'tank', y: 56, body: () =>
      chain(receive('depart'), go('south', 1), target('shell', 'east')) },
    { id: 'south', actor: 'tank2', y: 105, body: () =>
      chain(receive('depart'), target('shell', 'south')) },
  ],
};
