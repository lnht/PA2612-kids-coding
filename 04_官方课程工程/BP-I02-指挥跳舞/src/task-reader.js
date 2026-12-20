import { portraits } from './art.js';
// No requirement depends on a picture, hint or worked example.
export function readTask(container, task, illustrate) {
  const { intro, parts, count } = task;
  const multi = parts.length > 1;
  const partLabel = (p) => p.beats[0].n + '–' + p.beats.at(-1).n + '拍';
  const node = (parent, tag, cls, text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  };
  const button = (parent, text, fn) => {
    const b = node(parent, 'button', '', text);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  container.classList.add('dance-reader');
  container.replaceChildren();
  const introBox = node(container, 'div', 'reader-intro');
  for (const line of ('共' + count + '拍。' + intro).split('\n')) node(introBox, 'div', '', line);
  const nav = node(container, 'div', 'reader-nav');
  const pages = node(container, 'div', 'reader-parts');
  const controls = node(container, 'div', 'reader-more');
  const tabs = [];
  if (multi) {
    nav.setAttribute('role', 'group');
    nav.setAttribute('aria-label', '选择要看的舞段');
    parts.forEach((p, i) => tabs.push(button(nav, partLabel(p), () => show(i))));
    tabs.push(button(nav, '全部', () => show(-1)));
  }
  const articles = parts.map((p, i) => {
    const a = node(pages, 'section', 'reader-part');
    node(a, 'h3', '', (multi ? '第' + (i + 1) + '段　' : '') + p.title);
    if (p.cue) node(a, 'p', 'reader-camera', p.cue);
    for (const { n, text } of p.beats) {
      const r = node(a, 'div', 'reader-beat');
      node(r, 'b', '', '第' + n + '拍');
      node(r, 'span', '', text);
    }
    return a;
  });
  let index = 0;
  const prev = button(controls, '上一段', () => show(index - 1, true));
  const next = button(controls, '下一段', () => show(index + 1, true));
  function show(i, fromBottom = false) {
    index = i;
    articles.forEach((a, j) => (a.hidden = i >= 0 && i !== j));
    tabs.forEach((b, j) =>
      b.setAttribute('aria-pressed', String(i === j || (i === -1 && j === parts.length))),
    );
    controls.hidden = !multi || i === -1;
    prev.disabled = i === 0;
    next.disabled = i === parts.length - 1;
    if (i >= 0)
      next.textContent = next.disabled ? '已到最后一段' : '下一段　' + partLabel(parts[i + 1]) + ' →';
    illustrate?.(i);
    if (fromBottom) {
      tabs[i].focus({ preventScroll: true });
      const body = nav.closest('.task-frame-body');
      if (body && body.scrollHeight > body.clientHeight && body.scrollTop > 0) {
        const heading = container.closest('.pilot-instructions')?.querySelector('h2');
        if (heading)
          body.scrollTop += heading.getBoundingClientRect().top - body.getBoundingClientRect().top - 10;
      } else nav.scrollIntoView({ block: 'nearest' });
    }
  }
  show(0);
}

// Keep the route open. The same numbered columns show the two required formations.
function formationPanel(l, back) {
  const panel = document.createElement('section');
  panel.className = 'swap-plan';
  const add = (parent, tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  };
  const any = l.swapRule === 'any';
  const count = l.swaps;
  const end = back ? 10 : count + 1;
  const head = add(panel, 'header', '');
  add(head, 'b', any ? '任意换位' : '相邻换位');
  add(head, 'span', any ? '1 ↔ 2　2 ↔ 3　1 ↔ 3' : '1 ↔ 2　2 ↔ 3');
  const grid = add(panel, 'div', '');
  grid.className = 'swap-grid';
  const start = [0, 1, 2];
  add(grid, 'span', '');
  for (const i of start) add(grid, 'strong', (i + 1) + '号位');
  function row(title, order) {
    add(grid, 'b', title);
    for (const i of order) {
      const cell = add(grid, 'div', l.actors[i]);
      cell.prepend(Object.assign(new Image(), { src: portraits[i], alt: '' }));
    }
  }
  row(back ? '第7拍' : '开场', back ? l.goalOrder : start);
  add(grid, 'p', '第' + (end - count + 1) + '拍到第' + end + '拍，换' + count + '次。每次谁和谁换？');
  row('第' + end + '拍后', back ? start : l.goalOrder);
  return panel;
}

export function illustrateParts(l, root, index, picture, zoom) {
  l.task.parts.forEach((part, i) => {
    if (index >= 0 && index !== i) return;
    if (l.swapRule && (i === 0 || (l.number === 16 && i === 2))) {
      root.append(formationPanel(l, i === 2));
      return;
    }
    const title = document.createElement('h3');
    title.textContent = '第' + (i + 1) + '段示例 · ' + part.title;
    const strip = document.createElement('div');
    strip.className = 'dance-strip';
    for (const { n } of part.beats) {
      const { src, alt } = picture(n);
      const btn = document.createElement('button');
      btn.type = 'button';
      const img = Object.assign(new Image(), { src, alt });
      btn.append(img, '第' + n + '拍');
      btn.onclick = () => zoom(img);
      strip.append(btn);
    }
    root.append(title, strip);
  });
}
