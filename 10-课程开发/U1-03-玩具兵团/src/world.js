export const directions = {
  north: { label: '上', arrow: '↑', dr: -1, dc: 0 },
  south: { label: '下', arrow: '↓', dr: 1, dc: 0 },
  west: { label: '左', arrow: '←', dr: 0, dc: -1 },
  east: { label: '右', arrow: '→', dr: 0, dc: 1 },
};
const fail = (message) => ({ ok: false, message });
const success = Object.freeze({ ok: true });

export const rowOf = (cell) => cell.charCodeAt(0) - 65;
export const colOf = (cell) => Number(cell.slice(1)) - 1;
export const cellAt = (row, col) => String.fromCharCode(65 + row) + (col + 1);
const within = (board, row, col) => row >= 0 && row < board.rows && col >= 0 && col < board.columns;
const adjacent = (a, b) => Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b)) === 1;
const ridgeBetween = (board, a, b) => board.ridges?.some((edge) => edge.includes(a) && edge.includes(b));
export const enemyNames = { tank: '敌方坦克', plane: '敌方飞机' };

export function createWorld(board, scenario) {
  return {
    board,
    actors: Object.fromEntries(Object.entries(board.starts).map(([id, [cell, heading]]) => [id, { cell, heading }])),
    enemies: { ...scenario.enemies },
    revealed: new Set(),
    cleared: new Set(),
    ammo: board.ammo ?? 0,
    bridge: false,
    flagTaken: false,
    error: '',
  };
}

export function inspect(world, actor, key, cell) {
  if (actor !== 'tank') return fail('这一关由坦克查看问号格。');
  if (!cell || !world.board.hides?.includes(cell)) return fail('请选择棋盘上的问号格。');
  if (!adjacent(world.actors[actor].cell, cell)) return fail('先把坦克开到 ' + cell + ' 旁边，再查看这一格。');
  if (key !== 'isTank' && key !== 'hasEnemy') return fail('这里还没有可用的条件。');
  world.revealed.add(cell);
  const enemy = world.enemies[cell];
  return { ok: true, pass: key === 'isTank' ? enemy === 'tank' : Boolean(enemy), enemy };
}

function travel(world, actor, route) {
  const { board } = world;
  const origin = world.actors[actor];
  let from = origin.cell;
  for (const cell of route) {
    if (colOf(cell) === board.river && !(world.bridge && cell === board.bridgeCell)) {
      return fail('这条路会走进河里。先架桥，再从桥头过河。');
    }
    if (board.hills?.includes(cell) || ridgeBetween(board, from, cell)) return fail('这条路被丘脊或山丘挡住了。');
    if (board.hides?.includes(cell) && !world.revealed.has(cell)) return fail(cell + ' 还是问号，先靠近判断。');
    if (world.enemies[cell]) return fail(cell + ' 有敌人，先清除这一格。');
    from = cell;
  }
  if (Object.entries(world.actors).some(([id, position]) => id !== actor && position.cell === from)) {
    return fail('落点已经有友军。这一步先留在原格。');
  }
  origin.cell = from;
  return { ok: true, path: route };
}

function move(world, actor, heading, amount) {
  const { board } = world;
  const { cell } = world.actors[actor];
  const max = Math.max(board.columns, board.rows) - 1;
  if (!Number.isInteger(amount) || amount < 1 || amount > max) return fail('移动格数请填 1 到 ' + max + ' 之间的整数。');
  const { dr, dc } = directions[heading];
  const row = rowOf(cell);
  const col = colOf(cell);
  const endRow = row + dr * amount;
  const endCol = col + dc * amount;
  if (!within(board, endRow, endCol)) {
    return fail('这次移动会走出棋盘。检查方向和格数。');
  }
  return travel(world, actor, Array.from({ length: amount }, (_, index) => cellAt(row + dr * (index + 1), col + dc * (index + 1))));
}

function removeEnemy(world, cell) {
  const enemy = world.enemies[cell];
  delete world.enemies[cell];
  world.cleared.add(cell);
  return { ok: true, enemy };
}

function shell(world, actor) {
  if (actor !== 'tank') return fail('只有坦克能发射炮弹。');
  const { board } = world;
  const { cell: from, heading } = world.actors[actor];
  const { dr, dc } = directions[heading];
  const row = rowOf(from) + dr;
  const col = colOf(from) + dc;
  if (!within(board, row, col)) return fail('坦克朝着棋盘外。先调整朝向，再发射炮弹。');
  const target = cellAt(row, col);
  if (ridgeBetween(board, from, target)) return fail('丘脊挡住了坦克的炮弹。');
  if (board.hills?.includes(target)) return fail('山丘挡住了坦克的炮弹。');
  if (board.hides?.includes(target) && !world.revealed.has(target)) return fail(target + ' 还是问号，先用条件查看。');
  if (world.enemies[target] === 'plane') return fail('坦克的炮弹打不到敌方飞机。');
  if (world.enemies[target] !== 'tank') return fail('坦克正前方相邻的一格没有敌方坦克。检查坦克的位置和朝向。');
  return { ...removeEnemy(world, target), target };
}

function missile(world, actor, target) {
  if (actor !== 'launcher') return fail('发射导弹是导弹车的任务。');
  if (world.ammo === 0) return fail('导弹已经用完。试试把唯一一枚留给丘脊后的目标。');
  if (!target || (world.board.hides?.includes(target) && !world.revealed.has(target))) return fail('先用条件确认目标是什么，再发射导弹。');
  if (!world.enemies[target]) return fail(target + ' 没有敌人，导弹没有发射。');
  world.ammo--;
  return removeEnemy(world, target);
}

export function applyAction(world, actor, action, amount, target) {
  const { board } = world;
  const position = world.actors[actor];
  if (Object.hasOwn(directions, action)) {
    const origin = position.cell;
    const result = move(world, actor, action, amount);
    if (result.ok) {
      position.heading = action;
      result.path.unshift(origin);
    }
    return result;
  }
  if (action === 'build') {
    if (actor !== 'foot' || !board.build) return fail('架桥是士兵在渡口的任务。');
    if (position.cell !== board.build) return fail('士兵要先走到架桥区，才能架桥。');
    world.bridge = true;
    return success;
  }
  if (action === 'shell') return shell(world, actor);
  if (action === 'missile') return missile(world, actor, target);
  if (action === 'flag') {
    if (actor !== 'foot') return fail('只有士兵能夺旗。');
    if (position.cell !== board.flag) return fail('士兵要先走到旗格 ' + board.flag + '。');
    if (Object.keys(world.enemies).length) return fail('还有敌人没有清除，现在不能夺旗。');
    world.flagTaken = true;
    return success;
  }
  return fail('这一关用不了这个程序模块。');
}

export function judge(world, level, sent) {
  if (world.error) return { ok: false, text: world.error };
  if (!world.bridge && level.id === 'harbor') return { ok: false, text: '桥还没架好。检查士兵的程序。' };
  if (level.id === 'harbor' && !sent.has('bridge')) return { ok: false, text: '坦克还在等「桥已修好」。看看广播记录。' };
  if (Object.keys(world.enemies).length) return { ok: false, text: '还有红队玩具在棋盘上。查看运行记录，找找哪个角色还没出发。' };
  if (!world.flagTaken) return { ok: false, text: '红队已清除，士兵还没夺旗。检查「可以夺旗」的广播和接收程序。' };
  return { ok: true, text: '红队玩具全部清除，士兵已夺旗！' };
}
