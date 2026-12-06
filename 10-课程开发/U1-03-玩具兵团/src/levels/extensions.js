import { branch, broadcast, chain, go, receive, repeat, result, start, step, target } from './scripts.js';

const area = { rows: 4, columns: 8, flag: 'D8' };
const twoTanks = { roleNames: { tank: '坦克1', tank2: '坦克2' } };
const twoTankTypes = { tank2: 'tank' };
const flagRun = () => chain(receive('clear'), go('east', 7), step('flag'));

export const twoOrders = {
  id: 'two-orders', starterActor: 'foot', roles: ['foot', 'tank', 'tank2'], ...twoTanks, stars: 2,
  signals: ['northGo', 'southGo', 'northReady', 'clear'],
  board: {
    ...area, actorTypes: twoTankTypes, starts: { foot: ['D1'], tank: ['A2'], tank2: ['C2'] },
    orders: {
      northGo: { owner: 'tank', label: '北路的坦克1' },
      southGo: { owner: 'tank2', label: '南路的坦克2', after: 'northReady' },
    },
    checkpoints: {
      northReady: { owner: 'tank', cell: 'A5', order: 'northGo' },
      clear: { owner: 'tank2', cell: 'C5', order: 'southGo' },
    },
    flagNeedsReports: true,
  },
  scenarios: [{ id: 'A', enemies: { A5: 'tank', C5: 'tank' } }],
  blocks: ['broadcast', 'shell', 'flag'],
  goal: '先用北路口令派出坦克1。它清除守卫并回报后，再用南路口令派出坦克2。最后由士兵夺旗。',
  taskRules: ['可以经过友军所在的格子，停下的格子要空着。',
    '「北路出发」只由坦克1接收，「南路出发」只由坦克2接收。',
    '北路坦克清除北路守卫并广播「北路畅通」后，士兵才能派南路坦克出发。',
    '南路坦克清除自己的守卫后广播「可以夺旗」。方向和打击位置可自行安排。'],
  teaching: [['不同队伍听不同口令', '给两辆坦克选不同的消息名，避免把南路提前叫出来。', [receive('northGo'), receive('southGo')]]],
  questions: ['谁应该听北路口令？', '哪一条回报到了，士兵才能发南路口令？'],
  hints: ['用士兵的「开始」叫北路坦克出发。', '北路打完回报，士兵用另一段接收程序叫南路。',
    '南路守卫清除后告诉士兵，士兵再去夺旗。'],
  scripts: [
    { id: 'orders-start', actor: 'foot', y: 16, body: () => chain(start(), broadcast('northGo')) },
    { id: 'orders-south', actor: 'foot', y: 137, body: () => chain(receive('northReady'), broadcast('southGo')) },
    { id: 'orders-flag', actor: 'foot', y: 250, body: flagRun },
    { id: 'orders-north-tank', actor: 'tank', y: 55, body: () =>
      chain(receive('northGo'), go('east', 2), target('shell', 'east'), broadcast('northReady')) },
    { id: 'orders-south-tank', actor: 'tank2', y: 72, body: () =>
      chain(receive('southGo'), go('east', 2), target('shell', 'east'), broadcast('clear')) },
  ],
};

export const ridgePass = {
  id: 'ridge-pass', starterActor: 'foot', roles: ['foot', 'tank'], stars: 2,
  signals: ['advance', 'atPosition'],
  board: {
    ...area, starts: { foot: ['D1'], tank: ['C2'] }, hills: ['A4', 'A5', 'B4', 'B5', 'D4', 'D5'],
    stations: { C4: '第一站', C6: '出口' }, handoff: ['C4', 'C6'],
  },
  scenarios: [{ id: 'A', enemies: { D7: 'foot' } }],
  blocks: ['broadcast', 'strike', 'flag', 'if_else', 'tank_at_exit'],
  goal: '坦克接到同一条口令后分两段通过窄口。每到一个停靠点先回报，士兵等它出谷后开路夺旗。',
  taskRules: ['坦克先到第一站，再到出口。每次收到「前进一段」只通过一段，到站广播「已到位」。',
    '山丘挡住了上下两边，坦克和士兵沿中间通道行动。',
    '把坦克的回报接在这段程序最后。士兵收到回报时，检查坦克是否已到出口。',
    '坦克完成两次回报后，士兵经过窄口，打击出口外相邻的红方士兵，再夺旗。可以经过友军，占着的格子不能停。'],
  teaching: [
    ['同一段程序可以再次启动', '第一次走完再回报，士兵收到回报才发下一次口令。', [receive('advance'), broadcast('atPosition')]],
    ['根据回报决定下一步', '用「坦克已到出口」判断还要不要再叫坦克向前。', [step('tank_at_exit')]],
  ],
  questions: ['两次口令可以挨着发吗？', '第一次听到「已到位」，坦克还在哪里？'],
  hints: ['让坦克每听一次相同口令，就向前两格并回报。两格也可以拆开走。',
    '士兵收到回报后先判断。已经出谷，就清除红方守卫去夺旗；否则再发同一条口令。'],
  scripts: [
    { id: 'pass-start', actor: 'foot', y: 20, body: () => chain(start(), broadcast('advance')) },
    { id: 'pass-answer', actor: 'foot', y: 130, body: () => chain(receive('atPosition'),
      branch(true, step('tank_at_exit'), chain(go('north', 1), go('east', 6), target('strike', 'south'),
        go('south', 1), go('east', 1), step('flag')), broadcast('advance'))) },
    { id: 'pass-tank', actor: 'tank', y: 62, body: () =>
      chain(receive('advance'), go('east', 2), broadcast('atPosition')) },
  ],
};

