import { broadcast, chain, go, receive, start, step, target } from './scripts.js';

export const harbor = {
  id: 'harbor',
  starterActor: 'foot',
  title: '打通渡口',
  roles: ['foot', 'tank'],
  stars: 1,
  signals: ['bridge', 'clear'],
  board: {
    rows: 4, columns: 8, river: 3, build: 'C3', bridgeCell: 'C4', flag: 'D8',
    starts: { foot: ['C1'], tank: ['B3'] },
  },
  scenarios: [{ id: 'A', enemies: { C8: 'tank' } }],
  blocks: ['build', 'shell', 'flag', 'broadcast'],
  story: '红方坦克守在河对岸。士兵能为坦克搭桥，过河之后，坦克才能走到守卫旁边。',
  goal: '士兵架桥并广播，坦克过桥清除守卫后回报。士兵收到回报后再去夺旗。',
  questions: ['在哪里给从北侧过来的坦克让路？', '什么动作完成之后，才能报「可以夺旗」？'],
  teaching: [
    ['听到桥已修好再出发', '同名的广播和接收把士兵与坦克的程序连起来。', [broadcast('bridge'), receive('bridge')]],
    ['选打击方向', '坦克在守卫相邻格选择方向发射炮弹。', [target('shell', 'east')]],
  ],
  hints: [
    '士兵架桥后先走到对岸，让坦克能停到架桥区。',
    '坦克先走到能沿桥过河的那一行，再沿桥去守卫旁。',
    '坦克打击成功才回报。士兵收到回报后去旗台。',
  ],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () =>
      chain(start(), go('east', 2), step('build'), go('east', 3), broadcast('bridge')) },
    { id: 'foot-flag', actor: 'foot', y: 290, body: () =>
      chain(receive('clear'), go('east', 2), go('south', 1), step('flag')) },
    { id: 'tank', actor: 'tank', y: 77, body: () =>
      chain(receive('bridge'), go('south', 1), go('east', 4), target('shell', 'east'), broadcast('clear')) },
  ],
};
