import { branch, broadcast, chain, go, receive, receiveAll, repeat, repeatUntil, result, start, step, target } from './scripts.js';

const area = { rows: 4, columns: 8, flag: 'D8' };
const twoTanks = { roleNames: { tank: '坦克1', tank2: '坦克2' } };
const twoTankTypes = { tank2: 'tank' };
const flagRun = () => chain(receive('clear'), go('east', 7), step('flag'));

export const twoOrders = {
  id: 'two-orders', starterActor: 'foot', roles: ['foot', 'tank', 'tank2'], ...twoTanks, stars: 2,
  signals: ['northGo', 'southGo', 'northReady', 'clear'],
  messageLabels: { northGo: '执行任务1', southGo: '执行任务2', northReady: '任务1完成', clear: '任务2完成' },
  board: {
    ...area, actorTypes: twoTankTypes, starts: { foot: ['D1'], tank: ['A2'], tank2: ['C2'] },
    orders: {
      northGo: { owner: 'tank', label: '坦克1' },
      southGo: { owner: 'tank2', label: '坦克2', after: 'northReady' },
    },
    checkpoints: {
      northReady: { owner: 'tank', cell: 'A5', order: 'northGo', receiver: 'foot' },
      clear: { owner: 'tank2', cell: 'C5', order: 'southGo', receiver: 'foot' },
    },
    flagNeedsReports: true,
  },
  scenarios: [{ id: 'A', enemies: { A5: 'tank', C5: 'tank' } }],
  blocks: ['broadcast', 'shell', 'flag'],
  goal: '本关由士兵中转消息。士兵先发「执行任务1」，收到「任务1完成」后才发「执行任务2」。士兵收到「任务2完成」后去夺旗。',
  taskRules: ['可以经过友军所在的格子，停下的格子要空着。',
    '坦克之间的直通电台坏了。两条执行口令都由士兵发出，两条完成回报都由士兵接收。',
    '坦克1接「执行任务1」，坦克2接「执行任务2」。士兵收到「任务1完成」前，发出的「执行任务2」不会送达。',
    '每辆坦克清除自己负责的守卫后，再发任务完成回报。'],
  teaching: [['让指挥官中转', '坦克1把「任务1完成」发给士兵。士兵收到后，再给坦克2发「执行任务2」。',
    [receive('northReady'), broadcast('southGo')]]],
  questions: ['坦克1完成后，谁应该接收消息？', '哪条回报到了，士兵才能发「执行任务2」？'],
  hints: ['从士兵的「开始」广播「执行任务1」。', '坦克1回报「任务1完成」，士兵另外接一段「当收到」，再广播「执行任务2」。',
    '让士兵接收「任务2完成」，然后去旗台夺旗。'],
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

const canyonPath = ['E1', 'E2', 'D2', 'D3', 'C3', 'C4', 'B4', 'B5', 'A5'];
const canyonFlag = 'A6';
const canyonOpenCells = new Set([...canyonPath, 'B6', canyonFlag]);
const followStep = () => [go('east', 1), go('north', 1)];

export const ridgePass = {
  id: 'ridge-pass', draftVersion: 2, starterActor: 'foot', roles: ['foot', 'tank'], stars: 2,
  signals: ['advance', 'atPosition'],
  messageLabels: { advance: '前进两格', atPosition: '安全' },
  board: {
    rows: 5, columns: 6, flag: canyonFlag, starts: { foot: ['E1'], tank: ['D2'] },
    hills: [...'ABCDE'].flatMap((row) => [1, 2, 3, 4, 5, 6].map((column) => row + column))
      .filter((cell) => !canyonOpenCells.has(cell)),
    stations: { B4: '出口', A5: '停车' }, canyon: { path: canyonPath, exit: 'B4' },
  },
  scenarios: [{ id: 'A', enemies: {} }],
  blocks: ['broadcast', 'repeat_until', 'foot_at_exit', 'report_received', 'no_action', 'flag'],
  goal: '让坦克先探路，士兵听到「安全」才跟上。士兵到达 B4 出口后，去 A6 夺旗。',
  taskRules: ['每轮坦克只能走两格：先向右 1 格，再向上 1 格，走完才回报「安全」。',
    '士兵收到「安全」才走同样的两格，走完再发下一轮口令。'],
  teaching: [
    ['一轮没收到「安全」，就继续检查', '广播后，用「重复到」检查本轮回报。回报到达前，循环里放「什么也不做」，士兵留在原地。',
      [repeatUntil(step('report_received'), step('no_action'))]],
    ['出峡谷就结束接力', '用另一个「重复到」重复发令、等回报和跟上。士兵到出口才离开这个循环。',
      [repeatUntil(step('foot_at_exit'))]],
  ],
  questions: ['谁说了「安全」，士兵才能跟上？'],
  hints: ['坦克只写一段「当收到 前进两格」的程序。走完一级台阶，广播「安全」。',
    '士兵用「重复到 士兵已出峡谷」。每轮先广播「前进两格」，然后反复检查本轮是否收到了「安全」，收到才走两步。',
    '士兵走出峡谷后向右两格、向上一格，到旗台夺旗。'],
  scripts: [
    { id: 'pass-start', actor: 'foot', y: 20, body: () => chain(start(),
      repeatUntil(step('foot_at_exit'), chain(broadcast('advance'),
        repeatUntil(step('report_received'), step('no_action')), ...followStep())),
      go('east', 2), go('north', 1), step('flag')) },
    { id: 'pass-tank', actor: 'tank', y: 62, body: () =>
      chain(receive('advance'), ...followStep(), broadcast('atPosition')) },
  ],
};

export const switchedTargets = {
  id: 'switched-targets', starterActor: 'foot', roles: ['foot', 'tank', 'launcher'], stars: 3,
  signals: ['northTank', 'southTank', 'supportNorth', 'supportSouth', 'clear', 'tankReady', 'launcherReady'],
  messageLabels: {
    northTank: '执行任务1-1', southTank: '执行任务1-2',
    supportNorth: '执行任务2-1', supportSouth: '执行任务2-2',
    tankReady: '任务1完成', launcherReady: '任务2完成', clear: '执行任务3',
  },
  board: {
    ...area, ammo: 1, hides: ['B5', 'C6'], starts: { foot: ['D1'], tank: ['B1'], launcher: ['A1'] },
    checkpoints: {
      tankReady: { owner: 'tank', cells: ['B5', 'C6'], anyClearedByOwner: true },
      launcherReady: { owner: 'launcher', cells: ['B5', 'C6'], anyClearedByOwner: true },
    },
  },
  scenarios: [
    { id: 'A', enemies: { B5: 'tank', C6: 'plane' } },
    { id: 'B', enemies: { B5: 'plane', C6: 'tank' } },
  ],
  blocks: ['radar', 'radar_result', 'if_else', 'broadcast', 'shell', 'missile', 'flag', 'receive_all'],
  goal: '探明两处敌情，再分别派坦克处理地面目标、导弹车处理飞机。两边各自回报，士兵等齐再夺旗。',
  teaching: [['同一方案应对不同布置', '先分别探明两张卡，再依敌情决定坦克往哪一路走。', [result('B5', 'tank')]],
    ['按目标编号选口令', '任务1交给坦克，任务2交给导弹车。口令末尾的 1 对应 B5，2 对应 C6。', [broadcast('supportNorth'), broadcast('supportSouth')]],
    ['两边完成再夺旗', '无论两张卡怎样交换，两边的任务完成消息都一样。', [receiveAll('tankReady', 'launcherReady')]]],
  questions: ['两个目标交换位置后，哪条广播会改变？', '唯一的一枚导弹留给谁？'],
  hints: ['先探明两个未知敌人，再用条件选择让坦克去北路还是南路。',
    '在条件分支里同时分派：一路叫坦克出发，一路请求导弹支援。',
    '两个角色各发一条完成消息。士兵等两条都收到再行动。'],
  scripts: [
    { id: 'switch-start', actor: 'foot', y: 20, body: () => chain(start(), target('radar', 'B5'), target('radar', 'C6'),
      branch(true, result('B5', 'tank'),
        chain(broadcast('northTank'), broadcast('supportSouth')), chain(broadcast('southTank'), broadcast('supportNorth')))) },
    { id: 'switch-flag', actor: 'foot', y: 284, body: () =>
      chain(receiveAll('tankReady', 'launcherReady'), go('east', 7), step('flag')) },
    { id: 'switch-north-tank', actor: 'tank', y: 53, body: () =>
      chain(receive('northTank'), go('east', 3), target('shell', 'east'), broadcast('tankReady')) },
    { id: 'switch-south-tank', actor: 'tank', y: 256, body: () =>
      chain(receive('southTank'), go('south', 1), go('east', 4), target('shell', 'east'), broadcast('tankReady')) },
    { id: 'switch-north-support', actor: 'launcher', y: 62, body: () =>
      chain(receive('supportNorth'), target('missile', 'B5'), broadcast('launcherReady')) },
    { id: 'switch-south-support', actor: 'launcher', y: 238, body: () =>
      chain(receive('supportSouth'), target('missile', 'C6'), broadcast('launcherReady')) },
  ],
};

const finalSupport = (signal, cell, y) => ({
  id: 'final-' + signal, actor: 'launcher', y,
  body: () => chain(receive(signal), target('missile', cell), broadcast('southClear')),
});

export const finalFlag = {
  id: 'final-flag', draftVersion: 1, starterActor: 'foot', roles: ['foot', 'tank', 'tank2', 'launcher'], ...twoTanks, stars: 3,
  legacyOwners: { 'final-northReady': 'launcher', 'final-southReady': 'launcher' },
  signals: ['bridge', 'northReady', 'southReady', 'supportMystery1', 'supportMystery2', 'southClear', 'clear'],
  messageLabels: {
    bridge: '执行任务1和2', northReady: '任务1完成', southReady: '任务2完成',
    supportMystery1: '执行任务3-1', supportMystery2: '执行任务3-2', southClear: '任务3完成', clear: '执行任务4',
  },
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
  blocks: ['build', 'repeat', 'radar', 'radar_result', 'shell', 'missile', 'strike', 'flag', 'broadcast', 'if', 'if_else', 'last_report', 'receive_all'],
  goal: '架桥派出两路，用循环爬北坡，用雷达条件决定南路分工。两路回报后，士兵清掉最后一名守卫，夺下总旗。',
  taskRules: ['士兵到架桥区才能架桥。地面角色只从桥面过河，可以经过友军，停下的格子要空着。',
    '坦克1要在「重复」里用同一条移动指令走过北1、北2两个台阶，再清除北坡两辆红坦并回报。',
    '南路有一辆红坦和一架飞机，位置会互换。先探明，再用雷达条件作分工判断。坦克打红坦，唯一的一枚导弹留给飞机。',
    '任务1和2分别是北坡和南坡。任务3由导弹车处理，口令末尾的 1 对应 D9，2 对应 E8。导弹车收齐任务1、2的回报，再派士兵执行任务4。',
    '旗台旁的红方士兵可由绿方士兵在相邻格处理。'],
  teaching: [
    ['同一段台阶走两次', '找出从一个台阶到下一个台阶重复的那段路径，把它接到「重复」里。', [step('repeat', { N: 2 })]],
    ['南路依敌情换分工', '判断问号里是谁，再选择由坦克或导弹车处理。南路收到支援回执后才报畅通。', [result('E8', 'tank'), receive('southClear')]],
    ['两路回齐才夺旗', '导弹车可以先支援。分别收到「任务1完成」「任务2完成」后，再广播「执行任务4」。', [receiveAll('northReady', 'southReady')]],
  ],
  questions: ['第一条消息什么时候能发？北坡哪段移动需要重复？', '两张问号卡交换后，导弹的落点要怎样变？', '哪些回报应该先于「执行任务4」？'],
  hints: ['士兵先架桥，再走到东岸让出桥面。广播后，两辆坦克依各自路线过河，记得不要停在同一个格子。',
    '从 C5 看向北1，再从北1看向北2。两段都向右一格、向上一格，可以用同一个「重复」走完。',
    '探明南路两张卡。坦克2处理红坦，再根据飞机的问号编号发出任务3的口令。收到「任务3完成」后再发「任务2完成」。',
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
    { id: 'final-dispatch-all', actor: 'launcher', y: 378,
      body: () => chain(receiveAll('northReady', 'southReady'), broadcast('clear')) },
  ],
};
