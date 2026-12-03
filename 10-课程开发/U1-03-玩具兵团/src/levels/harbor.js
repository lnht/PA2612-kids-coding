import { broadcast, chain, go, receive, start, step } from './scripts.js';

export const harbor = {
  id: 'harbor',
  starterActor: 'foot',
  index: 1,
  title: '打通渡口',
  stars: 1,
  roles: ['foot', 'tank'],
  signals: ['bridge', 'clear'],
  requiredSignals: ['bridge'],
  story: '红队坦克守着河对岸的旗台。士兵能架桥，绿队坦克过河后才能靠近守卫。守卫离场后，士兵再去夺旗。',
  goal: '让坦克过桥，清除红队坦克，再让士兵夺旗。',
  questions: ['士兵在哪一格发出过桥消息？', '坦克完成什么，才能通知士兵夺旗？'],
  teaching: [
    ['一条消息，两块模块', '广播和接收都选「桥已修好」。收到消息后，接收模块下面的整段程序才开始。',
      [broadcast('bridge'), receive('bridge')]],
    ['选方向，再填格数', '「向右 4 格」会让坦克朝右并走四格。桥架好后，坦克从桥头向右走到守卫旁边，再发射炮弹。',
      [chain(go('east', 4), step('shell'))]],
    ['什么时候发消息', '架好桥还要让开桥头。等士兵到 C6，再广播，让坦克出发。',
      [chain(go('east', 3), broadcast('bridge'))]],
  ],
  hints: [
    '从士兵架桥想起。桥修好后，看看士兵停在哪里才能让出桥头。',
    '用手指沿棋盘走一遍坦克的路线。过河前，它要先对准哪个桥头？',
    '试跑时检查两次接力。桥修好且让开后谁出发？守卫离场后谁出发？',
  ],
  board: {
    rows: 4, columns: 8, river: 3, build: 'C3', bridgeCell: 'C4', flag: 'D8',
    starts: { foot: ['C1'], tank: ['B3'] },
  },
  scenarios: [{ id: 'A', enemies: { C8: 'tank' } }],
  blocks: ['go_north', 'go_south', 'go_west', 'go_east', 'build', 'broadcast', 'shell', 'flag'],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: (ref) =>
      chain(start(), go('east', 2), step('build'), go('east', 3), ref && broadcast('bridge')) },
    { id: 'foot-flag', actor: 'foot', y: 288, body: () =>
      chain(receive('clear'), go('east', 2), go('south', 1), step('flag')) },
    { id: 'tank', actor: 'tank', y: 72, body: (ref) =>
      chain(receive('bridge'), go('south', 1), go('east', 4), step('shell'), ref && broadcast('clear')) },
  ],
};
