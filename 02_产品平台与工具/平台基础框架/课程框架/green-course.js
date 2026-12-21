import { installTaskPageStyles, renderTaskFrame, taskStartLabel } from './task-page.js';
import { createResponsiveCategories } from '../积木引擎/categories.js';
import { icon } from './lesson-shell.js';
import { statusIcons } from '../公共素材/状态图标/icons.js';
import rewardStar from '../公共素材/界面图标/reward-star.webp';
import stylesheet from './green-course.css';
import designStyles from '../设计系统/design-system.css';
import { installFeedback } from './feedback.js';

export function renderRewardStar() {
  return `<span class="reward-star" aria-hidden="true"><img src="${rewardStar}" alt="">${icon('star')}</span>`;
}

export function programLane(name, artwork, actor) {
  const lane = document.createElement('div');
  const image = Object.assign(document.createElement('img'), { src: artwork, alt: '' });
  const label = Object.assign(document.createElement('span'), { textContent: name });
  if (actor) lane.dataset.actor = actor;
  lane.append(image, label);
  return lane;
}

const statusValueParts = (value) => Array.isArray(value) ? value : [{ current: value }];
const statusPartText = (part) => typeof part === 'string' ? part : String(part.current);

export function stageStatusText(value) {
  return statusValueParts(value).map(statusPartText).join('');
}

export function renderStageStatus(host, { items, requiredBlocks, instruction }) {
  const rule = requiredBlocks && { id: 'required-blocks', label: '必用积木', symbol: 'blocks', value: [requiredBlocks] };
  const metrics = rule ? [...items, rule] : items;
  function listOf(entries, className) {
    const list = Object.assign(document.createElement('dl'), { className });
    for (const { id, label, value, symbol, complete, exceeded } of entries) {
      const item = Object.assign(document.createElement('div'), { className: 'stage-metric' });
      item.dataset.stageMetric = id;
      if (complete) item.dataset.state = 'complete';
      if (exceeded) item.dataset.state = 'exceeded';
      const title = document.createElement('dt');
      const picture = statusIcons[symbol];
      if (picture) {
        title.append(Object.assign(document.createElement('img'), {
          className: 'stage-status-icon', src: picture, alt: '', width: 18, height: 18,
        }));
      }
      title.append(document.createTextNode(label + '：'));
      const description = Object.assign(document.createElement('dd'), { className: 'stage-metric-value' });
      for (const part of statusValueParts(value)) {
        const text = statusPartText(part);
        description.append(typeof part === 'string' ? text : Object.assign(document.createElement('span'), {
          className: 'stage-metric-current', textContent: text,
        }));
      }
      item.append(title, description);
      list.append(item);
    }
    return list;
  }
  host.classList.add('stage-status-bar');
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', '舞台状态');
  host.hidden = !metrics.length && !instruction;
  host.replaceChildren();
  if (metrics.length) host.append(listOf(metrics, 'stage-metrics'));
  if (instruction) host.append(listOf([instruction], 'stage-metrics stage-instruction'));
}

export function applyGreenCourseTheme({ feedback = false } = {}) {
  document.body.classList.add('lesson-green', 'lesson-compact-editor');
  const sheet = document.createElement('style');
  sheet.textContent = stylesheet + '\n' + designStyles;
  if (feedback) installFeedback();
  document.head.append(sheet);
  installTaskPageStyles();
}

