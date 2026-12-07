import { installTaskPageStyles, renderTaskFrame, taskStartLabel } from './task-page.js';
import { createResponsiveCategories } from './categories.js';
import { icon } from './lesson-shell.js';
import rewardStar from './reward-star.webp';
import stylesheet from './green-course.css';

export function renderRewardStar() {
  return `<span class="reward-star" aria-hidden="true"><img src="${rewardStar}" alt="">${icon('star')}</span>`;
}

export function applyGreenCourseTheme() {
  document.body.classList.add('lesson-green', 'lesson-compact-editor');
  const sheet = document.createElement('style');
  sheet.textContent = stylesheet;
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
  $('.editor-canvas').before(subhead);
  $('#btnTaskHelp').insertAdjacentHTML('afterbegin', icon('book'));

  return {
    button, categories, laneLabels,
    setPalette(workspace, open) {
      $('#codePage').classList.toggle('palette-visible', open);
      $('.code-main').classList.toggle('palette-closed', !open);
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
