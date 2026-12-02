import { icon } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/lesson-shell.js';

const teaching = (level) => level.teaching.map(([title, description], index) =>
  '<article class="concept-card"><h3>' + title + '</h3><p>' + description +
  '</p><figure class="concept-figure"><div class="concept-preview" data-teaching="' + index +
  '" aria-hidden="true" inert></div></figure></article>'
).join('');

export const codeLink = (level) => '#' + level.id + '/code';

export function renderTask(container, level) {
  container.innerHTML = '<aside class="task-brief"><h1 id="taskTitle" tabindex="-1">' + level.title +
    '</h1><p>' + level.story + '<br>' + level.goal + '</p><div class="task-board" id="taskStage"></div></aside>' +
    '<section class="task-design" aria-labelledby="designTitle"><h2 id="designTitle">这关怎么合作</h2><div class="teach-grid">' + teaching(level) +
    '</div><div class="design-footer"><details class="reference"><summary>看参考做法</summary><ol>' +
    level.hints.map((hint) => '<li>' + hint + '</li>').join('') + '</ol></details>' +
    '<a class="button primary" id="startCode" href="' + codeLink(level) + '">去编程 ' + icon('arrow') + '</a></div>' +
    '<details class="reference"><summary>查看棋盘规则</summary><p>用「向上」「向下」「向左」「向右」选方向并填格数。坦克移动后朝着刚才走的方向。可以经过友军格，落点必须空着。</p>' +
    '<p>炮弹只打坦克正前方相邻一格的敌方坦克。红队玩具全部清除后，士兵到达旗台并夺旗。</p>' +
    (level.id === 'hill' ? '<p>坦克靠近后才可用条件查看问号格。丘脊挡炮弹，导弹可以命中棋盘上任一已识别的敌人。</p>' : '') +
    '</details></section>';
}

export function fillHelp(container, level) {
  container.innerHTML = '<h2 class="dlg-title" id="mission-help-title">' + level.title + '</h2>' +
    '<p class="dlg-text">' + level.goal + '</p><div class="teach-grid">' + teaching(level) + '</div>' +
    '<div class="mission-hints">' + level.hints.map((hint, i) =>
      '<details><summary>提示 ' + (i + 1) + '</summary><p>' + hint + '</p></details>').join('') +
    '</div><form method="dialog" class="dlg-actions"><button class="button primary">回到编程</button></form>';
}
