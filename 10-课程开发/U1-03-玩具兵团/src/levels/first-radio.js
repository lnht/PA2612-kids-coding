import { broadcast, chain, go, receive, start, step } from './scripts.js';

const bridgeMission = {
  roles: ['foot', 'tank'],
  stars: 1,
  signals: ['bridge', 'ready', 'clear'],
  board: {
    rows: 4, columns: 8, river: 3, build: 'C3', bridgeCell: 'C4', flag: 'D8',
    starts: { foot: ['C1', 'east'], tank: ['C2', 'east'] },
  },
  scenarios: [{ id: 'A', enemies: { C8: 'tank' } }],
  blocks: ['go_east', 'go_south', 'build', 'broadcast', 'shell', 'flag'],
};

const soldier = (id, body) => ({ id, actor: 'foot', y: id === 'foot-start' ? 20 : 280, body });
const build = (...end) => chain(start(), go('east', 2), step('build'), go('east', 2), ...end);
const takeFlag = soldier('foot-flag', () => chain(receive('clear'), go('south', 1), go('east', 3), step('flag')));
const tank = (full) => ({ id: 'tank', actor: 'tank', y: 70, body: (ref) =>
  chain(receive('bridge'), (full || ref) && go('east', 5), step('shell'), broadcast('clear')) });

export const firstRadio = {
  ...bridgeMission,
  id: 'first-radio',
  title: '桥修好再出发',
  story: '河对岸有一辆红队坦克。绿队坦克留在原地，等士兵架好桥后发来消息。',
  goal: '在坦克「当收到」下面补上移动，再单步看它怎样收到消息、过桥和清除守卫。最后看士兵夺旗。',
  readyText: '找一找哪一段会先跑，在哪一格发出「桥已修好」。',
  teaching: [
    ['广播发出去，「当收到」才开始', '士兵发「桥已修好」，坦克找同名的接收模块。接收模块下面的动作按积木顺序执行。',
      [broadcast('bridge'), chain(receive('bridge'), go('east', 5))]],
  ],
  hints: [
    '单步看士兵架桥。坦克收到消息前还在 C2。',
    '坦克要在 C7 停下，下一格 C8 才是红队。数数 C2 到 C7 有几格。',
    '将「向右 5 格」插在坦克「当收到 桥已修好」与「发射炮弹」之间。',
  ],
  scripts: [soldier('foot-start', () => build(broadcast('bridge'))), takeFlag, tank(false)],
};

export const wrongRadio = {
  ...bridgeMission,
  id: 'wrong-radio',
  title: '坦克怎么没动',
  story: '坦克还是停在桥这边。桥已经修好，士兵的电台却发了另一条消息。',
  goal: '先试跑，找出发送和接收哪里对不上。改一条消息让它们对上，再让绿队夺旗。',
  readyText: '先看运行记录里的广播，再和坦克接收的消息对照。',
  teaching: [
    ['先找消息名', '广播的名称和「当收到」里的名称要一样。看看运行记录中实际发出了哪条。',
      [broadcast('ready'), receive('bridge')]],
  ],
  hints: [
    '桥有了，坦克也有程序。先从士兵最后一块积木找起。',
    '运行记录中只有「准备出发」，坦克在等「桥已修好」。',
    '打开士兵广播的下拉框，把「准备出发」改为「桥已修好」，再试跑。',
  ],
  scripts: [soldier('foot-start', (ref) => build(broadcast(ref ? 'bridge' : 'ready'))), takeFlag, tank(true)],
};