export const switchedTargets = {
  id: 'switched-targets', starterActor: 'foot', roles: ['foot', 'tank', 'launcher'], stars: 3,
  signals: ['northTank', 'southTank', 'supportNorth', 'supportSouth', 'clear'],
  board: { ...area, ammo: 1, hides: ['B5', 'C6'], starts: { foot: ['D1'], tank: ['B1'], launcher: ['A1'] } },
  scenarios: [
    { id: 'A', enemies: { B5: 'tank', C6: 'plane' } },
    { id: 'B', enemies: { B5: 'plane', C6: 'tank' } },
  ],
  blocks: ['radar', 'radar_result', 'if_else', 'broadcast', 'shell', 'missile', 'flag'],
  goal: '探明两处敌情，让坦克负责地面目标，导弹车负责飞机，再通知士兵夺旗。',
  teaching: [['同一方案应对不同布置', '先分别探明两张卡，再依敌情决定坦克往哪一路走。', [result('B5', 'tank')]],
    ['支援要说清是哪一路', '坦克清除自己的目标后，喊导弹车去另一条路。', [broadcast('supportNorth'), broadcast('supportSouth')]]],
  questions: ['两个目标交换位置后，哪条广播会改变？', '唯一的一枚导弹留给谁？'],
  hints: ['先探明两个未知敌人，再用条件选择让坦克去北路还是南路。',
    '让坦克走到红坦旁边，清除后发出另一条路的支援消息。', '导弹车按收到的支援消息选坐标，成功后通知士兵。'],
  scripts: [
    { id: 'switch-start', actor: 'foot', y: 20, body: () => chain(start(), target('radar', 'B5'), target('radar', 'C6'),
      branch(true, result('B5', 'tank'), broadcast('northTank'), broadcast('southTank'))) },
    { id: 'switch-flag', actor: 'foot', y: 284, body: flagRun },
    { id: 'switch-north-tank', actor: 'tank', y: 53, body: () =>
      chain(receive('northTank'), go('east', 3), target('shell', 'east'), broadcast('supportSouth')) },
    { id: 'switch-south-tank', actor: 'tank', y: 256, body: () =>
      chain(receive('southTank'), go('south', 1), go('east', 4), target('shell', 'east'), broadcast('supportNorth')) },
    { id: 'switch-north-support', actor: 'launcher', y: 62, body: () =>
      chain(receive('supportNorth'), target('missile', 'B5'), broadcast('clear')) },
    { id: 'switch-south-support', actor: 'launcher', y: 238, body: () =>
      chain(receive('supportSouth'), target('missile', 'C6'), broadcast('clear')) },
  ],
};

const finalDispatch = (signal, y) => ({
  id: 'final-' + signal, actor: 'launcher', y, body: () => chain(receive(signal),
    branch(false, target('last_report', signal), broadcast('clear'))),
});

const finalSupport = (signal, cell, y) => ({
  id: 'final-' + signal, actor: 'launcher', y,
  body: () => chain(receive(signal), target('missile', cell), broadcast('southClear')),
});

