const cellStyle = ({ row, col }) => 'grid-row:' + (row + 1) + '/' + (row + 2) + ';grid-column:' + (col + 1) + '/' + (col + 2);

const headings = {
  north: ['↑', '上'], east: ['→', '右'], south: ['↓', '下'], west: ['←', '左'],
};

export function mountStage(container, board, roles, art) {
  const frame = document.createElement('div');
  frame.className = 'bridge-board';
  frame.setAttribute('role', 'img');
  frame.style.setProperty('--columns', board.columns);
  frame.style.setProperty('--rows', board.rows);
  frame.dataset.columns = String(board.columns);
  frame.dataset.rows = String(board.rows);
  const cells = Array.from({ length: board.rows * board.columns }, (_, index) =>
    '<div class="bridge-cell' + (index % board.columns === board.river ? ' river' : '') + '" aria-hidden="true"></div>');
  const markers = [
    { ...board.build, kind: 'build', label: '架桥区' },
    ...Object.values(board.goals).map((goal) => ({ ...goal, kind: 'goal' })),
  ].map(({ kind, label, ...position }) =>
    '<div class="board-marker ' + kind + '" style="' + cellStyle(position) + '" aria-hidden="true"><span>' + label + '</span></div>');
  frame.innerHTML = cells.join('') + markers.join('') +
    '<div class="bridge-deck" style="' + cellStyle(board.bridge) + '" hidden aria-hidden="true"></div>' +
    roles.map(({ id }) => '<div class="bridge-actor" data-actor="' + id + '" aria-hidden="true">' +
      '<img src="' + art[id] + '" alt=""><span class="heading"></span></div>').join('');
  const status = document.createElement('p');
  status.className = 'bridge-status';
  container.replaceChildren(frame, status);
  const deck = frame.querySelector('.bridge-deck');
  const sprites = new Map(roles.map(({ id }) => [id, frame.querySelector('[data-actor="' + id + '"]')]));
  const animations = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const point = ({ row, col }) => ({
    left: ((col + 0.5) * 100 / board.columns) + '%',
    top: ((row + 0.5) * 100 / board.rows) + '%',
  });

  function render(world) {
    deck.hidden = !world.bridge;
    status.textContent = world.bridge ? '桥已架好' : '士兵到架桥区后就能架桥';
    const positions = roles.map(({ id, name }) => {
      const { row, col, heading } = world.actors[id];
      const sprite = sprites.get(id);
      Object.assign(sprite.style, point(world.actors[id]));
      sprite.dataset.row = String(row);
      sprite.dataset.col = String(col);
      const [arrow, direction] = headings[heading];
      sprite.querySelector('.heading').textContent = arrow;
      return name + '在第 ' + (row + 1) + ' 行第 ' + (col + 1) + ' 列，朝' + direction;
    });
    frame.setAttribute('aria-label', board.rows + ' 行 ' + board.columns + ' 列棋盘。' + status.textContent + '。' + positions.join('，'));
  }

  function animate(actor, path) {
    animations.get(actor)?.cancel();
    if (reduced.matches) return;
    const animation = sprites.get(actor).animate(path.map(point), {
      duration: Math.min(780, (path.length - 1) * 225),
      easing: 'linear',
    });
    animations.set(actor, animation);
    animation.onfinish = () => {
      if (animations.get(actor) === animation) animations.delete(actor);
    };
  }

  function reset() {
    animations.forEach((animation) => animation.cancel());
    animations.clear();
  }

  return { render, animate, reset };
}
