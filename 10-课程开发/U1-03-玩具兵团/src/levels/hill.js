import { branch, broadcast, chain, go, receive, start, step, target } from './scripts.js';

export const hill = {
  id: 'hill',
  starterActor: 'tank',
  index: 2,
  title: '唯一一枚导弹',
  stars: 2,
  roles: ['tank', 'launcher', 'foot'],
  signals: ['support', 'clear'],
  story: '两个问号格里可能藏着红队玩具。坦克靠近后才能查明。旗台旁的丘脊挡住坦克，导弹车能越过丘脊，但全队只有一枚导弹。',
  goal: '用同一份程序试过两种布置。清除每张棋盘上的全部红队玩具，再让士兵夺旗。',
  questions: ['发现问号后，坦克怎样看清里面有什么？', '哪一个目标一定要把导弹留下来？'],
  teaching: [
    ['靠近再判断', '坦克到 C3 后，程序才能查看 C4。前方有敌坦时才发射炮弹。',
      [branch(false, target('is_tank', 'C4'), step('shell'))]],
    ['把导弹留给哪一格', '炮弹只打正前方相邻一格的敌坦，丘脊会挡住炮弹。两种布置的 C8 都有敌人。若遇到空地，「否则」会直接通知士兵。',
      [branch(true, target('has_enemy', 'C8'), broadcast('support'), broadcast('clear'))]],
  ],
  hints: [
    '从坦克起点出发，找到一个能查看 C4 的相邻格。试跑两种布置，比较 C4 的检查记录。',
    '还没看清问号时先别开炮。想想哪些情况能交给坦克，哪些情况要留给导弹车。',
    '假如旗台旁没有敌人，谁可以直接通知士兵？如果需要导弹支援，谁来发这条通知？',
  ],
  board: {
    rows: 4, columns: 8, hides: ['C4', 'C8'], hills: ['B8', 'D8'], ridges: [['C7', 'C8']], flag: 'D7', ammo: 1,
    starts: { tank: ['C2'], foot: ['D2'], launcher: ['A1'] },
  },
  scenarios: [
    { id: 'A', enemies: { C4: 'tank', C8: 'tank' } },
    { id: 'B', enemies: { C8: 'plane' } },
  ],
  blocks: ['go_north', 'go_south', 'go_west', 'go_east', 'shell', 'missile', 'flag', 'broadcast', 'if', 'if_else', 'is_tank', 'has_enemy'],
  scripts: [
    { id: 'tank', actor: 'tank', y: 20, body: (ref) => chain(
      start(), go('east', 1),
      branch(false, target('is_tank', 'C4'), ref && step('shell')),
      go('east', 4),
      branch(true, target('has_enemy', 'C8'), ref && broadcast('support'), broadcast('clear')),
    ) },
    { id: 'launcher', actor: 'launcher', y: 76, body: (ref) =>
      chain(receive('support'), ref && target('missile', 'C8'), ref && broadcast('clear')) },
    { id: 'foot-flag', actor: 'foot', y: 142, body: () =>
      chain(receive('clear'), go('east', 5), step('flag')) },
  ],
};