export const finalFlag = {
  id: 'final-flag', draftVersion: 1, starterActor: 'foot', roles: ['foot', 'tank', 'tank2', 'launcher'], ...twoTanks, stars: 3,
  signals: ['bridge', 'northReady', 'southReady', 'supportMystery1', 'supportMystery2', 'southClear', 'clear'],
  board: {
    rows: 6, columns: 9, flag: 'F9', river: 3, build: 'C3', bridgeCell: 'C4',
    ammo: 1, hides: ['D9', 'E8'], actorTypes: twoTankTypes,
    hills: ['A5', 'A6', 'B5', 'B9', 'C8', 'C9', 'D6', 'E6', 'E9'],
    stations: { B6: '北1', A7: '北2' },
    checkpoints: {
      northReady: { owner: 'tank', cells: ['A8', 'B8'], requireRouteLoop: true },
      southReady: { owner: 'tank2', cells: ['D9', 'E8'], requireRadarDecision: true },
    },
    tactics: { loopActor: 'tank', loopCells: ['B6', 'A7'] },
    flagNeedsReports: true,
    starts: { foot: ['C1'], tank: ['B3'], tank2: ['C2'], launcher: ['A1'] },
  },
  scenarios: [
    { id: 'A', enemies: { A8: 'tank', B8: 'tank', D9: 'plane', E8: 'tank', F8: 'foot' } },
    { id: 'B', enemies: { A8: 'tank', B8: 'tank', D9: 'tank', E8: 'plane', F8: 'foot' } },
  ],
  blocks: ['build', 'repeat', 'radar', 'radar_result', 'shell', 'missile', 'strike', 'flag', 'broadcast', 'if', 'if_else', 'last_report'],
  goal: '架桥派出两路，用循环爬北坡，用雷达条件决定南路分工。两路回报后，士兵清掉最后一名守卫，夺下总旗。',
  taskRules: ['士兵到架桥区才能架桥。地面角色只从桥面过河，可以经过友军，停下的格子要空着。',
    '坦克1要在「重复」里用同一条移动指令走过北1、北2两个台阶，再清除北坡两辆红坦并回报。',
    '南路有一辆红坦和一架飞机，位置会互换。先探明，再用雷达条件作分工判断。坦克打红坦，唯一的一枚导弹留给飞机。',
    '两辆坦克分别回报，各路守卫清除后才算有效。导弹车可以先支援，等两路都回报再通知士兵夺旗。',
    '旗台旁的红方士兵可由绿方士兵在相邻格处理。'],
  teaching: [
    ['同一段台阶走两次', '找出从一个台阶到下一个台阶重复的那段路径，把它接到「重复」里。', [step('repeat', { N: 2 })]],
    ['南路依敌情换分工', '判断问号里是谁，再选择由坦克或导弹车处理。南路收到支援回执后才报畅通。', [result('E8', 'tank'), receive('southClear')]],
    ['两路回齐才夺旗', '每一路都可能最后到。第二份有效回报到达后，再通知士兵。', [target('last_report', 'southReady')]],
  ],
  questions: ['第一条消息什么时候能发？北坡哪段移动需要重复？', '两张问号卡交换后，导弹的落点要怎样变？', '哪些回报应该先于「可以夺旗」？'],
  hints: ['士兵先架桥，再走到东岸让出桥面。广播后，两辆坦克依各自路线过河，记得不要停在同一个格子。',
    '从 C5 看向北1，再从北1看向北2。两段都向右一格、向上一格，可以用同一个「重复」走完。',
    '探明南路两张卡。坦克2判断哪边是红坦，自己处理它，并用飞机所在的问号编号呼叫支援。收到回执后再报南路畅通。',
    '导弹车收到第二路有效回报再放行。士兵沿河的东岸走到旗台附近，清除最后一名守卫再夺旗。'],
  scripts: [
    { id: 'final-start', actor: 'foot', y: 20, body: () =>
      chain(start(), go('east', 2), step('build'), go('east', 2), go('south', 1), broadcast('bridge')) },
    { id: 'final-flag', actor: 'foot', y: 310, body: () => chain(receive('clear'), go('south', 2),
      go('east', 2), target('strike', 'east'), go('east', 2), step('flag')) },
    { id: 'final-north', actor: 'tank', y: 55, body: () =>
      chain(receive('bridge'), go('south', 1), go('east', 2), repeat(2, chain(go('east', 1), go('north', 1))),
        target('shell', 'east'), go('east', 1), target('shell', 'south'), broadcast('northReady')) },
    { id: 'final-south', actor: 'tank2', y: 58, body: () => chain(receive('bridge'), go('east', 5),
      target('radar', 'D9'), target('radar', 'E8'), branch(true, result('E8', 'tank'),
        chain(go('south', 2), target('shell', 'east'), broadcast('supportMystery1')),
        chain(go('south', 1), go('east', 1), target('shell', 'east'), broadcast('supportMystery2')))) },
    { id: 'final-south-report', actor: 'tank2', y: 660, body: () => chain(receive('southClear'), broadcast('southReady')) },
    finalSupport('supportMystery1', 'D9', 32),
    finalSupport('supportMystery2', 'E8', 202),
    finalDispatch('northReady', 378),
    finalDispatch('southReady', 556),
  ],
};
