import { broadcast, chain, go, receive, start, step, target } from './scripts.js';

export const hill = {
  id: 'hill',
  title: '唯一一枚导弹',
  roles: ['foot', 'tank', 'launcher'],
  stars: 2,
  signals: ['engage', 'support', 'clear'],
  supportTarget: 'B7',
  board: {
    rows: 4, columns: 8, flag: 'D8', ammo: 1, hides: ['D5', 'B7'], hills: ['A7', 'B6', 'B8', 'C7'],
    starts: { foot: ['D1'], tank: ['D2'], launcher: ['A1'] },
  },
  scenarios: [{ id: 'A', enemies: { D5: 'tank', B7: 'tank' } }, { id: 'B', enemies: { D5: 'tank', B7: 'plane' } }],
  blocks: ['radar', 'shell', 'missile', 'flag', 'broadcast'],
  story: '地图上有两个未知敌人。一处在开阔地，一处被山丘围住。队里只有一枚导弹。',
  goal: '选一个角色率先出发。探明两个未知敌人，让坦克处理开阔地目标，把唯一的导弹留给被山丘围住的目标，再通知士兵夺旗。',
  questions: ['哪个目标的上下左右都走不到？', '如果对开阔地用了导弹，还能怎样处理另一个目标？'],
  teaching: [
    ['逐个探测', '雷达可以从任意位置呼叫。侦察机每次只探明一个指定的未知敌人。', [target('radar', 'D5'), target('radar', 'B7')]],
    ['留出一枚导弹', '导弹可以飞过山丘。先想好坦克能够处理哪个目标。', [target('missile', 'B7')]],
  ],
  hints: [
    '找出两个未知敌人，分别呼叫雷达探测。',
    '先让坦克处理可以走到旁边的目标，再叫导弹车支援。',
    '选发射导弹模块后可点击舞台填坐标。打击成功后通知士兵。',
  ],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () =>
      chain(start(), target('radar', 'D5'), target('radar', 'B7'), broadcast('engage')) },
    { id: 'foot-flag', actor: 'foot', y: 235, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
    { id: 'tank', actor: 'tank', y: 55, body: () =>
      chain(receive('engage'), go('east', 2), target('shell', 'east'), broadcast('support')) },
    { id: 'launcher', actor: 'launcher', y: 100, body: () =>
      chain(receive('support'), target('missile', 'B7'), broadcast('clear')) },
  ],
};
