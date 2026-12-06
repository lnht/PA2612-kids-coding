export const directions = {
  north: { label: '上', arrow: '↑', dr: -1, dc: 0 },
  south: { label: '下', arrow: '↓', dr: 1, dc: 0 },
  west: { label: '左', arrow: '←', dr: 0, dc: -1 },
  east: { label: '右', arrow: '→', dr: 0, dc: 1 },
};
export const teamHeadings = { green: 'east', red: 'west' };
const fail = (message) => ({ ok: false, message });
const success = Object.freeze({ ok: true });

export const rowOf = (cell) => cell.charCodeAt(0) - 65;
export const colOf = (cell) => Number(cell.slice(1)) - 1;
export const cellAt = (row, col) => String.fromCharCode(65 + row) + (col + 1);
export const boardCells = (board) => Array.from({ length: board.rows * board.columns }, (_, index) =>
  cellAt(Math.floor(index / board.columns), index % board.columns));
const within = (board, row, col) => row >= 0 && row < board.rows && col >= 0 && col < board.columns;
export const enemyNames = { foot: '敌方士兵', tank: '敌方坦克', plane: '敌方飞机' };
export const actorType = (board, id) => board.actorTypes?.[id] ?? id;
export const canFireMissile = (board, actor) => actorType(board, actor) === 'launcher';
export const missileLaneWarning = '「发射导弹」只能用在导弹车的泳道。';
export const questionNumber = (board, cell) => (board.hides?.indexOf(cell) ?? -1) + 1;
export const questionName = (board, cell) => '未知敌人' + questionNumber(board, cell);

export function createWorld(board, scenario) {
  return {
    board,
    actors: Object.fromEntries(Object.entries(board.starts).map(([id, [cell, heading = teamHeadings.green]]) => [id, { cell, heading }])),
    enemies: { ...scenario.enemies },
    radar: new Map(),
    cleared: new Set(),
    clearedBy: new Map(),
    reports: new Set(),
    departures: new Set(),
    blockedOrders: board.orders || board.airSupport ? new Map() : null,
    relay: board.canyon ? { issued: 0, acknowledged: 0, exited: false } : null,
    tactics: board.tactics ? { loopMoves: new Map(), usedRadarDecision: false, issues: new Map() } : null,
    ammo: board.ammo ?? (Object.keys(board.starts).some((id) => actorType(board, id) === 'launcher') ? 1 : 0),
    bridge: false,
    flagTaken: false,
    error: '',
  };
}

export function canyonRoundCell(board, actor, round) {
  const { path } = board.canyon;
  return path[path.indexOf(board.starts[actor][0]) + round * 2];
}

