import { branch, broadcast, chain, go, receive, repeat, result, start, step, target } from './scripts.js';

export const stairHill = {
  id: 'stair-hill',
  starterActor: 'tank',
  title: '丘陵会合',
  roles: ['tank', 'foot', 'launcher'],
  stars: 2,
  signals: ['support', 'clear'],
  board: {
    rows: 4, columns: 8, flag: 'A8', ammo: 1, hides: ['B6'], hills: ['C1', 'B2', 'D3', 'C4'],
    starts: { tank: ['D1'], foot: ['A1'], launcher: ['A2'] },
  },
  scenarios: [{ id: 'A', enemies: { B6: 'tank' } }, { id: 'B', enemies: { B6: 'plane' } }],
  blocks: ['repeat', 'if_else', 'radar', 'radar_result', 'shell', 'missile', 'broadcast', 'flag'],
  story: '山丘之间有一条台阶小路。坦克先走完两级台阶，再根据雷达查到的棋子决定自己处理或呼叫导弹车。',
  goal: '用一次「重复 2 次」走完前两级台阶，再按雷达结果打通路。按照本次探测结果完成夺旗。',
  questions: ['哪两个移动模块放进循环？', '什么情况下坦克应该改发支援消息？'],
  teaching: [
    ['找重复的小段', '先找出一级台阶，再把同一段移动做两次。', [repeat(2, go('east', 1))]],
    ['根据雷达结果行动', '遇到坦克时可自己处理，遇到飞机时通知导弹车。', [result('B6', 'tank'), broadcast('support')]],
  ],
  hints: [
    '在棋盘上指一指第一级台阶。第二级也是同样两个方向。',
    '走完台阶，再沿这一行到目标旁边。雷达可以在原地呼叫。',
    '两种目标的处理角色不同，但成功处理之后都要通知士兵。',
  ],
  scripts: [
    { id: 'tank', actor: 'tank', y: 20, body: () => chain(start(), repeat(2, chain(go('east', 1), go('north', 1))),
      go('east', 2), target('radar', 'B6'), branch(true, result('B6', 'tank'),
        chain(target('shell', 'east'), broadcast('clear')), broadcast('support'))) },
    { id: 'foot-flag', actor: 'foot', y: 100, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
    { id: 'launcher', actor: 'launcher', y: 100, body: () =>
      chain(receive('support'), target('missile', 'B6'), broadcast('clear')) },
  ],
};
