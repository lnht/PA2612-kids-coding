// C09 art.postbot 与 art.lane：方形头、单臂、胸前小灯；格道 0–3 编号与“收件”粗框。
import { moduleIcon } from '../../../index.js';

const bot = '<rect x="7" y="7" width="18" height="15" rx="3" fill="#f4f1e6" stroke="#1d1d1b" stroke-width="2"/>' +
  '<path d="M13 7V4m6 3V4" stroke="#1d1d1b" stroke-width="2"/>' +
  '<circle cx="12" cy="14" r="1.8" fill="#1d1d1b"/><circle cx="20" cy="14" r="1.8" fill="#1d1d1b"/>' +
  '<path d="M14 18h4" stroke="#1d1d1b" stroke-width="1.6"/>' +
  '<path d="M25 19h3" stroke="#1d1d1b" stroke-width="2.4"/>';

export const robotArt = moduleIcon(bot + '<circle cx="16" cy="19.5" r="2" fill="#e0b24a" stroke="#1d1d1b" stroke-width="1.4"/>');
export const robotCarryingArt = moduleIcon(bot + '<circle cx="16" cy="19.5" r="2" fill="#f2c85c" stroke="#1d1d1b" stroke-width="1.4"/>' +
  '<rect x="25" y="14" width="6" height="7" rx="1" fill="#fff" stroke="#1d1d1b" stroke-width="1.4"/>');
export const mailArt = moduleIcon('<rect x="5" y="10" width="22" height="14" rx="2" fill="#fff" stroke="#1d1d1b" stroke-width="2"/>' +
  '<path d="m5 11 11 8 11-8" fill="none" stroke="#1d1d1b" stroke-width="1.8"/>');
export const mapArt = moduleIcon(bot + '<path d="M3 27h26" stroke="#1d1d1b" stroke-width="2"/>' +
  '<path d="M6 24h4v3H6zm8 0h4v3h-4zm8 0h4v3h-4z" fill="#fff" stroke="#1d1d1b" stroke-width="1.4"/>');

export const markerArt = {
  moon: moduleIcon('<path d="M22 6a10 10 0 1 0 5 17 12 12 0 0 1-5-17Z" fill="#f6e8b4" stroke="#1d1d1b" stroke-width="2"/>'),
};

export function renderLane(host, state, level, art = { robot: robotArt, carrying: robotCarryingArt, mail: mailArt }) {
  host.replaceChildren();
  const lane = document.createElement('ol');
  lane.className = 'post-lane';
  lane.setAttribute('aria-label', '格道');
  lane.style.setProperty('--cells', level.lane.end - level.lane.start + 1);
  for (let cell = level.lane.start; cell <= level.lane.end; cell++) {
    const item = document.createElement('li');
    item.className = 'post-cell';
    item.dataset.cell = String(cell);
    if (cell === level.reception) item.dataset.reception = state.delivered ? 'done' : 'waiting';
    if (cell === state.position) item.setAttribute('aria-current', 'step');
    const name = document.createElement('span');
    name.className = 'post-cell-name';
    name.textContent = cell === 0 ? '取件台' : cell === level.reception ? '收件' : '第 ' + cell + ' 格';
    if (cell === level.reception && level.id === 'moon-desk') {
      const moon = Object.assign(document.createElement('img'), { src: markerArt.moon, alt: '', className: 'post-cell-moon' });
      item.append(moon);
    }
    const picture = document.createElement('img');
    picture.alt = '';
    picture.className = 'post-cell-art';
    if (cell === state.position) {
      picture.src = state.carrying ? art.carrying : art.robot;
      picture.alt = state.carrying ? '拿着信的阿邮' : '阿邮';
    } else if (cell === 0 && state.onDesk) {
      picture.src = art.mail;
      picture.alt = '取件台上的信';
    } else if (cell !== 0 && state.delivered && cell === level.reception) {
      picture.src = art.mail;
      picture.alt = '已送到的信';
    }
    const number = document.createElement('span');
    number.className = 'post-cell-number';
    number.textContent = String(cell);
    if (picture.hasAttribute('src')) item.append(picture);
    item.append(name, number);
    lane.append(item);
  }
  const caption = document.createElement('p');
  caption.className = 'post-lane-caption';
  caption.textContent = `阿邮在第 ${state.position} 格 · 信${state.carrying ? '在手上' : state.delivered ? `已在第 ${level.reception} 格` : '在 0 格取件台'}`;
  host.append(lane, caption);
}