export function createGreenEditor() {
  const $ = (selector) => document.querySelector(selector);
  const button = $('#btnPalette');
  const palette = $('.palette-head');
  const title = Object.assign(document.createElement('div'), { className: 'palette-title' });
  palette.prepend(title);
  title.append(palette.querySelector('h2'), button);
  const categories = createResponsiveCategories(palette.querySelector('.filters'));
  button.setAttribute('aria-controls', categories.element.id);
  const subhead = Object.assign(document.createElement('div'), { className: 'editor-subhead' });
  const laneLabels = Object.assign(document.createElement('div'), { className: 'lane-labels' });
  laneLabels.setAttribute('aria-label', '角色泳道');
  subhead.append(categories.element, laneLabels);
  const canvas = $('.editor-canvas');
  const codePage = $('#codePage');
  const main = $('.code-main');
  const viewport = Object.assign(document.createElement('div'), { className: 'editor-viewport', id: 'programViewport' });
  const sheet = Object.assign(document.createElement('div'), { className: 'editor-sheet' });
  const footer = Object.assign(document.createElement('div'), { className: 'program-footer' });
  const laneScroll = Object.assign(document.createElement('div'), { className: 'lane-scroll', hidden: true });
  const track = Object.assign(document.createElement('div'), { className: 'lane-scroll-track', tabIndex: -1 });
  const thumb = Object.assign(document.createElement('div'), { className: 'lane-scroll-thumb' });
  track.setAttribute('role', 'scrollbar');
  track.setAttribute('aria-label', '泳道横向滚动');
  track.setAttribute('aria-controls', viewport.id);
  track.setAttribute('aria-orientation', 'horizontal');
  track.setAttribute('aria-valuemin', '0');
  track.append(thumb);
  const arrows = ['向左移动一个泳道', '向右移动一个泳道'].map((label, index) => {
    const arrow = Object.assign(document.createElement('button'), {
      className: 'lane-scroll-arrow', type: 'button', title: label, innerHTML: icon('chevron'),
    });
    arrow.setAttribute('aria-label', label);
    arrow.setAttribute('aria-controls', viewport.id);
    arrow.addEventListener('click', () => {
      const first = laneLabels.children[0]?.getBoundingClientRect();
      const next = laneLabels.children[1]?.getBoundingClientRect();
      if (!first || !next) return;
      // The outside inset is wider than the gap between two nameplates.
      const step = (first.right + next.left) / 2 - laneLabels.getBoundingClientRect().left;
      if (!step) return;
      const current = viewport.scrollLeft;
      const stop = index ? Math.floor((current + 1) / step) + 1 : Math.ceil((current - 1) / step) - 1;
      setScroll(stop * step);
    });
    return arrow;
  });
  laneScroll.append(arrows[0], track, arrows[1]);
  canvas.before(viewport, footer);
  footer.append(laneScroll, $('.runbar'));
  viewport.append(sheet);
  sheet.append(subhead, canvas);
  function setScroll(left) {
    viewport.scrollLeft = left;
    syncScrollPosition();
  }
  function syncScrollPosition() {
    const left = viewport.scrollLeft;
    const travel = viewport.scrollWidth - viewport.clientWidth;
    const thumbTravel = track.clientWidth - thumb.offsetWidth;
    thumb.style.left = (travel > 0 ? left / travel * thumbTravel : 0) + 'px';
    track.setAttribute('aria-valuenow', String(Math.round(left)));
    viewport.style.setProperty('--editor-scroll-x', left + 'px');
    arrows[0].disabled = left <= 1;
    arrows[1].disabled = left >= travel - 1;
  }
  viewport.addEventListener('scroll', syncScrollPosition, { passive: true });
  track.addEventListener('keydown', (event) => {
    const moves = { Home: 0, End: viewport.scrollWidth, ArrowLeft: viewport.scrollLeft - 24, ArrowRight: viewport.scrollLeft + 24 };
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    setScroll(moves[event.key]);
  });
  let grabX = 0;
  function dragThumb(event) {
    const offset = event.clientX - track.getBoundingClientRect().left - grabX;
    const available = track.clientWidth - thumb.offsetWidth;
    if (available > 0) setScroll(offset / available * (viewport.scrollWidth - viewport.clientWidth));
  }
  track.addEventListener('pointerdown', (event) => {
    if (!track.hasAttribute('data-scrollable') || event.button !== 0) return;
    grabX = event.target === thumb ? event.clientX - thumb.getBoundingClientRect().left : thumb.offsetWidth / 2;
    track.setPointerCapture(event.pointerId);
    dragThumb(event);
  });
  track.addEventListener('pointermove', (event) => {
    if (track.hasPointerCapture(event.pointerId)) dragThumb(event);
  });
  function syncLaneScroll() {
    const travel = viewport.scrollWidth - viewport.clientWidth;
    laneScroll.hidden = Number(codePage.dataset.lanes) < 2;
    main.toggleAttribute('data-lane-overflow', travel > 1);
    track.tabIndex = travel > 1 ? 0 : -1;
    track.toggleAttribute('data-scrollable', travel > 1);
    const width = track.clientWidth;
    thumb.style.width = Math.min(width, Math.max(18, width * viewport.clientWidth / Math.max(1, viewport.scrollWidth))) + 'px';
    track.setAttribute('aria-valuemax', String(Math.max(0, travel)));
    syncScrollPosition();
  }
  const measure = new ResizeObserver(syncLaneScroll);
  measure.observe(viewport);
  measure.observe(sheet);
  measure.observe(track);
  $('#btnTaskHelp').insertAdjacentHTML('afterbegin', icon('book'));

  return {
    button, categories, laneLabels,
    setPalette(workspace, open) {
      codePage.classList.toggle('palette-visible', open);
      main.classList.toggle('palette-closed', !open);
      const label = open ? '收起积木栏' : '展开积木栏';
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-expanded', String(open));
      button.title = label;
      button.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M9 4v16 M' +
        (open ? '16.5 9l-3 3 3 3' : '13.5 9l3 3-3 3') + '"/></svg>';
      if (!workspace) return;
      if (open) categories.select();
      else workspace.getToolbox().clearSelection();
    },
    alignPalette(open, width) {
      subhead.style.setProperty('--lane-left', open ? width + 'px' : 'var(--palette-rail)');
      if (open) categories.resize();
    },
    watchCanvas(resize) {
      const observer = new ResizeObserver(() => {
        main.style.setProperty('--program-footer-height', footer.offsetHeight + 'px');
        if (canvas.clientWidth && canvas.clientHeight) resize();
      });
      observer.observe(canvas);
      observer.observe(footer);
    },
    resetLaneScroll() { setScroll(0); },
    revealLaneBlock(block) {
      if (!main.hasAttribute('data-lane-overflow')) return;
      const area = viewport.getBoundingClientRect();
      const bounds = block.getBoundingClientRect();
      const left = categories.element.offsetWidth ? palette.getBoundingClientRect().right + 5 : area.left + 10;
      if (bounds.left < left) setScroll(viewport.scrollLeft + bounds.left - left);
      else if (bounds.right > area.right - 10) setScroll(viewport.scrollLeft + bounds.right - area.right + 10);
    },
  };
}

