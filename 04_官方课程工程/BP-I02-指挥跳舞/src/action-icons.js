import { image } from './art.js';

// One close-up per action. Leave space between the motion and the silhouette at 19px.
const ink = '#522239',
  gold = '#ffcf33',
  white = '#fffefa',
  red = '#ff5636';
const shape = (d, fill, edge = ink, width = 2.4) =>
  `<path d="${d}" fill="${fill}" stroke="${edge}" stroke-width="${width}"/>`;
const stroke = (d, color = white, width = 4) => shape(d, 'none', color, width);
const flip = (body) => `<g transform="translate(48) scale(-1 1)">${body}</g>`;
const at = (transform, body) => `<g transform="${transform}">${body}</g>`;
const shoe =
  shape('M3 1Q8 6 16 1L26 9Q42 9 42 20H2Z', red) +
  shape('M2 17H42V21Q42 24 38 24H6Q2 24 2 21Z', white) +
  stroke('M19 5L14 10M25 9L21 13', white, 3);
const step = shape('M3 6H26V1L45 11 26 21V16H3Z', gold) + at('translate(2 22)', shoe);
const leg = (d) => stroke(d, ink, 15) + stroke(d, '#ffdf71', 10);
const jump =
  leg('M12 8L12 16') +
  at('translate(3 9) rotate(12) scale(.71)', shoe) +
  shape('M26 14L36 1 47 14H41V28H31V14Z', gold) +
  stroke('M7 33V40M16 35V46M25 37V42');
const crouch =
  shape('M2 8L12 17 22 8H17V2H7V8Z', gold) +
  shape('M3 23Q5 20 11 20L34 12Q46 10 45 20L34 39H21L31 23 10 32Q2 34 3 23Z', '#ffdf71') +
  at('translate(16 30) scale(.69)', shoe);
const kick =
  leg('M8 34L27 20') +
  at('translate(19 25) rotate(-55) scale(.68)', shoe) +
  stroke('M17 43Q33 41 44 28') +
  stroke('M37 44L45 37', gold, 3);
const hand =
  shape('M2 37L4 26 11 16Q13 13 16 14L19 10Q23 8 23 14L20 25Q26 19 24 28L21 36 14 45Z', gold) +
  stroke('M17 15L12 25M20 24L16 30', '#b55820', 2.2);
const palm =
  shape(
    'M10 39L9 31Q2 23 6 14Q10 11 12 20L14 6Q16 2 20 6Q24 0 27 6Q32 4 33 10Q39 9 37 16L34 28Q33 35 26 39L25 46H10Z',
    gold,
  ) + stroke('M20 6L19 18M27 6L26 18M33 10L32 20M12 19Q19 21 16 28', '#bb5e1b', 2.2);
const glass =
  shape('M10 8H38Q38 18 28 24Q38 30 38 40H10Q10 30 20 24Q10 18 10 8Z', '#c6ffff') +
  shape('M15 13H33L24 23ZM13 39L24 29 35 39Z', '#ff9e00', 'none') +
  stroke('M24 21V28', '#ff9e00', 3) +
  shape('M8 2H40Q45 5 40 9H8Q3 5 8 2M8 39H40Q45 43 40 46H8Q3 43 8 39', gold);
const twist =
  shape('M15 2L41 8 33 21 35 38 6 32 15 17Z', red) +
  stroke('M15 17L33 21', gold, 5) +
  shape('M7 31L35 36 33 46 19 44 18 39 15 43 3 40Z', gold) +
  stroke('M6 20C-7 34 36 37 40 23', ink, 8) +
  stroke('M6 20C-7 34 36 37 40 23', white, 5) +
  shape('M30 22L46 15 45 32Z', white, 'none');
const pose =
  shape('M24 2L30 15 46 18 35 29 37 45 24 37 10 45 13 29 2 18 18 15Z', gold) +
  stroke('M15 21L21 20 24 14', white, 3.6) +
  stroke('M4 4L9 9M44 4L39 9');
const arrow = shape('M3 20Q8 6 30 9V2L46 14 30 25V18Q15 14 3 23Z', gold);
const moves = {
  swap: arrow + at('rotate(180 24 24)', arrow),
  highfive:
    at('translate(-1 9) scale(.6 .8)', palm) +
    flip(at('translate(-1 9) scale(.6 .8)', palm.replace(gold, '#9ef8ff'))) +
    stroke('M24 2V8M12 4L15 8M36 4L33 8'),
  snap:
    shape('M3 16Q3 12 8 12H14L18 5H30L34 12H41Q45 12 45 16V39Q45 43 41 43H7Q3 43 3 39Z', gold) +
    shape('M12 27a12 12 0 1 0 24 0a12 12 0 1 0 -24 0', '#204e78') +
    stroke('M19 26Q20 22 24 22') +
    stroke('M37 17H39', red, 4),
  left: flip(step),
  right: step,
  jump,
  crouch,
  kick,
  pose,
  twist,
  clap: hand + flip(hand) + stroke('M24 2V5M10 4L14 8M38 4L34 8'),
  wave: at('translate(7 -2) rotate(-32 20 26)', palm) + stroke('M3 19Q2 26 6 31M35 3Q43 5 46 12'),
  rest: glass,
};
export function glyph(key) {
  if (!Object.hasOwn(moves, key)) throw new Error('Unknown dance icon ' + key);
  return image('0 0 48 48', '<g stroke-linecap="round" stroke-linejoin="round">' + moves[key] + '</g>');
}