export function noteReport(world, actor, signal, receivers = []) {
  const blockOrder = (message) => {
    world.blockedOrders?.set(signal, message);
    return { ...fail(message), suppress: true };
  };
  const order = world.board.orders?.[signal];
  if (order) {
    if (actor !== 'foot') return blockOrder('坦克之间的直通电台坏了。请让士兵发送执行口令。');
    if (order.after && !world.reports.has(order.after)) return blockOrder('请让士兵先收到「任务1完成」，再广播「执行任务2」。');
    if (receivers.length !== 1 || receivers[0] !== order.owner) {
      return blockOrder('这条执行口令只交给' + order.label + '接收一次。检查两辆坦克的「当收到」。');
    }
    world.blockedOrders.delete(signal);
    world.departures.add(signal);
    return success;
  }
  const { board } = world;
  const canyon = board.canyon;
  if (canyon?.commander === 'foot' && signal === 'advance') {
    const reject = (message) => ({ ...fail(message), suppress: true });
    const { issued, acknowledged, exited } = world.relay;
    if (actor !== 'foot') return reject('请让士兵发送「前进两格」。');
    if (exited) return reject('接力已经结束。士兵可以去夺旗。');
    if (issued !== acknowledged) return reject('先等坦克回报「安全」。');
    if (world.actors.foot.cell !== canyonRoundCell(board, 'foot', issued)) {
      return reject('请让士兵跟完本段的两步，再发下一轮口令。');
    }
    if (receivers.length !== 1 || receivers[0] !== 'tank') {
      return { ...reject('请让坦克用「当收到 前进两格」接收口令。'), canyonReceiver: 'tank' };
    }
    world.relay.issued++;
    return success;
  }
  if (canyon && signal === 'atPosition') {
    const { issued, acknowledged } = world.relay;
    const expected = canyonRoundCell(board, 'tank', acknowledged + 1);
    if (actor !== 'tank' || !expected || (canyon.commander === 'foot' && issued <= acknowledged) ||
        world.actors.tank.cell !== expected) {
      return { ...fail('让坦克向上一格、向右一格，走完本段再发通知。'), suppress: true };
    }
    if (receivers.length !== 1 || receivers[0] !== 'foot') {
      return { ...fail('请让士兵用一段「当收到」接收坦克的回报。'), suppress: true, canyonReceiver: 'foot' };
    }
    return { ok: true, canyonRound: ++world.relay.acknowledged };
  }
  const checkpoint = world.board.checkpoints?.[signal];
  if (!checkpoint) return success;
  if (checkpoint.reportByAttacker && world.clearedBy.get(checkpoint.cell) !== actor) {
    const name = questionName(world.board, checkpoint.cell);
    return blockOrder(world.cleared.has(checkpoint.cell) ? '请让清除' + name + '的角色回报。' :
      '先清除' + name + '，再发这条完成消息。');
  }
  const hasTactics = checkpoint.requireRouteLoop || checkpoint.requireRadarDecision;
  const invalid = (message) => ({ ...fail(message), suppress: Boolean(checkpoint.order || hasTactics) });
  if (checkpoint.owner && actor !== checkpoint.owner) return invalid('请让负责这项任务的角色报告。');
  const cells = checkpoint.cells ?? [checkpoint.cell];
  const completed = checkpoint.anyClearedByOwner
    ? cells.some((cell) => world.clearedBy.get(cell) === actor)
    : cells.every((cell) => world.cleared.has(cell));
  if (!completed) {
    return invalid(checkpoint.requireRadarDecision
      ? '南路还有守卫。若已呼叫导弹车，等收到「任务3完成」再回报。'
      : '先清除这条路上的守卫，再广播畅通消息。');
  }
  if (checkpoint.order && (!world.departures.has(checkpoint.order) || world.clearedBy.get(checkpoint.cell) !== actor)) {
    return invalid('这项任务要由收到士兵口令的坦克完成后回报。');
  }
  if (checkpoint.receiver && (!receivers.includes(checkpoint.receiver) ||
      receivers.some((receiver) => receiver !== checkpoint.receiver))) {
    return blockOrder('坦克之间的直通电台坏了。任务完成回报只交给士兵，下一条执行口令也由士兵发送。');
  }
  if (checkpoint.requireRouteLoop && ![...world.tactics.loopMoves.values()].some((stops) =>
    world.board.tactics.loopCells.every((cell) => stops.has(cell)))) {
    const message = world.board.tactics.loopHint ?? '让坦克1用「重复」里的同一条移动指令走过北1和北2，再回报。';
    world.tactics.issues.set(signal, message);
    return invalid(message);
  }
  if (checkpoint.requireRadarDecision && !world.tactics.usedRadarDecision) {
    const message = '先用雷达条件判断南路目标，再回报。';
    world.tactics.issues.set(signal, message);
    return invalid(message);
  }
  world.tactics?.issues.delete(signal);
  world.blockedOrders?.delete(signal);
  if (world.reports.has(signal)) return { ok: true, duplicate: true };
  world.reports.add(signal);
  return { ok: true, lastReport: world.reports.size === Object.keys(world.board.checkpoints).length ? signal : undefined };
}