export function renderGreenTask(container, { title, story, goal, details = '', sections, codeHref }) {
  renderTaskFrame(container, {
    title: '',
    start: '<a class="button primary" id="startCode">' + taskStartLabel + '</a>',
    brief: '<p class="pilot-context task-story"></p><section class="pilot-instructions"><h2>任务说明</h2><p class="pilot-goal task-goal"></p></section>' +
      details + '<div class="task-board pilot-visual" id="taskStage"></div>',
    help: sections,
  });
  container.querySelector('#taskTitle').textContent = title;
  container.querySelector('.task-story').textContent = story ?? '';
  container.querySelector('.task-story').hidden = !story;
  container.querySelector('.task-goal').textContent = goal;
  container.querySelector('#startCode').href = codeHref;
}

export function renderGreenRouteMap(container, { title, levels, stars, image }) {
  container.innerHTML = '<section class="green-route" aria-labelledby="mapTitle"><header>' +
    '<h1 id="mapTitle" tabindex="-1"></h1><p>选择关卡</p></header><ol></ol></section>';
  container.querySelector('h1').textContent = title;
  const list = container.querySelector('ol');
  for (const level of levels) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'course-card green-stop';
    link.href = '#' + level.id;
    link.innerHTML = '<span class="green-stop-index"></span><img class="course-art" alt=""><strong></strong>' +
      '<span class="course-stars" role="img"></span>';
    link.querySelector('.green-stop-index').textContent = level.index;
    link.querySelector('img').src = image;
    link.querySelector('strong').textContent = level.title;
    const score = link.querySelector('.course-stars');
    score.classList.toggle('earned', stars(level.id) > 0);
    score.setAttribute('aria-label', '已获得 ' + stars(level.id) + ' 颗星，可获得 ' + level.stars + ' 颗星');
    score.innerHTML = icon('star').repeat(level.stars);
    item.append(link);
    list.append(item);
  }
}
