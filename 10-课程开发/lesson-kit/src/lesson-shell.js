import platformHomeIcon from './home-icon.webp';
import { mountSoundToggle, winFeedback } from './feedback.js';

const learner = '学员';
const icons = {
  chevron: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  play: '<path d="m8 4 12 8-12 8Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M8 12l2 2 5-5m-7 8h7"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3z"/><path class="sound-waves" d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/><path class="sound-slash" d="m15 9 6 6m0-6-6 6"/>',
  book: '<path d="M12 6c-2-2-5-3-9-2v14c4-1 7 0 9 2 2-2 5-3 9-2V4c-4-1-7 0-9 2Zm0 0v14M6 8l3 1m6 0 3-1"/>',
  flag: '<path d="M5 21V4m0 1c4-3 8 3 14 0v10c-6 3-10-3-14 0"/>',
  ammo: '<path d="M5 19l7-7m-4 8 3-1 5-5m-8 1 1-3 5-5m0 0c2-2 4-3 7-3 0 3-1 5-3 7l-4 4-4-4 4-4Z"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m12 12 6-6"/>',
  target: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  pan: '<path d="M3 12h13v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Zm13 1 5-3M7 5v3m5-3v3"/>',
  plate: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>',
  star: '<path class="star-base" d="M11.1 3.6a1 1 0 0 1 1.8 0l2.3 4.7 5.2.8a1 1 0 0 1 .5 1.7l-3.8 3.6.9 5.2a1 1 0 0 1-1.5 1l-4.5-2.4-4.6 2.4a1 1 0 0 1-1.5-1l.9-5.2-3.8-3.6a1 1 0 0 1 .5-1.7l5.2-.8Z"/><path class="star-light" d="m11.8 6.2-1.9 3.7-3.9.6"/>',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

export function updateLessonStars(earned, available, total) {
  const levelStars = document.querySelector('#levelStars');
  if (levelStars) {
    levelStars.classList.toggle('earned', earned > 0);
    levelStars.setAttribute('aria-label', `本关已获得 ${earned} 颗星，可获得 ${available} 颗星`);
  }
  document.querySelector('#totalStars').setAttribute('aria-label', `累计获得 ${total} 颗星`);
  document.querySelector('#totalCount').textContent = total;
}

export function platformHomeHref(packaged) {
  if (!packaged) return null;
  const sharecode = location.protocol !== 'file:' && location.search.match(/[?&](sharecode=[^&]+)/)?.[1];
  return sharecode ? 'index.html?' + sharecode : 'index.html';
}

export function renderLessonTopbar(container, {
  title, mapHref = '#', homeHref = 'index.html', level, count, page, earned, total, onPage, onPicker,
  platformHref, brandWordmark, linkBrandToMap = false, compactPosition, renderStar = () => icon('star'), sound = false,
}) {
  const wordmark = level ? title : homeHref ? '← 课程主页' : title;
  const wordmarkHref = level ? mapHref : homeHref ?? mapHref;
  const position = level && (level.positionLabel ?? `第 ${level.index}/${count} 关`);
  const brandArt = brandWordmark && `<img src="${brandWordmark}" alt="${title}">` +
    (platformHref ? '<span class="topbar-divider" aria-hidden="true"></span>' : '');
  const brand = brandArt
    ? level && linkBrandToMap
      ? `<a class="wordmark course-brand" href="${mapHref}" aria-label="${title}，返回关卡地图">${brandArt}</a>`
      : `<span class="wordmark course-brand">${brandArt}</span>`
    : `<a class="wordmark" href="${wordmarkHref}" aria-label="${level || !homeHref ? '回到' + title + '关卡地图' : '返回课程主页'}">${wordmark}</a>`;
  container.innerHTML = `
    <div class="topbar-start">
      ${platformHref ? `<a class="platform-home" aria-label="返回教学平台首页"
        title="返回教学平台首页"><img src="${platformHomeIcon}" width="30" height="30" alt=""></a>` : ''}
      ${brand}
      ${level ? `<button type="button" class="quiet level-button" id="crumbBtn" aria-haspopup="dialog"
        aria-label="选关，${position}">
        <span>${position}</span>${compactPosition ? `<span class="compact-level" aria-hidden="true">${compactPosition}</span>` : ''}${icon('chevron')}
      </button>` : ''}
    </div>
    ${level ? `<nav class="lesson-nav" aria-label="关卡页面">${[['task', '任务'], ['code', '编程']].map(([id, label]) => `
      <button type="button" data-page="${id}" ${id === page ? 'aria-current="page"' : ''}>${label}${
        id === 'code' ? `<span class="level-stars" id="levelStars" role="img">${renderStar().repeat(level.stars)}</span>` : ''
      }</button>`).join('')}</nav>` : '<span></span>'}
    <div class="topbar-end">
      ${sound ? '<button type="button" class="quiet sound-toggle" data-sound-toggle aria-label="静音" aria-pressed="false">' +
        icon('sound') + '<span data-sound-text>音效</span></button>' : ''}
      <span class="total-stars" id="totalStars" role="img" title="累计获得的星星">${renderStar()}<span id="totalCount"></span></span>
      <button type="button" class="quiet learner-button" id="whoBtn" aria-haspopup="dialog" aria-label="家长菜单，${learner}">
        ${learner}${icon('chevron')}
      </button>
    </div>
  `;
  mountSoundToggle(container.querySelector('[data-sound-toggle]'));
  if (platformHref) container.querySelector('.platform-home').setAttribute('href', platformHref);
  updateLessonStars(earned, level?.stars, total);
  container.querySelector('#whoBtn').onclick = openParentMenu;
  if (!level) return;
  container.querySelector('#crumbBtn').onclick = onPicker;
  container.querySelector('.lesson-nav').onclick = (event) => {
    const button = event.target.closest('[data-page]');
    if (button && button.dataset.page !== page) onPage(button.dataset.page);
  };
}

export function renderLessonMap(container, { title, course, prompt, levels, recent, stars, image, renderStar = () => icon('star') }) {
  const done = levels.filter((level) => stars(level.id)).length;
  container.innerHTML = `<div class="map-intro">
    <div><p class="map-course">${course}</p><h1 id="mapTitle" tabindex="-1">${title}</h1><p>${prompt}</p></div>
    ${recent ? `<a class="button primary" href="#${recent.id}">回到第 ${recent.index} 关 ${icon('arrow')}</a>` : ''}
  </div>
  <div class="map-section-head"><h2>选一关</h2><span>已通过 ${done}/${levels.length} 关</span></div>
  <div class="course-grid">${levels.map((level) => {
    const earned = stars(level.id);
    return `<a class="course-card" href="#${level.id}"><span class="course-number">第 ${level.index} 关</span>
      <img src="${image(level)}" alt="" class="course-art">
      <strong>${level.title}</strong>
      <span class="course-stars${earned ? ' earned' : ''}" aria-label="已获得 ${earned} 颗星，可获得 ${level.stars} 颗星">${renderStar().repeat(level.stars)}</span></a>`;
  }).join('')}</div>`;
}

function flatPickerLevels({ levels, current, stars }) {
  const items = levels.map((level) => {
    const selected = level === current;
    const earned = stars(level.id);
    return `<button type="button" data-level="${level.id}" class="lv-item ${selected ? 'cur' : ''} ${earned ? 'done' : ''}"
      ${selected ? 'aria-current="true"' : ''}><strong>${level.positionLabel ?? level.index}</strong>
      <span class="lv-name">${level.title} · ${(earned ? '★' : '☆').repeat(level.stars)}</span></button>`;
  }).join('');
  return '<div class="lv-grid">' + items + '</div>';
}

export function openLessonPicker({
  levels, current, stars, mapHref = '#', onSelect, renderLevels = flatPickerLevels, dialogClass = '', focusCurrent = false,
}) {
  const dialog = modal({
    title: '选一关',
    body: renderLevels({ levels, current, stars }),
    actions: `<a href="${mapHref}" class="button">关卡地图</a>
      <button class="button primary"${focusCurrent ? '' : ' autofocus'}>返回本关</button>`,
    name: dialogClass,
  });
  if (focusCurrent) dialog.querySelector('[data-level][aria-current="true"]')?.focus();
  dialog.onclick = (event) => {
    const choice = event.target.closest('[data-level]');
    if (choice) {
      dialog.close();
      if (choice.dataset.level !== current.id) onSelect(choice.dataset.level);
    } else if (event.target.closest('a')) {
      dialog.close();
    }
  };
}

let dialogSequence = 0;

export function modal({ title, body = '', actions = '', name = '', beforeOpen }) {
  const card = document.createElement('dialog');
  const titleId = 'lesson-dialog-title-' + ++dialogSequence;
  card.className = name ? 'dialog ' + name : 'dialog';
  card.setAttribute('aria-labelledby', titleId);
  card.innerHTML = `<header class="dlg-header">
    <h2 class="dlg-title" id="${titleId}"></h2>
    <button type="button" class="dlg-close" aria-label="关闭弹窗">×</button>
  </header>
  <div class="dlg-content">${body}</div>
  <form method="dialog" class="dlg-actions">${actions}</form>`;
  card.querySelector('.dlg-title').textContent = title;
  card.querySelector('.dlg-close').onclick = () => card.close();
  document.body.append(card);
  card.addEventListener('close', () => card.remove(), { once: true });
  beforeOpen?.(card);
  card.showModal();
  return card;
}

export function openLessonWin(options) {
  const { stars, firstWin, text, dishName, hasNext, isCurrent, onNext } = options;
  if (!isCurrent()) return;
  const openDialog = document.querySelector('dialog[open]');
  if (openDialog) {
    openDialog.addEventListener('close', () => openLessonWin(options), { once: true });
    return;
  }
  const dialog = modal({
    title: '过关啦！',
    body: `<div class="win-stars" aria-hidden="true">${icon('star').repeat(stars)}</div>
      <p class="win-gain">${firstWin ? '获得' : '本关已获'} ${stars} 颗星</p>
      ${dishName ? '<p class="dish-name"></p>' : ''}
      <p class="dlg-text"></p>`,
    actions: `<button class="button" value="continue">继续本关</button>
      <button class="button primary" value="next" autofocus>${hasNext ? '下一关' : '返回地图'}</button>`,
    name: 'win-dialog',
  });
  if (dishName) dialog.querySelector('.dish-name').textContent = dishName;
  dialog.querySelector('.dlg-text').textContent = text;
  winFeedback(dialog);
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'next' && isCurrent()) onNext();
  }, { once: true });
}

export function openParentMenu() {
  modal({
    title: '家长 · ' + learner,
    body: `<div class="learner-options">
      <button type="button" class="quiet" disabled>学习记录（未开放）</button>
      <button type="button" class="quiet" disabled>设置（未开放）</button>
    </div>`,
    actions: '<button class="button primary" autofocus>关闭</button>',
  });
}
