import { broadcast, chain, go, receive, start, step } from './scripts.js';

const roles = ['foot', 'tank', 'tank2'];
const roleNames = { tank: '北坦克', tank2: '南坦克' };
const actorTypes = { tank2: 'tank' };
const splitExample = ['一条广播，两个接收程序', '北坦克和南坦克都选「分头出发」。两个接收脚本都启动，各做自己的任务。',
  [broadcast('depart'), chain(receive('depart'), go('east', 3)), chain(receive('depart'), go('east', 2))]];

export const twoReceivers = {
  id: 'two-receivers',
  title: '一条消息，两路出发',
  roles, roleNames, stars: 1,
  signals: ['depart', 'clear'],
  requiredSignals: ['depart'],
  destinations: { tank2: 'C3' },
  story: '北坦克清除旗台守卫，南坦克到 C3 接应。士兵用电台一次通知两辆坦克。',
  goal: '补上一条「分头出发」广播，让南坦克到 C3、北坦克清除守卫、士兵夺旗。把一个接收脚本上下拖动，再试一次。',
  readyText: '试着预测哪两个角色会收到同一条消息。',
  teaching: [splitExample],
  hints: [
    '两个坦克的帽子积木都写着「当收到 分头出发」。',
    '把「广播 分头出发」接在士兵的「开始」下面。',
    '拖住南坦克的「当收到」，把整段上下移动，再核对两条接收记录和三个角色的结果。',
  ],
  board: {
    rows: 4, columns: 8, flag: 'D8', actorTypes,
    starts: { foot: ['D1', 'east'], tank: ['A1', 'east'], tank2: ['C1', 'east'] },
  },
  scenarios: [{ id: 'A', enemies: { A5: 'tank' } }],
  blocks: ['go_east', 'broadcast', 'shell', 'flag'],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: (ref) => chain(start(), ref && broadcast('depart')) },
    { id: 'foot-flag', actor: 'foot', y: 142, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
    { id: 'north', actor: 'tank', y: 56, body: () => chain(receive('depart'), go('east', 3), step('shell'), broadcast('clear')) },
    { id: 'south', actor: 'tank2', y: 155, body: () => chain(receive('depart'), go('east', 2)) },
  ],
};

export const twoRoutes = {
  id: 'two-routes',
  title: '双路开道',
  roles, roleNames, stars: 2,
  signals: ['depart', 'northReady', 'clear'],
  requiredSignals: ['depart', 'northReady', 'clear'],
  story: '两辆红队坦克分别守在北路和南路。北坦克清除守卫后，还要让南坦克知道北路已经打通。',
  goal: '给两辆坦克编排路线。南坦克先去 C3 等待，收到「北路畅通」后清除南路守卫，再通知士兵夺旗。',
  readyText: '先画出两辆坦克的停靠格，再决定在哪里发信。',
  teaching: [
    ['先分路，再接力', '两辆坦克先收到「分头出发」。南坦克先到 C3；等「北路畅通」再开启自己的第二段程序。',
      [receive('depart'), chain(receive('northReady'), go('east', 3))]],
  ],
  hints: [
    '北坦克从 B2 绕开 B4，要去 A6 朝右对着 A7；南坦克先从 B3 到 C3。',
    '北坦克朝上 1 格、朝右 4 格后清除 A7，接上「广播 北路畅通」。',
    '南坦克从 C3 向右 3 格，到 C6 清除 C7。确认两路畅通后发送「可以夺旗」。',
  ],
  board: {
    rows: 4, columns: 8, flag: 'D8', actorTypes, hills: ['B4', 'B5'],
    checkpoints: { northReady: { owner: 'tank', cell: 'A7', waiting: { actor: 'tank2', cell: 'C3' } } },
    starts: { foot: ['D1', 'east'], tank: ['B2', 'north'], tank2: ['B3', 'south'] },
  },
  scenarios: [{ id: 'A', enemies: { A7: 'tank', C7: 'tank' } }],
  blocks: ['go_north', 'go_south', 'go_east', 'shell', 'broadcast', 'flag'],
  scripts: [
    { id: 'foot-start', actor: 'foot', y: 20, body: () => chain(start(), broadcast('depart')) },
    { id: 'foot-flag', actor: 'foot', y: 143, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
    { id: 'north', actor: 'tank', y: 62, body: (ref) => chain(receive('depart'), ref && go('north', 1),
      ref && go('east', 4), step('shell'), ref && broadcast('northReady')) },
    { id: 'south-wait', actor: 'tank2', y: 30, body: (ref) => chain(receive('depart'), ref && go('south', 1)) },
    { id: 'south', actor: 'tank2', y: 175, body: (ref) => chain(receive('northReady'), ref && go('east', 3),
      step('shell'), ref && broadcast('clear')) },
  ],
};
