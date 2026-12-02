export function createWorld(board) {
  return {
    board,
    actors: Object.fromEntries(Object.entries(board.starts).map(([id, start]) => [id, { ...start }])),
    bridge: false,
    error: '',
  };
}

const headings = {
  north: { dr: -1, dc: 0, left: 'west' },
  east: { dr: 0, dc: 1, left: 'north' },
  south: { dr: 1, dc: 0, left: 'east' },
  west: { dr: 0, dc: -1, left: 'south' },
};
const at = (a, b) => a.row === b.row && a.col === b.col;
const fail = (message) => ({ ok: false, message });

function travel(world, actor, route) {
  const { board } = world;
  const origin = world.actors[actor];
  const end = route[route.length - 1];
  if (route.some(({ row, col }) => row < 0 || row >= board.rows || col < 0 || col >= board.columns)) {
    return fail('这次前进会走出棋盘。试试把格数改小。');
  }
  if (actor !== 'heli' && route.some((cell) => cell.col === board.river && !(world.bridge && at(cell, board.bridge)))) {
    return fail('这条路会走进河里。先架桥，再从桥头过河。');
  }
  if (Object.entries(world.actors).some(([id, cell]) => id !== actor && at(cell, end))) {
    return fail('落点已经有角色了。这一步先留在原格。');
  }
  world.actors[actor] = { ...end, heading: origin.heading };
  return { ok: true, path: [origin, ...route] };
}

export function applyAction(world, actor, action, amount) {
  const { board } = world;
  const position = world.actors[actor];
  if (action === 'move') {
    const max = Math.max(board.columns, board.rows) - 1;
    if (!Number.isInteger(amount) || amount < 1 || amount > max) {
      return fail('前进格数请填 1 到 ' + max + ' 之间的整数。');
    }
    const { dr, dc } = headings[position.heading];
    const route = Array.from({ length: amount }, (_, index) => ({
      row: position.row + dr * (index + 1),
      col: position.col + dc * (index + 1),
    }));
    return travel(world, actor, route);
  }
  if (action === 'left') {
    world.actors[actor] = { ...position, heading: headings[position.heading].left };
    return { ok: true };
  }
  if (action === 'build') {
    if (actor !== 'foot') return fail('架桥是士兵的任务。');
    if (!at(position, board.build)) return fail('士兵要先走到架桥区，才能架桥。');
    world.bridge = true;
    return { ok: true };
  }
  if (action === 'cross') {
    if (actor !== 'tank') return fail('过桥模块是坦克的任务。');
    if (!world.bridge) return fail('桥还没架好。');
    if (!at(position, board.build)) return fail('坦克要先到桥头，才能过桥。');
    if (position.heading !== 'east') return fail('坦克要先转向对岸，才能过桥。');
    return travel(world, actor, board.tankCrossing);
  }
  return fail('这一关用不了这个程序模块。');
}
