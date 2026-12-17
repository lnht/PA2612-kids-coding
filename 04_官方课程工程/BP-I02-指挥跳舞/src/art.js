// Original vector artwork. Local coordinates: feet at y=0, actors share the same baseline.
const oval = (x, y, w, h, c) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`;
const path = (d, c, stroke = 'none', w = 1) =>
  `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const twice = (fn) => [-1, 1].map((i) => `<g transform="scale(${i} 1)">${fn(i)}</g>`).join('');
const gold = '#ffe89d',
  milk = '#fff6dd',
  ink = '#37203a';
const wrap = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;
export const image = (box, body) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(wrap(box, body));
function gradient(id, colors, radial = false) {
  const tag = radial ? 'radialGradient' : 'linearGradient';
  return (
    `<${tag} id="${id}" ${radial ? 'cx=".4" cy=".25" r=".8"' : 'x2="0" y2="1"'}>` +
    colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('') +
    `</${tag}>`
  );
}
const star = path('M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9', gold);
export const paints =
  gradient('fur', ['#fff1ca', '#ecb477', '#bf7043'], true) +
  gradient('whiteFur', ['#fffefa', '#fffcf1', '#d5d8e2'], true) +
  gradient('nightFur', ['#464664', '#29283e', '#17162a'], true) +
  gradient('puppy', ['#fff1ad', '#ffbd5a', '#e8842e'], true) +
  gradient('floppy', ['#cf7336', '#a44827', '#763023'], true) +
  gradient('jacket', ['#68dbff', '#288ade', '#155392']) +
  gradient('scarf', ['#ff9954', '#ee4c32', '#b52525']) +
  gradient('mint', ['#8aeaca', '#23bb9d', '#0c765f']);
const dark = 'url(#nightFur)',
  snow = 'url(#whiteFur)',
  tan = 'url(#fur)';
