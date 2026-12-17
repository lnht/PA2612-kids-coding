import { illustrateParts } from './task-reader.js';
import { stage, pose, image } from './art.js';
import { signatures, names } from './world.mjs';
const positions = [144, 320, 496];
function setActors(root, roles, frame, phase = 1, energy = 1) {
  const [m, p, d] = root.querySelectorAll('[data-actor]');
  const { actions, pos, from } = frame || { actions: ['rest', 'rest', 'rest'], pos: 1, from: 1 };
  pose(m, actions[0], roles.length > 1 ? 144 : positions[from] + (pos - from) * 176 * phase, energy, phase);
  if (p) pose(p, actions[1], d ? 320 : 496, energy, phase);
  if (d) pose(d, actions[2], 496, energy, phase);
}
export function mountStage(host, level, review, enlarge) {
  const { roles } = level;
  const trio = roles.length === 3;
  const duo = roles.length === 2;
  host.innerHTML =
    '<div class="performance">' +
    stage(roles, level.actors, level.task.intro.includes('号位')) +
    '</div><div class="dance-goal">' +
    level.short +
    '</div><div class="beats"></div><div class="shots"></div>';
  const svg = host.querySelector('svg');
  svg.setAttribute('role', 'img');
  const beats = host.querySelector('.beats'),
    shots = host.querySelector('.shots');
  const targets = level.labels;
  const cards = level.photos.map((beat, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.disabled = true;
    b.innerHTML = '<span></span><strong></strong>';
    shots.append(b);
    return b;
  });
  const dots = Array.from({ length: level.beats }, (_, i) => {
    const el = document.createElement(review ? 'button' : 'span');
    if (review) {
      el.type = 'button';
      el.setAttribute('aria-label', '回看第' + (i + 1) + '拍');
    }
    el.textContent = i + 1;
    if (level.photos.includes(i + 1)) el.className = 'camera';
    beats.append(el);
    return el;
  });
  let anim = 0;
  function snapshot(frame) {
    setActors(svg, roles, frame);
    return image(trio ? '0 52 640 298' : '0 72 640 277', svg.innerHTML);
  }
  const sample = trio
    ? [['jump', 'rest', 'rest'], ['rest', 'jump', 'rest'], ['rest', 'rest', 'jump'], signatures]
    : duo
      ? [
          ['jump', 'jump'],
          ['jump', 'crouch'],
          ['crouch', 'jump'],
          ['pose', 'pose'],
        ]
      : [['clap'], ['jump'], ['pose']];
  const pictures = level.example
    ? []
    : sample.map((actions, i) => {
        const pos = [0, 2, 1, 1][i];
        return snapshot({ actions, pos, from: pos });
      });
  const hidden = image(
    '0 0 160 72',
    '<rect width="160" height="72" rx="10" fill="#303064"/><text x="80" y="54" text-anchor="middle" font-size="52" fill="#ffe68d" font-weight="900">?</text>',
  );
  function targetAt(frames, n) {
    // Reflect the child's first valid choice, never treat one sample as the only answer.
    if (level.demo) return hidden;
    const actions = level.example.map((lane) => lane[n - 1]);
    let pos = 1;
    if (['greeting', 'missing'].includes(level.id) && n !== level.beats) pos = frames[0]?.pos === 2 ? 2 : 0;
    if (level.id === 'greeting' && n === 2) {
      if (!frames.length || frames[0].pos === 1) return hidden;
      actions[0] = pos === 2 ? 'wave' : 'clap';
    }
    if (level.id === 'mixup') pos = n === 2 ? 0 : n === 5 ? 2 : 1;
    if (level.id === 'encore') {
      const side = frames[1]?.pos === 2 ? 2 : 0;
      pos = n === 3 ? side : n === 6 ? 2 - side : 1;
      const pick = frames[0]?.actions[0];
      if ((n === 1 || n === 6) && signatures.includes(pick)) actions[0] = pick;
    }
    if (level.id === 'greet' && frames[1]?.actions[0] === 'rest') actions.reverse();
    return snapshot({ actions, pos, from: pos });
  }
  function draw(frames, current, animate = 0, goalsOnly = false) {
    cancelAnimationFrame(anim);
    const beat = current?.beat || 0;
    dots.forEach((dot, i) => {
      dot.dataset.state = i + 1 === beat ? 'here' : i < beat ? 'past' : '';
      if (review) {
        dot.disabled = !frames[i];
        dot.onclick = frames[i] ? () => review(frames[i]) : null;
      }
    });
    svg.setAttribute(
      'aria-label',
      current
        ? '第' + beat + '拍 ' + current.caption
        : trio
          ? '从1号位到3号位依次是' + level.actors.join('、')
          : duo
            ? level.actors[0] + '在左，' + level.actors[1] + '在右'
            : level.actors[0] + '站在2号位',
    );
    level.photos.forEach((n, i) => {
      const b = cards[i],
        frame = goalsOnly ? null : frames[n - 1];
      // Goal cards have no assigned order. A captured right-first shot leaves the left goal visible.
      const swap =
        !level.example &&
        (duo ? frames[1]?.actions[0] === 'crouch' && (i === 1 || i === 2) : frames[1]?.pos === 2 && i < 2);
      const sampleIndex = trio
        ? frames[1]?.actions[2] === 'jump' && i < 3
          ? 2 - i
          : i
        : swap
          ? (duo ? 3 : 1) - i
          : i;
      const label = frame
        ? '第' + n + '拍 ' + (frame.problem ? '再看看' : '✓')
        : duo || trio
          ? targets[i]
          : targets[sampleIndex];
      b.lastElementChild.textContent = label;
      b.dataset.state = frame ? (frame.problem ? 'miss' : 'hit') : '';
      b.disabled = !frame || !review;
      b.setAttribute('aria-label', frame ? '回看第' + n + '拍，' + frame.caption : label);
      b.onclick = () => review?.(frame);
      if (!frame || frame !== b._frame) {
        b.firstElementChild.replaceChildren(
          Object.assign(new Image(), {
            src: frame
              ? snapshot(frame)
              : (trio || (duo && i === 0)) && frames[n - 1] && !frames[n - 1].problem
                ? snapshot(frames[n - 1])
                : level.example
                  ? targetAt(frames, n)
                  : pictures[sampleIndex],
            alt: level.demo && !frame ? level.short + '，第' + n + '拍' : '',
          }),
        );
        b._frame = frame;
      }
    });
    setActors(svg, roles, current);
    if (current?.photo && animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cards[level.photos.indexOf(beat)].animate([{ transform: 'scale(.88)' }, { transform: 'scale(1)' }], {
        duration: 280,
      });
    }
    if (!current || !animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Leave the peak pose visible until the next beat. Repeated equal actions still get a fresh takeoff.
    const start = performance.now();
    function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / animate));
      const previous = frames[current.beat - 2];
      // Release the last held pose before pushing off for the next beat.
      const release = previous ? 0.31 : 0;
      if (t < release) {
        setActors(svg, roles, previous, 1, 1 - (t / release) ** 2);
      } else {
        const v = (t - release) / (1 - release);
        setActors(svg, roles, current, v * v * (3 - 2 * v), 1 - (1 - v) ** 2);
      }
      if (t < 1) anim = requestAnimationFrame(tick);
    }
    tick(start);
  }
  draw([]);
  return {
    draw,
    illustrate(root, index) {
      if (!['wave', 'missing'].includes(level.id)) return;
      const pic = svg.cloneNode(true);
      // Use a legal sample only in the help panel. Never reveal the observation exercises.
      const rows = trio
        ? [['clap', 'clap', 'clap'], ...sample, ['pose', 'pose', 'pose']]
        : level.example[0].map((k) => [k]);
      illustrateParts(
        level,
        root,
        index,
        (n) => {
          const actions = rows[n - 1],
            pos = n <= 3 ? 0 : 1;
          setActors(pic, roles, { actions, from: pos, pos });
          return {
            src: image('0 50 640 300', pic.innerHTML),
            alt: actions.map((a, i) => level.actors[i] + names[a]).join('，'),
          };
        },
        enlarge,
      );
    },
    showDemo(action, beat) {
      draw([], { beat, actions: [action], from: 1, pos: 1, caption: '原舞' }, 375, true);
      svg.setAttribute('aria-label', '原舞第' + beat + '拍');
    },
    dispose: () => {
      cancelAnimationFrame(anim);
      host.replaceChildren();
    },
  };
}