export function inspect(world, actor, key, target, value, event) {
  if (key === 'outOfCanyon' && world.board.canyon) {
    return { ok: true, pass: !world.board.canyon.cells.includes(world.actors[actor].cell) };
  }
  if (key === 'lastReport') {
    if (actorType(world.board, actor) !== 'launcher') return fail('请在导弹车的接收程序里判断回执。');
    if (!Object.hasOwn(world.board.checkpoints ?? {}, target)) return fail('请选择要检查哪一路的回执。');
    return { ok: true, pass: event?.lastReport === target };
  }
  if (key !== 'radarResult' || !questionNumber(world.board, target) || !['tank', 'plane'].includes(value)) {
    return fail('请选择未知敌人的编号和要判断的敌方棋子。');
  }
  if (!world.radar.has(target)) return fail('请先呼叫雷达探测「' + questionName(world.board, target) + '」。');
  const enemy = world.radar.get(target);
  return { ok: true, pass: enemy === value, enemy };
}

function radar(world, target) {
  if (!questionNumber(world.board, target)) return fail('请选择棋盘上要探测的未知敌人。');
  const enemy = world.radar.get(target) ?? world.enemies[target];
  if (!['tank', 'plane'].includes(enemy)) return fail('这个未知敌人没有可读的雷达结果。');
  world.radar.set(target, enemy);
  return { ok: true, target, enemy };
}

function travel(world, actor, route) {
  const { board } = world;
  const canyon = board.canyon;
  if (canyon && (actor === 'tank' || !world.relay.exited)) {
    const { issued, acknowledged } = world.relay;
    const isTank = actor === 'tank';
    if (isTank && canyon.commander === 'foot' && issued === acknowledged) return fail('坦克要先收到「前进两格」。');
    const start = canyon.path.indexOf(world.actors[actor].cell) + 1;
    const round = isTank ? acknowledged + 1 : acknowledged;
    const stop = canyon.path.indexOf(canyonRoundCell(board, actor, round));
    if (start > stop) return fail(isTank ? '坦克要先回报本段走完，再走下一段。' : '士兵收到本轮通知后，才能跟上两步。');
    if (start + route.length - 1 > stop || route.some((cell, index) => cell !== canyon.path[start + index])) {
      return fail(isTank ? '坦克每段先向上一格，再向右一格。' : '士兵每段先向右一格，再向上一格。');
    }
  }
  for (const cell of route) {
    if (colOf(cell) === board.river && !(world.bridge && cell === board.bridgeCell)) {
      return fail('这条路会走进河里。先架桥，再从桥头过河。');
    }
    if (board.hills?.includes(cell)) return fail('这条路被山丘挡住了。试试绕过去。');
    if (world.enemies[cell]) {
      if (questionNumber(board, cell) && !world.radar.has(cell)) return fail('前方有未知敌人。先呼叫雷达探测。');
      return fail('路上有敌人。先请能打击它的队友开路。');
    }
  }
  const end = route.at(-1);
  if (Object.entries(world.actors).some(([id, position]) => id !== actor && position.cell === end)) {
    return fail('落点已经有友军。这一步先留在原格。');
  }
  world.actors[actor].cell = end;
  if (canyon && actor === 'foot' && !canyon.cells.includes(end)) world.relay.exited = true;
  return { ok: true, path: route, target: end };
}

function move(world, actor, heading, amount) {
  const { board } = world;
  const { cell } = world.actors[actor];
  if (!['foot', 'tank'].includes(actorType(board, actor))) return fail('导弹车在原地等候支援消息。');
  const max = Math.max(board.columns, board.rows) - 1;
  if (!Number.isInteger(amount) || amount < 1 || amount > max) return fail('移动格数请填 1 到 ' + max + ' 之间的整数。');
  const { dr, dc } = directions[heading];
  const row = rowOf(cell);
  const col = colOf(cell);
  if (!within(board, row + dr * amount, col + dc * amount)) {
    return fail('这次移动会走出棋盘。检查方向和格数。');
  }
  return travel(world, actor, Array.from({ length: amount }, (_, index) => cellAt(row + dr * (index + 1), col + dc * (index + 1))));
}

