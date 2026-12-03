import { branch, broadcast, chain, go, receive, start, step, target } from './scripts.js';

const dispatch = (id, y, report) => ({ id, actor: 'launcher', y, body: (ref) => chain(receive(report),
  branch(false, target('last_report', report), ref && chain(target('missile', 'B8'), broadcast('clear')))) });

export const summit = {
  id: 'summit',
  starterActor: 'foot',
  title: '山顶夺旗',
  roles: ['foot', 'tank', 'tank2', 'launcher'],
  roleNames: { tank: '北坦克', tank2: '南坦克' },
  stars: 3,
  signals: ['depart', 'northReady', 'southReady', 'clear'],
  requiredSignals: ['depart', 'northReady', 'southReady', 'clear'],
  reportGuard: 'launcher',
  targets: { is_tank: ['A6'], missile: ['B8'] },
  story: '两辆坦克从不同小路上山。旗台旁还有一架红队飞机。导弹车收到两路报到后，才能确认山路上的工作已经完成，接着清除飞机并通知士兵。',
  goal: '用同一份程序试两种布置。两辆坦克各报到一次，导弹车只在第二份回执触发的程序里发射，再让士兵夺旗。',
  questions: ['先收到北路的回执，要继续等谁？', '两路完成的先后换了，哪段程序负责发射？'],
  readyText: '先说清谁报告北路、谁报告南路，再看导弹车应在哪次接收后行动。',
  teaching: [
    ['两份消息都有，才能继续', '导弹车有两个接收程序。第一次响时继续等；第二次响时，「最后报到」才会为触发这次程序的那一路成立。',
      [chain(receive('northReady'), branch(false, target('last_report', 'northReady'), target('missile', 'B8')))]],
    ['先后可以互换', 'A6 空着时北路先报；A6 有守卫时，北坦克要先处理它，南路会先报。两种情况都要用这套程序。',
      [branch(false, target('is_tank', 'A6'), step('shell')), receive('southReady')]],
  ],
  hints: [
    '两辆坦克同时出发。先用手指找出两条路线，看看哪条路要检查问号。',
    '试跑两种布置，对照两次报到的先后顺序。为什么先报到的一路还不能叫导弹车发射？',
    '设想导弹车刚收到一条回执。它要确认什么，才知道现在可以用掉唯一一枚导弹？',
  ],
  board: {
    rows: 4, columns: 8, flag: 'D8', ammo: 1, hides: ['A6'], hills: ['B4', 'B6'],
    actorTypes: { tank2: 'tank' },
    checkpoints: { northReady: { owner: 'tank', cell: 'A7' }, southReady: { owner: 'tank2', cell: 'C7' } },
    starts: { foot: ['D1'], tank: ['A2'], tank2: ['D3'], launcher: ['B1'] },
  },
  scenarios: [
    { id: 'A', enemies: { A7: 'tank', C7: 'tank', B8: 'plane' } },
    { id: 'B', enemies: { A6: 'tank', A7: 'tank', C7: 'tank', B8: 'plane' } },
  ],
  blocks: ['go_north', 'go_south', 'go_east', 'go_west', 'shell', 'missile', 'flag', 'broadcast', 'if', 'is_tank', 'last_report'],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () => chain(start(), broadcast('depart')) },
    { id: 'foot-flag', actor: 'foot', y: 143, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
    { id: 'north', actor: 'tank', y: 56, body: (ref) => chain(receive('depart'), go('east', 3),
      branch(false, target('is_tank', 'A6'), step('shell')), go('east', 1), step('shell'), ref && broadcast('northReady')) },
    { id: 'south', actor: 'tank2', y: 78, body: (ref) => chain(receive('depart'), go('north', 1), go('east', 3),
      step('shell'), go('east', 1), ref && broadcast('southReady')) },
    dispatch('dispatch-north', 42, 'northReady'),
    dispatch('dispatch-south', 305, 'southReady'),
  ],
};
