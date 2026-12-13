import { broadcast, chain, go, receive, repeat, start, step, target } from './scripts.js';

export const stairHill = {
  id: 'stair-hill',
  draftVersion: 1,
  starterActor: 'tank',
  title: '丘陵会合',
  roles: ['tank', 'foot'],
  stars: 2,
  signals: ['clear'],
  messageLabels: { clear: '任务1完成' },
  routeBlockLimit: 3,
  requiredBlocks: '重复',
  board: {
    rows: 6, columns: 8, flag: 'A8', hills: ['B4', 'C3', 'C6', 'D2', 'D5', 'E1', 'E4', 'F3'],
    starts: { tank: ['F1'], foot: ['A1'] },
    stations: { E2: '1', D3: '2', C4: '3', B5: '4' },
    checkpoints: { clear: { owner: 'tank', cell: 'B6', anyClearedByOwner: true, requireRouteLoop: true } },
    tactics: { loopActor: 'tank', loopCells: ['E2', 'D3', 'C4', 'B5'],
      loopHint: '让坦克用同一个「重复」走完四级台阶，再回报。' },
    flagNeedsReports: true,
    flagReportHint: '请等坦克用循环走完四级台阶、清除红坦并回报「任务1完成」，再夺旗。',
  },
  scenarios: [{ id: 'A', enemies: { B6: 'tank' } }],
  blocks: ['repeat', 'shell', 'broadcast', 'flag'],
  goal: '坦克用同一个循环走完四级台阶，向右清除红坦，再广播「任务1完成」。士兵收到后去 A8 夺旗。',
  questions: ['走完第一级用了哪两个方向？', '同一段动作要做几次才能走到坡顶？'],
  teaching: [
    ['把一级台阶放进循环', '先找出一级台阶需要的两步，再数棋盘上一共有几级。', [step('repeat', { N: 4 })]],
    ['清除红坦再回报', '走到第 4 级后，从相邻格向右开炮，再通知士兵。', [target('shell', 'east'), broadcast('clear')]],
  ],
  hints: [
    '从 F1 到第一级 E2，要先向右 1 格，再向上 1 格。',
    '把这两步放进「重复 4 次」里，最后停在第 4 级 B5。',
    '向右开炮后广播「任务1完成」，士兵收到后沿 A 行去旗台。',
  ],
  scripts: [
    { id: 'tank', actor: 'tank', y: 20, body: () => chain(start(), repeat(4, chain(go('east', 1), go('north', 1))),
      target('shell', 'east'), broadcast('clear')) },
    { id: 'foot-flag', actor: 'foot', y: 100, body: () => chain(receive('clear'), go('east', 7), step('flag')) },
  ],
};
