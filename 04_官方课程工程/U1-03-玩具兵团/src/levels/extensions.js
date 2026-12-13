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

const canyonCells = ['E1', 'E2', 'D2', 'D3', 'C3', 'C4', 'B4', 'B5'];
const canyonPath = [...canyonCells, 'A5', 'A6'];
const canyonOpenCells = new Set([...canyonPath, 'B6']);
const canyonBoard = {
  rows: 5, columns: 6, flag: 'B6', starts: { foot: ['E1'], tank: ['E2'] },
  hills: [...'ABCDE'].flatMap((row) => [1, 2, 3, 4, 5, 6].map((column) => row + column))
    .filter((cell) => !canyonOpenCells.has(cell)),
};
const canyonMission = {
  roles: ['foot', 'tank'], scenarios: [{ id: 'A', enemies: {} }],
  taskRules: [
    '青绿色格是峡谷。角色走出这片范围，「已出峡谷」就成立。',
    '每段坦克走两格，先上后右，走完再回报。士兵接到这次回报才跟上，先右后上。',
  ],
};
const canyonBoardFor = (commander) => ({ ...canyonBoard, canyon: { path: canyonPath, cells: canyonCells, commander } });
const footSteps = () => [go('east', 1), go('north', 1)];
const tankSteps = () => [go('north', 1), go('east', 1)];
const canyonFlag = () => chain(go('south', 1), go('east', 1), step('flag'));
const outside = () => step('foot_at_exit');

export const ridgePass = {
  ...canyonMission, id: 'ridge-pass', draftVersion: 3, starterActor: 'tank', stars: 2,
  board: canyonBoardFor('tank'),
  requiredBlocks: '重复到（已出峡谷）',
  signals: ['atPosition'],
  messageLabels: { atPosition: '跟上' },
  blocks: ['broadcast', 'repeat_until', 'foot_at_exit', 'if', 'flag'],
  goal: '坦克走完一段就广播「跟上」。士兵每次收到通知才走，出峡谷后去 B6 夺旗。',
  teaching: [
    ['坦克用条件决定何时停', '用「重复到 已出峡谷」把探路和通知放在同一轮。', [repeatUntil(outside())]],
    ['士兵听到通知就出发', '每次听到「跟上」，士兵先跟两步，再看看自己是不是已经出谷。', [receive('atPosition'), outside()]],
  ],
  questions: ['坦克在哪一步发通知？', '谁要用循环，谁听到消息就行动？'],
  hints: ['坦克在「重复到 已出峡谷」里向上、向右各一格，再广播「跟上」。',
    '士兵在「当收到 跟上」后向右、向上各一格。用「如果 已出峡谷」判断能否去夺旗。',
    '士兵到 A5 后先向下，再向右，到 B6 夺旗。'],
  scripts: [
    { id: 'pass-tank-start', actor: 'tank', y: 12, body: () => chain(start(),
      repeatUntil(outside(), chain(...tankSteps(), broadcast('atPosition')))) },
    { id: 'pass-foot-follow', actor: 'foot', y: 62, body: () => chain(receive('atPosition'), ...footSteps(),
      branch(false, outside(), canyonFlag())) },
  ],
};

export const canyonRelay = {
  ...canyonMission, id: 'canyon-relay', starterActor: 'foot', stars: 3,
  board: canyonBoardFor('foot'),
  signals: ['advance', 'atPosition'],
  messageLabels: { advance: '前进两格', atPosition: '安全' },
  blocks: ['broadcast', 'if_else', 'foot_at_exit', 'flag'],
  goal: '士兵负责下令。每次收到坦克的「安全」回报才跟上，然后决定再发一道口令，还是去 B6 夺旗。',
  teaching: [
    ['用两条消息交接', '士兵先发令；坦克做完后回报。士兵的跟随程序从「当收到 安全」开始。',
      [broadcast('advance'), receive('atPosition')]],
    ['每段结束再作决定', '士兵走完两步再检查：出谷就去夺旗，还在峡谷里就发下一道口令。', [outside()]],
  ],
  questions: ['谁决定何时开始下一段？', '士兵在哪个时候检查自己是否出谷？'],
  hints: ['士兵从「开始」发出第一条「前进两格」。',
    '坦克收到口令就向上、向右各一格，走完广播「安全」。',
    '士兵收到「安全」后跟两步。用「如果／否则」决定去 B6 夺旗还是发下一轮口令。'],
  scripts: [
    { id: 'relay-start', actor: 'foot', y: 12, body: () => chain(start(), broadcast('advance')) },
    { id: 'relay-foot-follow', actor: 'foot', y: 135, body: () => chain(receive('atPosition'), ...footSteps(),
      branch(true, outside(), canyonFlag(), broadcast('advance'))) },
    { id: 'relay-tank-follow', actor: 'tank', y: 24, body: () => chain(receive('advance'), ...tankSteps(), broadcast('atPosition')) },
  ],
};

const finalSupport = (signal, cell, y) => ({
  id: 'final-' + signal, actor: 'launcher', y,
  body: () => chain(receive(signal), target('missile', cell), broadcast('southClear')),
});

export const finalFlag = {
  id: 'final-flag', draftVersion: 1, starterActor: 'foot', roles: ['foot', 'tank', 'tank2', 'launcher'], ...twoTanks, stars: 3,
  requiredBlocks: '重复、雷达条件分支',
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