function eye(x, y, r = 1) {
  return (
    `<g transform="translate(${x} ${y}) scale(${r})">` +
    oval(0, 0, 7.3, 9.5, '#fffaf1') +
    oval(0, 0, 6.4, 8.9, ink) +
    oval(0, 4, 4, 3, '#814442') +
    oval(-1.7, -3, 2.6, 2.8, 'white') +
    oval(2, 2, 1.25, 1.25, '#ffd7aa') +
    '</g>'
  );
}
function smile(y, dog = false) {
  return (
    `<g transform="translate(0 ${y})">` +
    path('M-8 5 Q0 7 8 5 Q5 16 0 16 Q-6 16 -8 5', ink) +
    oval(0, 13, 3.6, 2.3, '#ff8586') +
    oval(0, 0, dog ? 8 : 5.8, dog ? 5.6 : 4.4, ink) +
    oval(-2, -1.4, 2.2, 1.1, '#baa2a1') +
    '</g>'
  );
}
function head(panda = false) {
  if (panda)
    return (
      twice(() => oval(35, -28, 16, 16, dark) + oval(35, -28, 10, 10, '#50465b')) +
      path('M-49 2 Q-47 -37 0 -37 Q47 -37 49 2 Q53 36 0 36 Q-53 36 -49 2', snow) +
      twice(
        () =>
          `<g transform="translate(20 0) rotate(-34)">` +
          oval(0, 0, 12.5, 16, dark) +
          '</g>' +
          eye(18, 0, 0.91) +
          oval(33, 13, 7.7, 3.3, '#ffaea3'),
      ) +
      oval(0, 15, 16, 11, '#fffdf3') +
      smile(9)
    );
  return (
    twice(
      () =>
        oval(32, -22, 22, 22, tan) + oval(33, -22, 16.5, 16, '#eb8b72') + oval(33, -20, 13, 13, '#ffb49b'),
    ) +
    path('M-37 1 Q-36 -32 0 -32 Q36 -32 37 1 Q40 28 0 31 Q-40 28 -37 1', tan) +
    path('M-12 -27 Q-15 -36 -21 -37 Q-12 -42 -2 -34 Q1 -41 8 -42 L7 -31 Q12 -35 16 -33 L12 -26', tan) +
    oval(0, 15, 18, 12, milk) +
    twice(
      () =>
        eye(15, 0) +
        oval(26, 11, 6, 3, '#f28a73') +
        path('M29 11 l16 -4 M29 15 l15 4', 'none', '#7e3928', 1.35),
    ) +
    smile(8)
  );
}
function dogHead() {
  return (
    twice(() => path('M23 -26 Q42 -43 53 -16 Q68 16 50 20 Q31 25 26 -10', 'url(#floppy)')) +
    path('M-39 0 Q-39 -38 0 -38 Q39 -38 39 0 Q43 34 0 34 Q-43 34 -39 0', 'url(#puppy)') +
    path('M-15 -36 Q0 -40 15 -36 Q3 -27 5 -14 L13 9 H-13 L-5 -14 Q-2 -26 -15 -36', milk) +
    oval(0, 15, 23, 15, milk) +
    twice(() => eye(17, 0, 0.96) + oval(29, 12, 6, 3, '#f48e63')) +
    smile(9, true)
  );
}
// All measurements refer to the same floor. A crouch lowers the torso without squashing the head.
const cast = {
  m: {
    scale: 0.99,
    headY: -84,
    headSize: 0.96,
    shoulder: 13,
    hip: 8,
    leg: 8,
    paw: 5,
    arm: 8,
    reach: 22,
    coat: tan,
  },
  p: {
    scale: 1.14,
    headY: -93,
    headSize: 1.02,
    shoulder: 26,
    hip: 16,
    leg: 16,
    paw: 8,
    arm: 15,
    reach: 26,
    coat: dark,
  },
  d: {
    scale: 1.19,
    headY: -101,
    headSize: 1,
    shoulder: 18,
    hip: 11,
    leg: 10,
    paw: 6,
    arm: 10,
    reach: 27,
    coat: 'url(#puppy)',
  },
};
function costume(who) {
  if (who === 'p')
    return (
      oval(0, -40, 36, 32, dark) +
      oval(0, -34, 32, 25, snow) +
      path('M-29 -57 Q0 -47 29 -57 L23 -48 L5 -35 L-23 -47Z', 'url(#scarf)') +
      path('M14 -48 Q32 -52 37 -40 L22 -41 L28 -30 Q17 -32 14 -48', '#f54636') +
      oval(0, -47, 5, 5, '#ffdc66')
    );
  if (who === 'd')
    return (
      path('M-17 -74 H17 L22 -25 Q0 -19 -22 -25Z', 'url(#mint)') +
      path('M-19 -32H19 M-20 -39H20', 'none', milk, 3) +
      path('M-14 -65 Q0 -48 14 -65', 'none', '#ffeb83', 4)
    );
  return (
    path('M-12 -54 H12 L13 -23 Q0 -18 -13 -23Z', 'url(#jacket)') +
    path('M-12 -25 H12', 'none', '#7cdeff', 3) +
    path('M-15 -53 Q0 -42 15 -53 L14 -46 Q0 -36 -14 -46Z', '#ffc44e') +
    '<g transform="translate(0 -34) scale(.65)">' +
    star +
    '</g>'
  );
}
// A vertical SVG stroke has no bounding-box width for a gradient. Use a filled capsule.
function limb(x, y, w, h, color) {
  return `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="${color}"/>`;
}
function dancer(who) {
  const a = cast[who],
    panda = who === 'p',
    dog = who === 'd';
  const tail = panda
    ? ''
    : dog
      ? path('M8 -31 Q53 -17 44 -46 Q45 -59 57 -51 Q73 -7 9 -20', 'url(#puppy)') +
        path('M44 -42 Q41 -58 57 -51 L59 -42 Q50 -39 44 -42', milk)
      : path('M-5 -23 Q-41 3 -52 -21 Q-59 -45 -44 -37', 'none', '#ef9577', 4);
  const legs = twice(
    (i) =>
      `<g data-leg="${i}">` +
      limb(a.hip, -30, a.leg, 27, a.coat) +
      oval(a.hip + 2, -6, panda ? 14 : 9, 6, panda ? dark : '#283558') +
      (panda
        ? ''
        : oval(a.hip + 2, -8, 9, 5, dog ? '#12957f' : '#247bc5') +
          path(`M${a.hip - 3} -8h6`, 'none', milk, 2)) +
      '</g>',
  );
  const arms = twice(
    (i) =>
      `<g data-arm="${i}">` +
      limb(0, -a.arm / 2, a.arm, a.reach + a.arm, a.coat) +
      (panda ? '' : oval(0, 4, dog ? 7 : 6, 8, dog ? '#18ac89' : '#298de8')) +
      oval(0, a.reach, a.paw, a.paw + 1, panda ? dark : milk) +
      '</g>',
  );
  return (
    `<g data-actor="${who}">` +
    '<g data-spark opacity="0">' +
    oval(0, -2, 57, 11, '#ffe880') +
    oval(0, -2, 50, 8, '#ffbd42') +
    twice(() => '<g transform="translate(46 -20) scale(.8)">' + star + '</g>') +
    '</g>' +
    oval(0, -1, 36, 6, '#59202966') +
    '<g data-body>' +
    tail +
    legs +
    '<g data-torso>' +
    costume(who) +
    '<g data-head>' +
    (dog ? dogHead() : head(panda)) +
    '</g>' +
    arms +
    '</g>' +
    '<g data-accent fill="none" stroke="#fff5ad" stroke-width="4" stroke-linecap="round"></g>' +
    '</g></g>'
  );
}
export function pose(g, act, x, energy = 1, phase = 1) {
  const who = g.dataset.actor,
    a = cast[who];
  const moving = act === 'left' || act === 'right',
    leap = act === 'jump',
    clap = act === 'clap';
  // Motion passes through a readable silhouette before the held photo.
  const twist = act === 'twist' ? energy * Math.cos((1 - phase) * Math.PI * 2) : 0;
  const kick = act === 'kick' ? energy : 0;
  const wave = act === 'wave' ? energy : 0;
  const crouch = act === 'crouch' ? energy : 0;
  const lift = leap ? energy * (who === 'm' ? 58 : 46) : moving ? 9 * Math.sin(Math.PI * phase) : 0;
  const swing = moving ? Math.sin(phase * 2 * Math.PI) * (act === 'left' ? -1 : 1) : 0;
  g.setAttribute('transform', `translate(${x} 290) scale(${a.scale})`);
  g.querySelector('[data-spark]').setAttribute('opacity', leap ? energy : 0);
  g.querySelector(':scope > ellipse').setAttribute('rx', (who === 'p' ? 40 : 30) - lift * 0.22);
  g.querySelector('[data-body]').setAttribute('transform', `translate(0 ${-lift})`);
  const torso = g.querySelector('[data-torso]');
  torso.setAttribute(
    'transform',
    `translate(${-9 * twist} ${(who === 'p' ? 12 : 18) * crouch}) rotate(${24 * twist - 12 * kick - 6 * wave} 0 -24)`,
  );
  const accent = g.querySelector('[data-accent]');
  const strokes = {
    twist: 'M-42 -38 Q-66 -21 -28 -16 M23 -35 Q55 -38 37 -22',
    kick: 'M33 -7 Q51 -11 53 -26 M54 -8 L60 -15',
    wave: 'M55 -70 Q68 -82 65 -97 M60 -67 Q77 -77 75 -91',
  };
  if (accent.dataset.move !== act) {
    accent.dataset.move = act;
    accent.innerHTML = strokes[act] ? '<path d="' + strokes[act] + '"/>' : '';
  }
  accent.setAttribute('opacity', energy);
  g.querySelector('[data-head]').setAttribute(
    'transform',
    `translate(0 ${a.headY + 3 * crouch}) rotate(${act === 'pose' ? -9 * energy : 5 * swing - 11 * twist + 9 * wave}) scale(${a.headSize})`,
  );
  for (const part of g.querySelectorAll('[data-arm],[data-leg]')) {
    const i = Number(part.dataset.arm || part.dataset.leg);
    if (part.dataset.leg) {
      part.setAttribute(
        'transform',
        `translate(${5 * crouch} 0) scale(1 ${1 - 0.44 * crouch}) rotate(${-18 * leap * energy - 22 * i * swing - (i === 1 ? 96 : 10) * kick - 14 * i * twist} ${a.hip} -26)`,
      );
    } else {
      const angle =
        {
          jump: -136,
          twist: i === 1 ? -55 : -107,
          kick: i === 1 ? -71 : -104,
          wave: i === 1 ? -128 + 20 * Math.sin(phase * 4 * Math.PI) : -15,
          pose: i === 1 ? -147 : -85,
          clap: (Math.asin((a.shoulder - a.paw * 0.63) / a.reach) * 180) / Math.PI,
          crouch: -78,
        }[act] ?? -26 + i * swing * 48;
      const y = who === 'm' ? -44 : who === 'p' ? -43 : -57;
      part.setAttribute(
        'transform',
        `translate(${a.shoulder} ${y - (clap ? 9 * energy : 0)}) rotate(${-24 + (angle + 24) * energy}) scale(1 ${1 + (i === 1 ? wave * 0.6 : 0)})`,
      );
    }
  }
}
const lamp = gradient('glow', ['#fff9bdff', '#ffe77c33', '#ffbf5500'], true);
function forest() {
  let scene =
    gradient('sky', ['#141948', '#464998', '#eb8683']) +
    gradient('wood', ['#ffdb89', '#f59657', '#bf573d']) +
    lamp +
    '<rect width="640" height="350" fill="url(#sky)"/>';
  for (let i = 1; i < 60; i++)
    scene += `<g transform="translate(${(i * 137) % 640} ${(i * i * 19) % 195}) scale(${0.18 + (i % 4) * 0.11})">${star}</g>`;
  scene += oval(454, 88, 24, 24, '#ffe8a5') + oval(462, 79, 23, 22, '#434892');
  for (let i = 0; i < 30; i++) {
    let x = i * 24,
      y = 125 + Math.sin(i * 7) * 35;
    scene += path(
      `M${x} ${y} l-26 54 11 -4 -32 56 14 -3 -32 57 h130 l-31 -57 15 3 -32 -56 11 4Z`,
      i % 2 ? '#34457a' : '#233d69',
    );
  }
  scene +=
    `<g transform="translate(320 0)">` +
    twice(
      () =>
        path('M320 0 H248 Q331 116 224 252 H320Z', '#301f47') +
        path('M320 35 Q291 85 212 34 L223 48 Q295 85 284 152 L320 210Z', '#4b3254') +
        Array.from({ length: 21 }, (_, i) =>
          oval(300 - i * 11, Math.sin(i * 1.6) * 20, 55, 35, i % 2 ? '#14716e' : '#0f555d'),
        ).join('') +
        Array.from({ length: 18 }, (_, i) =>
          oval(320 - i * 12, 235 + Math.sin(i * 7) * 10, 33, 26, i % 3 ? '#10555e' : '#1a7971'),
        ).join(''),
    ) +
    '</g>';
  for (const [a, b, off] of [
    [-8, 322, 5],
    [322, 650, 5],
  ]) {
    scene += path(`M${a} ${off} Q${(a + b) / 2} 127 ${b} ${off}`, 'none', '#572944', 3);
    for (let i = 0; i <= 9; i++) {
      const t = i / 9,
        x = a + (b - a) * t,
        y = off + 244 * t * (1 - t);
      scene +=
        oval(x, y + 10, 23, 23, 'url(#glow)') +
        oval(x, y + 8, 5.5, 8, '#ffca40') +
        oval(x - 1, y + 7, 4, 6, '#fff5af');
    }
  }
  scene +=
    oval(320, 324, 373, 84, '#9d3434') +
    oval(320, 310, 376, 76, 'url(#wood)') +
    path(
      'M0 267 Q320 229 640 267 M0 299 Q320 273 640 299 M0 340 Q320 316 640 340 M154 242 L70 350 M321 237 V350 M488 242 L570 350',
      'none',
      '#a0412944',
      2,
    );
  for (const x of [144, 320, 496]) {
    scene +=
      path(`M${x - 14} 26 H${x + 14} L${x + 90} 285 H${x - 90}Z`, '#ffeb961b') +
      oval(x, 286, 90, 15, '#fff5ae88') +
      oval(x, 286, 75, 11, '#fff9b575');
  }
  return scene;
}
const owl =
  oval(0, 0, 30, 31, '#873c34') +
  twice(() => path('M3 -23 L26 -35 L26 -11Z', '#873c34') + oval(11, -7, 13, 14, milk) + eye(10, -6, 0.82)) +
  path('M-5 0H5L0 7Z', '#ffaa23') +
  '<rect x="-21" y="9" width="42" height="24" rx="6" fill="#24304b"/>' +
  oval(0, 20, 11, 11, '#b0dee9') +
  oval(0, 20, 8, 8, ink) +
  oval(-3, 17, 3, 3, 'white') +
  path('M-20 -29 L-13 -44 H14 L21 -29Z', '#285371') +
  path('M-25 -28H25', 'none', '#1b3047', 5);
