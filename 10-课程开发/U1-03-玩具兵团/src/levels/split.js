import { broadcast, chain, go, receive, result, start, step, target } from './scripts.js';

export const radarRelay = {
  id: 'two-receivers',
  starterActor: 'launcher',
  title: '雷达接力',
  roles: ['foot', 'tank', 'launcher'],
  stars: 1,
  signals: ['engage', 'support', 'clear'],
  legacyOwners: { 'foot-start': 'foot', launcher: 'launcher' },
  surroundExample: true,
  board: {
    rows: 4, columns: 8, flag: 'D8', hides: ['B6'], hills: ['C6'], ammo: 1,
    starts: { foot: ['D1'], tank: ['B1'], launcher: ['A1'] },
  },
  scenarios: [{ id: 'A', enemies: { B6: 'tank', B8: 'tank' } }, { id: 'B', enemies: { B6: 'plane', B8: 'tank' } }],
  blocks: ['shell', 'missile', 'flag', 'broadcast', 'radar', 'radar_result', 'if_else'],
  story: '前方有一张编号为 1 的问号卡，后面还有一辆看得见的红方坦克。侦察机会飞过问号格并回传结果。',
  goal: '清除所有红方棋子，最后由士兵夺旗。可以让导弹车先侦察和打击，再通知坦克，最后由坦克通知士兵。',
  questions: ['如果问号卡翻出飞机，导弹要留给谁？', '导弹命中后该叫谁？谁来通知士兵？'],
  teaching: [
    ['先呼叫雷达，再查看', '积木里的「?-1」对应舞台上的 1 号问号卡。先探测，再看它是哪种棋子。', [target('radar', 'B6'), result('B6', 'tank')]],
    ['一枚导弹，两个目标', '导弹车命中一个目标后通知坦克。坦克走到另一个目标旁边，再选方向发射炮弹。', [target('missile', 'B6'), target('shell', 'east')]],
  ],
  hints: [
    '先呼叫雷达探明「?-1」。把导弹留给坦克打不到的目标；同一个坐标也能命中探明后的坦克。',
    '导弹命中后广播「坦克出发」。坦克沿本行走到剩下的目标旁边。',
    '坦克打击成功后广播「可以夺旗」，士兵收到再出发。',
  ],
  scripts: [
    { id: 'launcher-start', actor: 'launcher', y: 20, body: () =>
      chain(start(), target('radar', 'B6'), target('missile', 'B6'), broadcast('engage')) },
    { id: 'foot-flag', actor: 'foot', y: 260, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
    { id: 'tank', actor: 'tank', y: 54, body: () =>
      chain(receive('engage'), go('east', 6), target('shell', 'east'), broadcast('clear')) },
  ],
};

export const twoRoutes = {
  id: 'two-routes',
  starterActor: 'foot',
  title: '双路开道',
  roles: ['foot', 'tank', 'tank2'],
  roleNames: { tank: '坦克1', tank2: '坦克2' },
  stars: 2,
  signals: ['depart', 'northReady', 'clear'],
  board: {
    rows: 4, columns: 8, flag: 'D8', hills: ['B4', 'B5'], actorTypes: { tank2: 'tank' },
    starts: { foot: ['D1'], tank: ['B2'], tank2: ['B3'] },
  },
  scenarios: [{ id: 'A', enemies: { A6: 'tank', C6: 'foot' } }],
  blocks: ['shell', 'broadcast', 'flag'],
  story: '中间两座山丘挡住直路。坦克1负责北路，坦克2负责南路。两路守卫都离场后，士兵才能夺旗。',
  goal: '让士兵叫坦克1出发，再由坦克1通知坦克2。两辆坦克各处理本路线的守卫，最后通知士兵。',
  questions: ['坦克1和坦克2分别要去哪个方向？', '哪一次打击成功后才能发「北路畅通」？'],
  teaching: [['把任务交给队友', '每辆坦克打击成功后，广播消息交给下一位角色。', [target('shell', 'east'), broadcast('northReady')]]],
  hints: [
    '找两座山丘的上方和下方，分别为两辆坦克选一条路。',
    '炮弹的方向以模块选项为准。先到守卫旁边，再选择方向。',
    '用运行记录确认两辆坦克先后完成，最后轮到士兵。',
  ],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () => chain(start(), broadcast('depart')) },
    { id: 'foot-flag', actor: 'foot', y: 143, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
    { id: 'north', actor: 'tank', y: 62, body: () =>
      chain(receive('depart'), go('north', 1), go('east', 3), target('shell', 'east'), broadcast('northReady')) },
    { id: 'south', actor: 'tank2', y: 100, body: () =>
      chain(receive('northReady'), go('south', 1), go('east', 2), target('shell', 'east'), broadcast('clear')) },
  ],
};
