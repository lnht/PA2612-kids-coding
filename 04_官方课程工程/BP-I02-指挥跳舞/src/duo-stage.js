import { illustrateParts } from './task-reader.js';
import { stage, pose, image, portraits } from './art.js';
import { glyph } from './action-icons.js';
import { names } from './world.mjs';

function players(svg) {
  const people = [...svg.querySelectorAll('[data-actor]')];
  const badges = [...svg.querySelectorAll('[data-badge]')];
  const owl = svg.querySelector('[data-owl]');
  owl.setAttribute('transform', 'translate(48 148) scale(1.16)');
  svg.insertAdjacentHTML(
    'beforeend',
    `
 <g data-flare opacity="0" transform="translate(48 171)">
 <circle r="47" fill="#fff49a" opacity=".5"/><path fill="#fffce6" d="M0 -54L8 -12 38 -30 15 -3 54 3 15 9 34 33 5 15 -5 52 -12 12 -40 27 -17 0 -40 -21 -9 -10Z"/></g>
 <g data-contact opacity="0" transform="translate(320 231)" fill="none" stroke="#fff5a2" stroke-width="6" stroke-linecap="round">
 <path d="M0 -14V-34M-12 -13L-23 -24M12 -13L23 -24M0 14V27M-12 12L-19 19M12 12L19 19"/>
 <circle r="11" fill="#fffbbc" opacity=".42" stroke="none"/></g>`,
  );
  const star = svg.querySelector('[data-contact]'),
    flash = svg.querySelector('[data-flare]');
  return function paint(frame, phase = 1, energy = 1) {
    const { actions, fromSwap, swapped, crossing, contact, photo } = frame || { actions: ['rest', 'rest'] };
    const progress = crossing ? phase : 1;
    // Two different paths, with the mouse in front at the crossing.
    const arc = crossing ? Math.sin(progress * Math.PI) : 0;
    star.setAttribute('opacity', contact ? Math.max(0, energy * 6 - 5) : 0);
    flash.setAttribute(
      'opacity',
      photo ? Math.max(0, 1 - Math.abs(phase - (crossing ? 0.94 : 0.65)) * (crossing ? 18 : 4)) : 0,
    );
    if (crossing && people[0].nextElementSibling === people[1]) svg.insertBefore(people[1], people[0]);
    people.forEach((g, i) => {
      const key = actions[i],
        side = (i === 0 ? 1 : -1) * (swapped ? -1 : 1);
      const reach = key === 'highfive' ? energy : 0;
      const lean = key === 'swap' && !crossing ? energy * 36 : 0;
      const distance = 176 - (i === 0 ? 129 : 112) * reach - lean;
      const x = 320 - side * distance * (crossing ? 2 * progress - 1 : 1);
      pose(g, crossing ? (side === 1 ? 'left' : 'right') : key, x, energy, phase);
      if (crossing) {
        const y = 290 + (i === 0 ? 17 : -137) * arc;
        g.setAttribute(
          'transform',
          `translate(${x} ${y}) scale(${i === 0 ? 0.99 + arc * 0.06 : 1.14 - arc * 0.34})`,
        );
      }
      if (key === 'highfive') {
        const arm = g.querySelector('[data-arm="' + side + '"]');
        const angle = -24 - (i === 0 ? 94 : 86) * reach;
        arm.setAttribute(
          'transform',
          `translate(${i === 0 ? 13 : 26} ${i === 0 ? -44 : -43}) rotate(${angle}) scale(1 ${1 + reach * (i === 0 ? 0.59 : 0.1)})`,
        );
      }
      const badgeSide = progress < 0.5 && fromSwap !== swapped ? -side : side;
      badges[i].setAttribute('transform', `translate(${320 - badgeSide * (176 - 108 * reach)} 307)`);
      badges[i].setAttribute('opacity', 1 - arc * arc);
    });
  };
}
export function mountDuo(host, level, review, enlarge) {
  const shadow = level.roles.length === 2;
  const set = stage(['m', 'p'], level.actors);
  host.innerHTML =
    '<div class="performance">' +
    set +
    '</div><div class="dance-goal">' +
    level.short +
    '</div><div class="beats"></div><div class="shots ' +
    (shadow ? 'echo-steps' : 'photo-pair') +
    '"></div>';
  const svg = host.querySelector('svg'),
    paint = players(svg);
  svg.setAttribute('role', 'img');
  const beats = host.querySelector('.beats'),
    shots = host.querySelector('.shots');
  const example = shadow && !review;
  const sample = [
    ['wave', 'kick', 'clap', 'rest'],
    ['rest', 'wave', 'kick', 'clap'],
  ];
  const len = example ? 4 : level.beats;
  const dots = Array.from({ length: len }, (_, i) => {
    const dot = document.createElement(review ? 'button' : 'span');
    dot.textContent = i + 1;
    dot.setAttribute('aria-label', '第' + (i + 1) + '拍');
    beats.append(dot);
    return dot;
  });
  let update;
  if (shadow) {
    beats.classList.add('follow-count');
    for (const el of [beats, shots]) el.style.gridTemplateColumns = 'repeat(' + (len + 1) + ',1fr)';
    if (example) shots.classList.add('lag-demo');
    const tile = (src, alt) => Object.assign(new Image(), { src, alt });
    const rows = level.roles.map((role, i) => {
      shots.append(tile(portraits[i], level.actors[i]));
      return dots.map((_, j) => {
        const card = document.createElement('span');
        if (example) card.append(tile(glyph(sample[i][j]), names[sample[i][j]]));
        else if (i === 0) card.append(tile(glyph(level.seeds[0][j]), names[level.seeds[0][j]]));
        shots.append(card);
        return card;
      });
    });
    update = (frames, current) => {
      if (example) {
        const n = current?.beat || 0;
        rows.forEach((r, i) =>
          r.forEach((cell, j) => cell.classList.toggle('linked', j === n - 1 - (i === 0 ? 1 : 0))),
        );
        return;
      }
      const n = current?.beat ?? 0;
      dots.forEach((_, j) => {
        const f = frames[j],
          cell = rows[1][j];
        rows[0][j].classList.toggle('linked', j === n - 2);
        cell.classList.toggle('linked', j === n - 1);
        cell.dataset.state = f ? (f.problem ? 'miss' : 'hit') : '';
        cell.replaceChildren(f ? tile(glyph(f.actions[1]), names[f.actions[1]]) : '·');
      });
    };
  } else {
    const sheet = document.createElement('div');
    sheet.innerHTML = set;
    const copy = sheet.querySelector('svg'),
      freeze = players(copy);
    function photo(frame) {
      freeze(frame);
      return image('0 52 640 298', copy.innerHTML);
    }
    const cover = level.id === 'cover';
    const target = photo(
      cover
        ? { actions: ['highfive', 'highfive'], swapped: true, fromSwap: true, contact: true }
        : { actions: ['jump', 'jump'] },
    );
    shots.innerHTML =
      '<button disabled><span><img></span><strong>想拍的照片</strong></button><button disabled><span></span><strong></strong></button>';
    const example = shots.querySelector('img'),
      actual = shots.lastElementChild;
    example.src = target;
    const zoom = shots.firstElementChild;
    zoom.disabled = false;
    zoom.lastElementChild.textContent = '放大看目标';
    zoom.onclick = () => enlarge(example);

    example.alt = cover
      ? level.actors[1] + '在左，' + level.actors[0] + '在右，两人击掌'
      : '两人同时跳到空中';
    update = (frames) => {
      const f = frames.find((f) => f.photo);
      if (actual._frame === f && actual.firstElementChild.childElementCount) return;
      actual._frame = f;
      actual.disabled = !review || !f;
      actual.onclick = f && review ? () => review(f) : null;
      actual.dataset.state = f ? (f.problem ? 'miss' : 'hit') : '';
      actual.lastElementChild.textContent = f
        ? '第 ' + f.beat + ' 拍 · ' + (f.problem ? '再试试' : '拍到啦')
        : '还没拍';
      actual.firstElementChild.replaceChildren(
        Object.assign(new Image(), {
          src: f ? photo(f) : glyph('snap'),
          alt: f ? f.caption : '相机',
          className: f ? '' : 'empty-shot',
        }),
      );
    };
  }
  let anim;
  function draw(frames, current, duration = 0) {
    cancelAnimationFrame(anim);
    const n = current?.beat || 0;
    svg.setAttribute(
      'aria-label',
      current ? current.caption : level.actors[0] + '在左，' + level.actors[1] + '在右',
    );
    dots.forEach((dot, i) => {
      dot.dataset.state = n === i + 1 ? 'here' : i < n ? 'past' : '';
      dot.classList.toggle('camera', !!frames[i]?.photo);
      if (review) {
        dot.disabled = !frames[i];
        dot.onclick = frames[i] ? () => review(frames[i]) : null;
      }
    });
    if (!current || !duration || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(current);
      update(frames, current);
      return;
    }
    const previous = frames[n - 2],
      start = performance.now();
    let shown = false;
    function tick(now) {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const release = previous ? 0.22 : 0;
      if (t < release) paint(previous, 1, 1 - t / release);
      else {
        const v = (t - release) / (1 - release);
        paint(current, v * v * (3 - 2 * v), 1 - (1 - v) ** 3);
      }
      if (!shown && (!current.photo || t >= (current.crossing ? 0.91 : 0.6))) {
        update(frames, current);
        shown = true;
      }
      if (t < 1) anim = requestAnimationFrame(tick);
    }
    tick(start);
  }
  draw([]);
  return {
    draw,
    illustrate(root, index) {
      if (!shadow || !level.model) return;
      const dummy = document.createElement('div');
      dummy.innerHTML = set;
      const pic = dummy.querySelector('svg');
      const freeze = players(pic);
      illustrateParts(
        level,
        root,
        index,
        (n) => {
          const actions = level.model.map((row) => row[n - 1]);
          freeze({ actions });
          return {
            src: image('0 50 640 300', pic.innerHTML),
            alt: actions.map((a, i) => level.actors[i] + names[a]).join('，'),
          };
        },
        enlarge,
      );
    },
    dispose() {
      cancelAnimationFrame(anim);
      host.replaceChildren();
    },
  };
}
