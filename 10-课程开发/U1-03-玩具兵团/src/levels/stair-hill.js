import { branch, broadcast, chain, go, receive, repeat, start, step, target } from './scripts.js';

const climbs = () => chain(go('east', 1), go('north', 1));

export const stairHill = {
  id: 'stair-hill',
  title: '丘陵会合',
  roles: ['tank', 'foot'],
  stars: 2,
  signals: ['clear'],
  requiredSignals: ['clear'],
  repeatRoute: { actor: 'tank', actions: ['east', 'north'], count: 2 },
  targets: { is_tank: ['B6'] },
  story: '土堆把坦克的道路挤成两个相同的台阶。坡顶的问号格可能有守卫，也可能是空地。',
  goal: '用「重复」走完两个台阶，用条件处理 B6，再清除 B7 的守卫。用同一份程序，在两种布置都让士兵夺旗。',
  readyText: '找出路线中出现两次的方向组合，再看看哪个动作要放在循环之后。',
  teaching: [
    ['把相同的两步装进「重复」', '在棋盘上用手指走两格动作，再按同样的顺序走一次。程序也可以把这两个方向放进重复模块。',
      [repeat(2, climbs())]],
    ['空地可以通过', '坦克在 B5 先查看 B6。只有看到敌坦才发射炮弹。两种情况检查完都能继续到 B6。',
      [chain(branch(false, target('is_tank', 'B6'), step('shell')), go('east', 1))]],
  ],
  hints: [
    '坦克从 D1 到 B3 要绕开 D3 和 B2。试着用手指沿 D2、C2、C3、B3 走一遍。',
    '重复 2 次「向右 1 格、向上 1 格」，然后向右 2 格到 B5，判断 B6。',
    '如果 B6 有敌坦，就发射炮弹。再前往 B6 朝右清除 B7，广播「可以夺旗」。',
  ],
  board: {
    rows: 4, columns: 8, flag: 'D8', hides: ['B6'], hills: ['C1', 'B2', 'D3', 'C4'],
    starts: { tank: ['D1', 'east'], foot: ['A1', 'east'] },
  },
  scenarios: [
    { id: 'A', enemies: { B6: 'tank', B7: 'tank' } },
    { id: 'B', enemies: { B7: 'tank' } },
  ],
  blocks: ['go_north', 'go_south', 'go_east', 'go_west', 'repeat', 'if', 'is_tank', 'shell', 'broadcast', 'flag'],
  scripts: [
    { id: 'tank', actor: 'tank', y: 20, body: (ref) => chain(start(), ref && repeat(2, climbs()), go('east', 2),
      branch(false, target('is_tank', 'B6'), ref && step('shell')), go('east', 1), step('shell'), ref && broadcast('clear')) },
    { id: 'foot-flag', actor: 'foot', y: 155, body: () => chain(receive('clear'), go('east', 7), go('south', 3), step('flag')) },
  ],
};
