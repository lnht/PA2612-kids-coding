import { broadcast, chain, go, receive, start, step } from './scripts.js';

const bridgeMission = {
  roles: ['foot', 'tank'],
  starterActor: 'foot',
  stars: 1,
  signals: ['bridge', 'ready', 'clear'],
  board: {
    rows: 4, columns: 8, river: 3, build: 'C3', bridgeCell: 'C4', flag: 'D8',
    starts: { foot: ['C1'], tank: ['C2'] },
  },
  scenarios: [{ id: 'A', enemies: { C8: 'tank' } }],
  blocks: ['go_east', 'go_south', 'build', 'broadcast', 'shell', 'flag'],
};

const soldier = (id, body) => ({ id, actor: 'foot', y: id === 'foot-start' ? 20 : 280, body });
const build = (...end) => chain(start(), go('east', 2), step('build'), go('east', 2), ...end);
const takeFlag = soldier('foot-flag', () => chain(receive('clear'), go('south', 1), go('east', 3), step('flag')));
const wrongRadioTank = { id: 'tank', actor: 'tank', y: 70, body: () =>
  chain(receive('bridge'), go('east', 5), step('shell'), broadcast('clear')) };

export const firstRadio = {
  ...bridgeMission,
  id: 'first-radio',
  title: '桥修好再出发',
  story: '一条河挡住了士兵和坦克去旗台的路。',
  goal: '士兵架桥并发一次「桥已修好」。坦克收到后过桥，士兵向右到 C8 夺旗。',
  taskRules: ['士兵到架桥区才能架桥。', '坦克从桥上过河。'],
  questions: ['哪一个角色发消息？', '坦克什么时候开始移动？'],
  exampleActors: ['foot', 'tank'],
  radioCrossing: { actor: 'tank', message: 'bridge' },
  legacyOwners: { 'foot-flag': 'foot' },
  board: { ...bridgeMission.board, flag: 'C8' },
  scenarios: [{ id: 'A', enemies: {} }],
  blocks: ['go_east', 'build', 'broadcast', 'flag'],
  readyText: '找一找哪一段会先跑，在哪一格发出「桥已修好」。',
  teaching: [
    ['认识广播', '广播和「当收到」里的消息名要一样。', [broadcast('bridge'), receive('bridge')]],
  ],
  hints: [
    '先在棋盘上找出架桥区。数一数，士兵要走几格才能开始架桥？',
    '桥架好后，士兵发出消息。坦克要等同一条消息，再找一个对岸的空格停下。',
    '找出士兵到旗台的路线。单步试跑时，看看广播发出前坦克是否一直在等。',
  ],
  scripts: [
    soldier('foot-start', () => chain(start(), go('east', 2), step('build'), broadcast('bridge'), go('east', 5), step('flag'))),
    { id: 'tank', actor: 'tank', y: 70, body: () => chain(receive('bridge'), go('east', 5)) },
  ],
};

export const wrongRadio = {
  ...bridgeMission,
  id: 'wrong-radio',
  title: '坦克怎么没动',
  story: '坦克还是停在桥这边。桥已经修好，士兵的电台却发了另一条消息。',
  goal: '找出示例中的消息错误，再搭一份消息相符的程序，让绿队夺旗。',
  questions: ['示例里的两个消息名一样吗？', '你准备改发送端还是接收端？'],
  readyText: '先对照任务说明里的两块消息模块，再搭士兵和坦克的程序。',
  teaching: [
    ['先找消息名', '广播的名称和「当收到」里的名称要一样。看看运行记录中实际发出了哪条。',
      [broadcast('ready'), receive('bridge')]],
  ],
  hints: [
    '读出示例里士兵发送和坦克等待的消息名，找出不同的地方。',
    '在自己的程序里，先约定双方用哪条消息。坦克过桥后要到哪一格，才能清除守卫？',
    '试跑时，看看坦克是否收到第一条消息。守卫离场后，士兵怎样知道可以去夺旗？',
  ],
  scripts: [soldier('foot-start', (ref) => build(broadcast(ref ? 'bridge' : 'ready'))), takeFlag, wrongRadioTank],
};