export const photographer = image('-44 -50 88 88', paints + owl);
const backdrop = forest() + '<g data-owl transform="translate(47 184)">' + owl + '</g>';
export function stage(roles, actors, numbered = false) {
  return wrap(
    '0 0 640 350',
    paints +
      backdrop +
      roles.map(dancer).join('') +
      (numbered && roles.length > 1
        ? [144, 320, 496]
            .map(
              (x, i) =>
                `<g data-place="${i + 1}" transform="translate(${x - 77} 324)"><circle r="17" fill="#ffedab" stroke="#824317" stroke-width="2"/><text y="9" text-anchor="middle" font-size="26" font-weight="bold" fill="#522711">${i + 1}</text></g>`,
            )
            .join('')
        : '') +
      (roles.length === 1
        ? !numbered
          ? [[320, actors[0]]]
          : [
              [144, '1号位'],
              [320, '2号位'],
              [496, '3号位'],
            ]
        : roles.map((role, i) => [roles.length === 2 ? [144, 496][i] : [144, 320, 496][i], actors[i]])
      )
        .map(
          ([x, text]) =>
            `<g data-badge transform="translate(${x} 307)"><rect width="114" height="34" x="-57" rx="17" fill="#713634"/><text y="25" text-anchor="middle" fill="#fff9d6" font-size="23" font-weight="bold">${text}</text></g>`,
        )
        .join(''),
  );
}
export const face = (p) => image('-58 -50 116 92', paints + head(p));
export const portraits = [face(false), face(true), image('-61 -50 122 92', paints + dogHead())];

// Use the same costumes and names on the map and the stage.
export function castPhoto(actors) {
  const sheet = document.createElement('div');
  const roles = Object.keys(cast);
  sheet.innerHTML = wrap('0 0 640 350', paints + backdrop + roles.map(dancer).join(''));
  const svg = sheet.querySelector('svg');
  for (const [i, role] of roles.entries()) {
    const x = [144, 320, 496][i];
    pose(svg.querySelector('[data-actor="' + role + '"]'), 'rest', x);
    svg.insertAdjacentHTML(
      'beforeend',
      `<g transform="translate(${x} 307)"><rect width="114" height="34" x="-57" rx="17" fill="#713634"/><text y="25" text-anchor="middle" fill="#fff9d6" font-size="23" font-weight="bold">${actors[i]}</text></g>`,
    );
  }
  return image('0 0 640 350', svg.innerHTML);
}
