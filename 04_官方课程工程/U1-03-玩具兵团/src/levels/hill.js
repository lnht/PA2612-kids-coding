import { branch, broadcast, chain, go, receive, receiveAll, result, start, step, target } from './scripts.js';

export const hill = {
  id: 'hill',
  requiredBlocks: '雷达条件分支',
  draftVersion: 2,
  title: '唯一一枚导弹',
  roles: ['foot', 'tank', 'launcher'],
  stars: 2,
  signals: ['engage', 'supportMystery1', 'supportMystery2', 'target1Clear', 'target2Clear'],
  messageLabels: { supportMystery1: '请攻击?-1', supportMystery2: '请攻击?-2', target1Clear: '任务1完成', target2Clear: '任务2完成' },
  board: {
    rows: 4, columns: 8, flag: 'D8', ammo: 1, hides: ['D5', 'B7'], hills: ['A7', 'B6', 'B8'],
    starts: { foot: ['D1'], tank: ['D2'], launcher: ['A1'] },
    airSupport: { supportMystery1: 'D5', supportMystery2: 'B7' },
    checkpoints: { target1Clear: { cell: 'D5', reportByAttacker: true }, target2Clear: { cell: 'B7', reportByAttacker: true } },
    flagNeedsReports: true,
    flagReportHint: '等两个未知目标都清除，并收到「任务1完成」和「任务2完成」，再夺旗。',
  },
  scenarios: [
    { id: 'A', enemies: { D5: 'plane', B7: 'tank' } },
    { id: 'B', enemies: { D5: 'tank', B7: 'plane' } },
    { id: 'C', enemies: { D5: 'tank', B7: 'tank' } },
  ],
  blocks: ['radar', 'radar_result', 'if_else', 'shell', 'missile', 'flag', 'broadcast', 'receive_all'],
  goal: '两张问号卡可能是一架飞机和一辆坦克，也可能是两辆坦克。坦克按雷达结果决定自己开炮还是请导弹车支援。士兵等两个目标都回报后夺旗。',
  questions: ['探明一处目标后，哪种情况要广播请导弹车支援？', '如果两张卡都是坦克，谁会发两条完成回报？'],
  teaching: [
    ['逐个探测', '每张卡探测一次。坦克读取雷达结果来决定分工，导弹车按收到的编号行动。', [target('radar', 'D5'), target('radar', 'B7')]],
    ['判断后再行动', '如果是敌坦，就由坦克从相邻格开炮；否则那是飞机，广播对应的「请攻击」口令。唯一的导弹留给飞机。',
      [branch(true, result('D5', 'tank'), target('shell', 'south'), broadcast('supportMystery1'))]],
    ['按目标编号回报', '清掉未知敌人1的角色发「任务1完成」，清掉未知敌人2的角色发「任务2完成」。士兵等齐再夺旗。',
      [receiveAll('target1Clear', 'target2Clear')]],
  ],
  taskRules: [
    '未知敌人先探测，再打击。每一处用对应的雷达条件决定开炮或请求支援。',
    '唯一的导弹留给飞机。导弹车收到「请攻击?-1」就瞄准 D5，收到「请攻击?-2」就瞄准 B7。',
    '每处目标清除后，由实际打击的角色广播对应的完成消息。',
    '可以经过友军所在的格子，停下的格子要空着。',
  ],
  hints: [
    '让坦克先探明两个目标，从 D2 向上，再沿 C 行依次到 C5 和 C7。',
    '到 C5 判断 1 号，敌坦就向下开炮，否则请求导弹。到 C7 判断 2 号，敌坦就向上开炮，否则请求导弹。',
    '两辆都是坦克时，两条回报都由坦克发出。导弹车留在原地，士兵照样可以等齐消息。',
  ],
  scripts: [
    { id: 'tank', actor: 'tank', y: 20, body: () => chain(start(), target('radar', 'D5'), target('radar', 'B7'),
      go('north', 1), go('east', 3), branch(true, result('D5', 'tank'),
        chain(target('shell', 'south'), broadcast('target1Clear')), broadcast('supportMystery1')),
      go('east', 2), branch(true, result('B7', 'tank'),
        chain(target('shell', 'north'), broadcast('target2Clear')), broadcast('supportMystery2'))) },
    { id: 'launcher-1', actor: 'launcher', y: 25, body: () =>
      chain(receive('supportMystery1'), target('missile', 'D5'), broadcast('target1Clear')) },
    { id: 'launcher-2', actor: 'launcher', y: 165, body: () =>
      chain(receive('supportMystery2'), target('missile', 'B7'), broadcast('target2Clear')) },
    { id: 'foot-flag', actor: 'foot', y: 145, body: () =>
      chain(receiveAll('target1Clear', 'target2Clear'), go('east', 7), step('flag')) },
  ],
};
