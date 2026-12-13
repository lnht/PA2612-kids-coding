import { actorType, boardCells, cellAt, colOf, directions, enemyNames, questionName, questionNumber, rowOf, teamHeadings } from './world.js';
import { renderStageStatus, stageStatusText } from '../../../02_产品平台与工具/平台基础框架/课程框架/green-course.js';

const pieceImage = ({ src, facing }) => '<img src="' + src + '" data-art-facing="' + facing + '" alt="">';

const cellStyle = (cell) => {
  const row = rowOf(cell) + 1;
  const col = colOf(cell) + 1;
  return 'grid-area:' + [row, col, row + 1, col + 1].join('/');
};

function marker(cell, kind, content = '') {
  return cell ? '<div class="board-marker ' + kind + '" style="' + cellStyle(cell) + '" aria-hidden="true">' + content + '</div>' : '';
}

export function mountStage(container, board, roles, art, { onTarget, showStatus = false, requiredBlocks } = {}) {
  const frame = document.createElement('div');
  frame.className = 'board-frame';
  frame.style.setProperty('--columns', board.columns);
  frame.style.setProperty('--rows', board.rows);
  for (const [key, source] of Object.entries(art.paint)) {
    container.style.setProperty('--stage-' + key, 'url("' + source + '")');
  }
  const cells = boardCells(board);
  const tiles = cells.map((cell) => {
    const col = colOf(cell);
    const row = rowOf(cell);
    const terrain = col === board.river ? 'river' : board.hills?.includes(cell) ? 'hill' :
      board.canyon?.cells.includes(cell) ? 'canyon' : (row + col) % 2 ? 'gravel alt' : 'gravel';
    return '<div class="bridge-cell ' + terrain + '" data-cell="' + cell + '"></div>';
  });
  const marks = [
    marker(board.build, 'build', '<span class="stage-marker">架桥区</span>'),
    marker(board.flag, 'flag', '<img src="' + art.flag + '" alt="">'),
    marker(board.bridgeCell, 'bridge-deck'),
    ...Object.entries(board.stations ?? {}).map(([cell, name]) => marker(cell, 'station', '<span class="stage-marker">' + name + '</span>')),
  ];
  frame.innerHTML =
    '<div class="board-cols stage-coordinate" aria-hidden="true">' +
    Array.from({ length: board.columns }, (_, j) => '<span>' + (j + 1) + '</span>').join('') +
    '</div><div class="board-rows stage-coordinate" aria-hidden="true">' +
    Array.from({ length: board.rows }, (_, i) => '<span>' + cellAt(i, 0)[0] + '</span>').join('') +
    '</div><div class="bridge-board" role="img">' + tiles.join('') + marks.join('') +
    '<div class="enemy-layer"></div>' +
    roles.map((id) => '<div class="board-unit bridge-actor" data-actor="' + id + '" aria-hidden="true">' +
      pieceImage(art.teams.green[actorType(board, id)]) + '<span class="heading"></span><span class="actor-mark stage-marker"></span></div>').join('') +
    '</div>' + (board.canyon ? '<div class="canyon-legend stage-annotation"><i aria-hidden="true"></i>峡谷范围</div>' : '');
  if (onTarget) frame.insertAdjacentHTML('beforeend',
    '<div class="target-grid" hidden aria-label="选择导弹坐标">' + cells.map((cell) =>
      '<button type="button" data-target-cell="' + cell + '" style="' + cellStyle(cell) + '" aria-label="导弹坐标 ' + cell +
        '" title="' + cell + '"></button>').join('') + '</div>');
  const status = document.createElement('div');
  container.replaceChildren(frame);
  if (showStatus) container.append(status);
  const reportKeys = Object.keys(board.checkpoints ?? {});
  const needsMultiReport = reportKeys.length > 1 && (board.flagNeedsReports || board.missileNeedsReports);
  let metrics = [];
  let selectingTarget = false;

  function paintStatus() {
    if (showStatus) renderStageStatus(status, {
      items: metrics, requiredBlocks,
      instruction: selectingTarget ? { id: 'target', symbol: 'target', label: '坐标选择', value: '点击棋盘选择导弹坐标' } : undefined,
    });
  }
  const field = frame.querySelector('.bridge-board');
  const deck = frame.querySelector('.bridge-deck');
  const flag = frame.querySelector('.flag');
  const targetGrid = frame.querySelector('.target-grid');
  const opponentLayer = frame.querySelector('.enemy-layer');
  const sprites = new Map(roles.map((id) => [id, frame.querySelector('[data-actor="' + id + '"]')]));
  const animations = new Map();
  const effects = new Set();
  if (onTarget) {
    targetGrid.addEventListener('pointerdown', (event) => event.stopPropagation());
    targetGrid.addEventListener('click', (event) => {
      const cell = event.target.closest('[data-target-cell]')?.dataset.targetCell;
      if (cell) onTarget(cell);
    });
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const point = (cell) => ({
    left: ((colOf(cell) + 0.5) * 100 / board.columns) + '%',
    top: ((rowOf(cell) + 0.5) * 100 / board.rows) + '%',
  });

  function render(world, names, active, routeBudget) {
    if (deck) deck.hidden = !world.bridge;
    flag.dataset.taken = String(world.flagTaken);
    const tilesToShow = new Set([...(board.hides ?? []), ...Object.keys(world.enemies), ...world.cleared]);
    const intel = [];
    opponentLayer.innerHTML = [...tilesToShow].map((cell) => {
      const number = questionNumber(board, cell);
      const hidden = number && !world.radar.has(cell);
      const enemy = world.enemies[cell];
      const state = hidden ? 'unknown' : enemy ?? 'cleared';
      const caption = hidden ? '未探明（飞机或坦克）' : enemyNames[enemy] ?? '已清除';
      intel.push((number ? questionName(board, cell) + ' ' : '') + caption);
      const data = ' data-cell="' + cell + '" data-contact="' + state + '" aria-hidden="true"';
      const badge = number ? '<span class="question-number stage-marker">' + number + '</span>' : '';
      if (hidden) {
        return '<div class="opponent board-contact"' + data + ' style="' + cellStyle(cell) + '">' +
          '<img class="mystery-card" src="' + art.mysteryCard + '" alt="">' + badge + '</div>';
      }
      if (!enemy) return number ? '<div class="board-contact"' + data + ' style="' + cellStyle(cell) + '">' + badge + '</div>' : '';
      const { left, top } = point(cell);
      const piece = art.teams.red[enemy === 'plane' ? 'scout' : enemy];
      return '<div class="opponent board-unit"' + data + ' data-heading="' + teamHeadings.red + '" style="left:' + left +
        ';top:' + top + '">' + pieceImage(piece) + badge + '</div>';
    }).join('');
    const positions = roles.map((id) => {
      const { cell, heading } = world.actors[id];
      const sprite = sprites.get(id);
      Object.assign(sprite.style, point(cell));
      sprite.dataset.cell = cell;
      sprite.dataset.active = String(active === id);
      sprite.dataset.heading = heading;
      sprite.querySelector('.heading').textContent = directions[heading].arrow;
      sprite.querySelector('.actor-mark').textContent = names[id].match(/^坦克([0-9]+)$/)?.[1] ?? '';
      return names[id] + '在 ' + cell + ' 朝' + directions[heading].label;
    });
    const state = world.flagTaken ? '已夺旗' : board.build && !world.bridge ? '等待架桥' : '等待夺旗';
    metrics = [];
    if (board.ammo !== undefined) metrics.push({ id: 'ammo', symbol: 'ammo', label: '导弹', value: [{ current: world.ammo }, ' 枚'] });
    if (routeBudget) metrics.push({ id: 'route-blocks', symbol: 'blocks', label: '坦克行进积木',
      value: [{ current: routeBudget.used }, ` / ${routeBudget.limit} 个`], exceeded: routeBudget.used > routeBudget.limit });
    if (needsMultiReport) metrics.push({ id: 'reports', symbol: 'process', label: '任务回报',
      value: reportKeys.flatMap((key, index) => [
        index ? ' · ' : '', { current: index + 1 }, world.reports.has(key) ? ' 已收到' : ' 待收到',
      ]),
      complete: reportKeys.every((key) => world.reports.has(key)) });
    paintStatus();
    const terrain = board.canyon ? ['峡谷格 ' + board.canyon.cells.join('、')] : [];
    field.setAttribute('aria-label', positions.concat(
      intel, terrain, '旗台 ' + board.flag, state, metrics.map(({ label, value }) => label + ' ' + stageStatusText(value)),
    ).join('，'));
  }

  function pickTarget(cell) {
    if (!targetGrid) return;
    targetGrid.hidden = !cell;
    if (selectingTarget !== Boolean(cell)) {
      selectingTarget = Boolean(cell);
      paintStatus();
    }
    for (const button of targetGrid.children) button.dataset.selected = String(button.dataset.targetCell === cell);
  }

  function markActive(actor) {
    for (const [id, sprite] of sprites) sprite.dataset.active = String(actor === id);
  }

  function animate(actor, path) {
    animations.get(actor)?.cancel();
    if (reduced.matches) return;
    const animation = sprites.get(actor).animate(path.map(point), {
      duration: Math.min(455, (path.length - 1) * 145),
      easing: 'linear',
    });
    animations.set(actor, animation);
    return animation.finished.catch(() => {}).finally(() => {
      if (animations.get(actor) === animation) animations.delete(actor);
    });
  }

  function showRecon(target) {
    if (reduced.matches) return;
    const scout = document.createElement('span');
    scout.className = 'toy-recon';
    scout.dataset.destination = target;
    scout.innerHTML = pieceImage(art.teams.green.scout);
    const { top } = point(target);
    return fly(scout, [{ left: '-7%', top }, { left: '107%', top }], 1330, 'linear');
  }

  function fly(piece, frames, duration, easing) {
    piece.setAttribute('aria-hidden', 'true');
    field.append(piece);
    const animation = piece.animate(frames, { duration, easing });
    effects.add(animation);
    return animation.finished.catch(() => {}).finally(() => {
      effects.delete(animation);
      piece.remove();
    });
  }

  function showShot(from, to, kind) {
    if (reduced.matches) return;
    const missile = kind === 'missile';
    const pellet = document.createElement('span');
    pellet.className = missile ? 'toy-shell toy-missile' : 'toy-shell';
    pellet.dataset.destination = to;
    pellet.style.setProperty('--shot-angle', Math.atan2(rowOf(to) - rowOf(from), colOf(to) - colOf(from)) + 'rad');
    return fly(pellet, [point(from), point(to)], missile ? 1180 : 230, missile ? 'ease-in-out' : 'ease-out');
  }

  function reset() {
    animations.forEach((animation) => animation.cancel());
    animations.clear();
    effects.forEach((effect) => effect.cancel());
    effects.clear();
  }

  return { render, animate, showRecon, showShot, reset, pickTarget, markActive };
}
