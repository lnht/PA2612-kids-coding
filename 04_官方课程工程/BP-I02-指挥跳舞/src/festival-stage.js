import { illustrateParts } from './task-reader.js';
import { stage, pose, image } from './art.js';
import { glyph } from './action-icons.js';
import { opening, shutterIndex } from './festival.mjs';
import { initial, apply } from './world.mjs';
const $ = (el, q) => el.querySelector(q);
function renderer(svg, level) {
  const people = [...svg.querySelectorAll('[data-actor]')],
    labels = [...svg.querySelectorAll('[data-badge]')];
  const owl = $(svg, '[data-owl]');
  owl.setAttribute('transform', 'translate(46 153) scale(1.1)');
  svg.insertAdjacentHTML(
    'beforeend',
    `<g data-slap opacity="0" stroke="#ffe74f" stroke-width="6" stroke-linecap="round" fill="none">
 <path d="M-14 -12l-12 -13M0 -18v-18M14 -12l12 -13M-12 13l-7 9M12 13l7 9M0 16v15"/><circle r="9" fill="#fff3b7" stroke="#fff"/></g>
 <path data-glint opacity="0" transform="translate(46 175)" fill="#fff6a9" d="M0 -44L10 -10L42 0L10 10L0 44L-10 10L-42 0L-10 -10Z"/>`,
  );
  const spark = $(svg, '[data-slap]'),
    glint = $(svg, '[data-glint]');
  const x = (p) => 144 + 176 * p;
  return function paint(frame, t = 1, e = 1) {
    const { pos, from, actions, contact, crossing, photo } = frame || {
      pos: opening(level),
      from: opening(level),
      actions: people.map(() => 'rest'),
    };
    const center = (x(pos[0]) + x(pos[1])) / 2;
    spark.setAttribute('transform', 'translate(' + center + ' 231)');
    spark.setAttribute('opacity', contact ? Math.max(0, e * 5 - 4) : 0);
    glint.setAttribute('opacity', level.roles.includes('o') && photo ? Math.max(0, 1 - Math.abs(t - 0.63) * 3) : 0);
    const back = crossing ? pos.findIndex((p, i) => p < from[i]) : -1;
    if (back >= 0 && people[back].previousElementSibling?.hasAttribute('data-actor'))
      svg.insertBefore(people[back], $(svg, '[data-actor]'));
    const wide = back >= 0 && from[back] - pos[back] === 2;
    people.forEach((g, i) => {
      const moving = pos[i] !== from[i],
        arc = crossing && (moving || wide) ? Math.sin(t * Math.PI) : 0;
      const face = pos[i] < pos[1 - i] ? 1 : -1;
      const reach = actions[i] === 'highfive' ? e : 0;
      const foot = x(from[i]) + (pos[i] - from[i]) * 176 * t;
      let cx = foot + face * reach * (i === 0 ? 41 : 24);
      if (actions[i] === 'swap' && !moving) cx += e * (pos[i] === 0 ? 13 : -13);
      pose(g, moving ? (pos[i] < from[i] ? 'left' : 'right') : actions[i], cx, e, t);
      if (arc) {
        // Give each dancer a separate depth when both cross the centre mark.
        const lift = wide ? (!moving ? -73 : i === back ? -177 : 17) : i === back ? -142 : 16;
        const shrink = wide ? (!moving ? 0.43 : i === back ? 0.51 : 0.45) : i === back ? 0.31 : 0.07;
        const y = 290 + lift * arc;
        const scale = [0.99, 1.14, 1.19][i] * (1 - shrink * arc);
        g.setAttribute('transform', `translate(${cx} ${y}) scale(${scale})`);
      }
      if (reach) {
        const arm = $(g, '[data-arm="' + face + '"]');
        arm.setAttribute(
          'transform',
          `translate(${i === 0 ? 13 : 26} ${i === 0 ? -44 : -43}) rotate(${-24 - (i === 0 ? 94 : 86) * reach}) scale(1 ${1 + reach * (i === 0 ? 0.59 : 0.1)})`,
        );
      }
      labels[i].setAttribute('transform', 'translate(' + foot + ' 307)');
      labels[i].setAttribute('opacity', wide ? Math.max(0, 1 - 2.6 * arc) : 1 - arc * arc);
    });
  };
}
export function exampleFrames(l) {
  const s = initial(l);
  for (let k = 0; k < l.beats; k++)
    apply(
      s,
      l.model.map((lane) => lane[k]),
      [],
    );
  return s.frames;
}
function swapArrow(svg) {
  svg.insertAdjacentHTML('beforeend',
    '<g data-swap-arrow fill="none" stroke-linejoin="round" stroke-linecap="round" pointer-events="none">' +
    '<path stroke="#29204c" stroke-width="18"/><path stroke="#ffeb82" stroke-width="9"/></g>');
  const arrow = $(svg, '[data-swap-arrow]');
  const spots = [0, 1, 2];
  return function update(frame) {
    const pos = frame?.pos;
    arrow.setAttribute('visibility', frame?.crossing ? 'visible' : 'hidden');
    if (!frame?.crossing) return;
    const [a, b] = spots.filter(p => frame.from.indexOf(p) !== pos.indexOf(p)).map(p => 144 + p * 176);
    const d = 'M' + a + ' 53 Q' + (a+b)/2 + ' 7 ' + b + ' 53 M' + (a+12) + ' 30 L' + a +
      ' 53 l27 6 M' + (b-12) + ' 30 L' + b + ' 53 l-27 6';
    for (const path of arrow.children) path.setAttribute('d', d);
  };

}
export function mountFestival(host, l, review, zoom, fire, previewPlaces) {
  const roles = l.roles.filter((r) => r !== 'o'),
    art = stage(roles, l.actors, l.task.intro.includes('号位'));
  const examples = exampleFrames(l);
  host.innerHTML =
    '<div class="performance show-floor">' +
    art +
    '</div><div class="dance-goal show-line"></div><div class="beats show-dots"></div><div class="shots show-pictures"></div>';
  const svg = $(host, 'svg'),
    paint = renderer(svg, l),
    line = $(host, '.show-line'),
    dots = $(host, '.beats'),
    gallery = $(host, '.shots');
  svg.setAttribute('role', 'img');
  const pointSwap = previewPlaces ? swapArrow(svg) : null;
  const detached = document.createElement('div');
  detached.innerHTML = art;
  const clone = $(detached, 'svg'),
    freeze = renderer(clone, l);
  function snapshot(frame) {
    if (!frame.picture) {
      freeze(frame);
      frame.picture = image('0 50 640 300', clone.innerHTML);
    }
    return frame.picture;
  }
  const targetFrames = { 6: [2, 3], 8: [3, 5], 12: [3,8], 13: [6,7], 15: [9], 9: [3, 7], 10: [4, 8], 11: [6], 14: [4, 5], 16: [7, 12] }[l.number].map(
    (n) => examples[n - 1],
  );
  if (!l.targets.length) gallery.style.display = "none";
  const cards = l.targets.map((text, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.innerHTML = '<img><strong></strong>';
    const img = $(card, 'img');
    img.src = snapshot(targetFrames[i]);
    img.alt = text;
    card.onclick = () => zoom(img);
    gallery.append(card);
    return card;
  });
  const buttons = examples.map(({ beat }) => {
    const b = document.createElement(review ? 'button' : 'span');
    b.textContent = beat;
    b.setAttribute('aria-label', '第' + beat + '拍');
    dots.append(b);
    return b;
  });
  let camera;
  if (l.manual && review) {
    camera = document.createElement('button');
    camera.className = 'live-camera';
    camera.innerHTML = '<img alt="" src="' + glyph('snap') + '"><span>拍照</span>';
    camera.onclick = fire;
    gallery.append(camera);
  }
  function album(frames, s = {}, armed = false, cue = -1) {
    const f = frames.at(-1);
    if (camera) {
      camera.disabled = !armed;
      camera.classList.toggle('ready-now', armed && shutterIndex(l, f) >= 0);
      camera.classList.toggle('ready-next', armed && cue >= 0);
      $(camera, 'span').textContent =
        armed && shutterIndex(l, f) >= 0 ? '快拍！' : armed && cue >= 0 ? '准备拍' : '拍照';
    }
    cards.forEach((card, i) => {
      const taken = l.manual ? s.album?.[i] : frames.find((x) => x.shot === i);
      const miss =
        l.manual && s.miss && !taken && i === l.targets.findIndex((_, j) => !s.album?.[j]) ? s.miss : null;
      const shot = taken || miss;
      const wrong = shot && (shot.problem || miss);
      const img = $(card, 'img');
      if (card.displayed !== shot || !card.shown) {
        card.shown = true;
        card.displayed = shot;
        img.src = snapshot(shot || targetFrames[i]);
        img.alt = shot ? shot.caption : l.targets[i];
        // An automatic snapshot records the dance, not a verdict on that beat.
        const automatic = l.number === 14;
        card.dataset.state = shot ? (automatic ? 'snapshot' : wrong ? 'miss' : 'hit') : '';
        $(card, 'strong').textContent = shot
          ? (automatic ? '自动拍照' : wrong ? '再试试' : '✓') + ' · 第' + shot.beat + '拍'
          : l.targets[i];
        card.onclick = () => (shot && review ? review(shot) : zoom(img));
      }
    });
  }
  const label = document.createElement('span');
  line.append(label);
  let preview;
  const placeLabel = document.createElement('span');
  placeLabel.className = 'formation-caption';
  if (!review && l.task.intro.includes('号位')) $(host, '.performance').append(placeLabel);
  function illustrate(root, index) {
    if (placeLabel.isConnected) {
      if (l.swapRule) gallery.style.display = index <= 0 || (l.number === 16 && index === 2) ? 'none' : '';
      const n = l.task.parts[Math.max(index, 0)].beats[0].n;
      const pos = examples[n - 1].from;
      const caption = n === 1 ? '开场站位' : '示例 · 第' + n + '拍开始前';
      placeLabel.textContent = caption;
      preview = {
        from: pos,
        pos,
        actions: roles.map(() => 'rest'),
        caption: caption + '，' + pos.map((p, i) => l.actors[i] + '站' + (p + 1) + '号位').join('，'),
      };
      draw([]);
    }
    illustrateParts(
      l,
      root,
      index,
      (n) => ({ src: snapshot(examples[n - 1]), alt: examples[n - 1].caption }),
      zoom,
    );
  }
  let anim;
  function draw(frames, current, duration = 0) {
    cancelAnimationFrame(anim);
    placeLabel.hidden = !!current;
    const n = current?.beat || 0;
    const part = l.parts.find(([end]) => end >= Math.max(1, n));
    pointSwap?.(current);
    label.textContent = current?.before ? '第' + n + '拍开始前' : n ? part[1] : l.short;
    buttons.forEach((b, i) => {
      const f = frames.find((x) => x.beat === i + 1);
      b.dataset.state = n === i + 1 ? 'here' : f ? 'past' : '';
      b.classList.toggle('camera', !!f?.photo && l.number !== 14);
      if (review) {
        const canPreview = previewPlaces && !frames.length && (!current || current.before);
        b.disabled = !f && !canPreview;
        b.onclick = f ? () => review(f) : canPreview ? () => previewPlaces(i + 1) : null;
        if (previewPlaces) {
          const name = canPreview ? '看第' + (i+1) + '拍开始前的站位' : '回看第' + (i+1) + '拍';
          b.title = name;
          b.setAttribute('aria-label', name);
        }
      }
    });
    svg.setAttribute(
      'aria-label',
      current?.caption || preview?.caption || l.actors.slice(0, roles.length).join('、'),
    );
    if (!current || !duration || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      paint(current || preview);
      return;
    }
    const start = performance.now(),
      prior = frames.find((x) => x.beat === n - 1);
    function tick(now) {
      const t = Math.max(0, Math.min(1, (now - start) / duration)),
        release = prior ? 0.18 : 0;
      if (t < release) paint(prior, 1, 1 - t / release);
      else {
        const v = (t - release) / (1 - release);
        paint(current, v * v * (3 - 2 * v), 1 - (1 - v) ** 3);
      }
      if (t < 1) anim = requestAnimationFrame(tick);
    }
    tick(start);
  }
  draw([]);
  album([]);
  return {
    draw,
    illustrate,
    album,
    dispose() {
      cancelAnimationFrame(anim);
      host.replaceChildren();
    },
  };
}
