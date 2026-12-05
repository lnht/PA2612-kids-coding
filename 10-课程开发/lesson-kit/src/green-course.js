import { createResponsiveCategories } from './categories.js';
import { icon } from './lesson-shell.js';
import stylesheet from './green-course.css';

export function applyGreenCourseTheme() {
  document.body.classList.add('lesson-green', 'lesson-compact-editor');
  const sheet = document.createElement('style');
  sheet.textContent = stylesheet;
  document.head.append(sheet);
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
      const label = open ? '收起模块' : '展开模块';
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-expanded', String(open));
      button.title = label;
      button.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M9 4v16 M' +
        (open ? '16.5 9l-3 3 3 3' : '13.5 9l3 3-3 3') + '"/></svg>';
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
  container.innerHTML = '<aside class="task-brief" aria-labelledby="taskTitle"><p class="task-panel-title">本关任务</p>' +
    '<h1 id="taskTitle" tabindex="-1"></h1><p class="task-story"></p><p class="task-goal"></p>' +
    details + '<div class="task-board" id="taskStage"></div></aside>' +
    '<section class="task-design" aria-labelledby="designTitle"><h2 class="task-panel-title" id="designTitle">任务说明</h2>' +
    '<div class="task-reading" role="region" aria-labelledby="designTitle" tabindex="0">' + sections + '</div>' +
    '<footer class="task-footer"><a class="button primary" id="startCode">去编程 ' + icon('arrow') + '</a></footer></section>';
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