function removeEnemy(world, target, actor) {
  const enemy = world.enemies[target];
  delete world.enemies[target];
  world.cleared.add(target);
  world.clearedBy.set(target, actor);
  return { ok: true, target, enemy };
}

function adjacentStrike(world, actor, action, direction) {
  const { board } = world;
  const type = actorType(board, actor);
  if (action === 'shell' && type !== 'tank') return fail('只有坦克能发射炮弹。');
  if (action === 'strike' && type !== 'foot') return fail('请让士兵执行「士兵打击」。');
  if (!Object.hasOwn(directions, direction)) return fail('先选上、下、左、右中的一个方向。');
  const { dr, dc, label } = directions[direction];
  const from = world.actors[actor].cell;
  const row = rowOf(from) + dr;
  const col = colOf(from) + dc;
  if (!within(board, row, col)) return fail('所选方向出了棋盘。换一个相邻方向。');
  const target = cellAt(row, col);
  if (board.hills?.includes(target)) return fail('这个方向的相邻格是山丘。');
  if (questionNumber(board, target) && !world.radar.has(target)) return fail('目标还未探明。请先呼叫雷达探测。');
  const enemy = world.enemies[target];
  if (!enemy) return fail('向' + label + '的相邻格没有红方棋子。');
  if (type === 'foot' && enemy !== 'foot') return fail('士兵只能打击相邻的敌方士兵。');
  if (enemy === 'plane') return fail('坦克打不到敌方飞机。请导弹车支援。');
  return removeEnemy(world, target, actor);
}

function missile(world, actor, target) {
  if (!canFireMissile(world.board, actor)) return fail(missileLaneWarning);
  if (!boardCells(world.board).includes(target)) return fail('请选择棋盘上的一个坐标。');
  if (world.ammo === 0) return fail('导弹已经用完。把导弹留给其他角色够不到的目标。');
  if (world.board.missileNeedsReports && world.reports.size < Object.keys(world.board.checkpoints).length) {
    return fail('还没收到两路有效回报。等两辆坦克清除各自的守卫并回报，再发射导弹。');
  }
  if (questionNumber(world.board, target) && !world.radar.has(target)) return fail('目标还未探明。请先呼叫雷达探测，导弹没有发射。');
  if (!world.enemies[target]) return fail(target + ' 没有敌人，导弹没有发射。');
  world.ammo--;
  return removeEnemy(world, target, actor);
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
  if (action === 'radar') return radar(world, target);
  if (action === 'build') {
    if (actorType(board, actor) !== 'foot' || !board.build) return fail('架桥是士兵在渡口的任务。');
    if (position.cell !== board.build) return fail('士兵要先走到架桥区，才能架桥。');
    world.bridge = true;
    return success;
  }
  if (action === 'shell' || action === 'strike') return adjacentStrike(world, actor, action, target);
  if (action === 'missile') return missile(world, actor, target);
  if (action === 'flag') {
    if (actorType(board, actor) !== 'foot') return fail('只有士兵能夺旗。');
    if (position.cell !== board.flag) return fail('士兵要先走到旗台所在的格子，再夺旗。');
    if (Object.keys(world.enemies).length) return fail('还有红方棋子没有清除，现在不能夺旗。');
    if (board.flagEscort && colOf(world.actors[board.flagEscort].cell) <= board.river) {
      return fail('坦克还没有到达对岸。让坦克收到「桥已修好」并过桥后，再夺旗。');
    }
    if (board.flagNeedsReports && world.reports.size < Object.keys(board.checkpoints).length) {
      return fail(board.flagReportHint ?? '还没收到两路有效回报。等两路都报到，再夺旗。');
    }
    world.flagTaken = true;
    return success;
  }
  return fail('这一关用不了这个程序模块。');
}
