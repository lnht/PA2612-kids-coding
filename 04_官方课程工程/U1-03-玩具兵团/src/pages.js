import { classroomContent, renderStructuredTask, storyCard, taskInstructions, taskReference, taskStartLabel } from '../../../02_产品平台与工具/平台基础框架/task-page.js';
import { icon } from '../../../02_产品平台与工具/平台基础框架/index.js';
import { hawkStory } from './task-pilot.js';
import { missionTask } from './mission-task.js';
import { renderRadioPractice } from './radio-practice.js';
import courseMap from './assets/course-map.webp';
import taskWarning from './assets/task-warning.webp';
import { stageArt } from './stage-art.js';

const preview = (attributes) => '<div class="concept-preview" ' + attributes + ' aria-hidden="true" inert></div>';
const section = (title, body) => '<section class="task-section"><h3>' + title + '</h3>' + body + '</section>';
function examples(level, { nameOf, artOf }) {
  const figures = level.teaching.map(([title], index) =>
    '<figure><figcaption>' + title + '</figcaption>' + preview('data-teaching="' + index + '"') + '</figure>'
  ).slice(level.exampleActors ? 1 : 0);
  const examples = figures.length ? '<div class="task-program-examples">' + figures.join('') + '</div>' : '';
  if (level.exampleActors) {
    return '<div class="task-signal-pair">' + level.exampleActors.map((actor, index) =>
      '<div class="task-signal-card"><div class="task-signal-role"><img src="' + artOf(actor) + '" alt=""><span>' +
      nameOf(actor) + '</span></div>' + preview('data-teaching="0" data-example="' + index + '"') + '</div>'
    ).join(icon('arrow')) + '</div>' + examples;
  }
  return examples;
}

function taskContent(level, visuals) {
  const task = missionTask(level);
  const warning = level.routeBlockLimit ? '<aside class="task-warning">' +
    '<img src="' + taskWarning + '" alt="" width="22" height="22"><strong>坦克的行进积木最多 ' +
    level.routeBlockLimit + ' 个，超出即判本次试跑失败。</strong></aside>' : '';
  const examplesMarkup = level.id === 'canyon-relay' ? '' : section('程序积木示例', examples(level, visuals));
  const guide = level.id === 'wrong-radio' ? `<section class="task-section radio-guide">
    <h3>坦克怎么没动</h3>
    <details><summary>试一试：先检查消息名</summary>
      <ol><li>想一想：士兵发「准备出发」，坦克等「桥已修好」，坦克会动吗？</li>
      <li>比较两条消息，再用下面的「先猜，再单步看」观察同名消息怎样送达。</li>
      <li>换成另一条可用的消息，预测谁会收到。只改一边时，结果会怎样？</li></ol>
    </details>
    <details><summary>家长提示</summary>
      <p>先请孩子用手指指出发送积木和接收积木。可以问：「它在等什么？你改了哪一边？另一边现在是什么？」等孩子预测后再让孩子单步观察。</p></details>
  </section>` : '';
  return {
    ...task,
    extraBrief: warning + '<p class="task-campaign-details"><span>过关授衔 · ' + level.rank + '</span></p>',
    extraClassroom: guide + renderRadioPractice(level, visuals) + examplesMarkup,
  };
}

export const codeLink = (level) => '#' + level.id + '/code';

export function renderPickerLevels({ levels, current, stars }, renderStar) {
  const sections = [['训练', 'teaching'], ['正式', 'mission'], ['挑战', 'challenge']];
  const card = (level) => {
    const selected = level === current;
    const earned = stars(level.id);
    const remaining = level.stars - earned;
    const filled = earned ? '<span class="course-stars earned">' + renderStar().repeat(earned) + '</span>' : '';
    const empty = remaining ? '<span class="course-stars">' + renderStar().repeat(remaining) + '</span>' : '';
    return '<button type="button" class="picker-level" data-level="' + level.id + '"' +
      (selected ? ' aria-current="true"' : '') + '><span class="picker-level-order">第 ' + level.chapterIndex + ' 关</span>' +
      '<strong class="picker-level-name">' + level.title + '</strong><span class="picker-stars" role="img" aria-label="已得 ' +
      earned + ' 颗星，共 ' + level.stars + ' 颗">' + filled + empty + '</span></button>';
  };
  return '<div class="picker-levels">' + sections.map(([name, tone]) => {
      const items = levels.filter((item) => item.chapter === name);
      return '<section class="picker-chapter" data-chapter="' + tone + '"' + (items.length ? '' : ' data-empty') +
        ' aria-labelledby="picker-' + tone + '">' +
        '<h3 id="picker-' + tone + '">' + name + '关</h3>' +
        (items.length ? '<div class="picker-level-grid">' + items.map(card).join('') + '</div>' :
          '<p class="picker-unavailable">暂未开放</p>') + '</section>';
    }).join('') + '</div>';
}

export function renderCourseMap(container, { levels, stars, recent }) {
  const earned = (level) => stars(level.id) > 0;
  const rank = (level) => '<span class="campaign-award">' + (earned(level) ? '已获 ' : level.opposition ? '授衔 ' : '') +
    level.rank + '</span>';
  const link = (level) => ' href="#' + level.id + '" data-level="' + level.id + '" data-earned="' +
    earned(level) + '"' + (recent === level ? ' data-recent="true"' : '');
  const training = levels.filter((level) => !level.opposition).map((level) =>
    '<li><a class="campaign-card camp-card"' + link(level) + '><span class="camp-index">训练 ' +
    level.chapterIndex + '</span><strong>' + level.title + '</strong>' + rank(level) +
    '<span class="camp-arrow">' + icon('arrow') + '</span></a></li>').join('');
  const battles = levels.filter((level) => level.opposition).map((level) =>
    '<li class="campaign-position" style="--stop-x:' + level.position[0] + '%;--stop-y:' + level.position[1] + '%">' +
    '<a class="campaign-card battle-card"' + link(level) + ' title="' + level.site + '">' +
    '<span class="battle-index" aria-label="正式第 ' + level.chapterIndex + ' 关">' + level.chapterIndex +
    '</span><strong>' + level.title + '</strong><span class="campaign-opposition"><img src="' +
    stageArt.paint[level.board.canyon ? 'mound' : 'red-team'] + '" alt="">' + level.opposition + '</span>' + rank(level) + '</a></li>').join('');
  container.innerHTML = '<div class="campaign-story-wrap"><h1 class="campaign-visually-hidden" id="mapTitle" tabindex="-1">关卡地图</h1>' +
    storyCard(hawkStory, 'map-story') + '</div><div class="campaign-map">' +
    '<img src="' + courseMap + '" class="campaign-terrain" alt="">' +
    '<section class="campaign-camp" aria-labelledby="campTitle"><h2 id="campTitle">训练营</h2><ol>' + training + '</ol></section>' +
    '<section class="campaign-battles" aria-label="正式关"><ol>' + battles + '</ol></section></div>';
}

export function renderTask(container, level, visuals) {
  container.classList.toggle('canyon-task', Boolean(level.board.canyon));
  const start = '<a class="button primary" id="startCode" href="' + codeLink(level) + '">' + taskStartLabel + '</a>';
  const visual = '<div class="task-board pilot-visual" id="taskStage"></div>';
  renderStructuredTask(container, taskContent(level, visuals), start, visual);
}

export function renderHelp(level, visuals) {
  const task = taskContent(level, visuals);
  return '<section class="pilot-modal"><div class="pilot-instructions">' +
    taskInstructions(task) + '</div>' + task.extraBrief + classroomContent(task) + taskReference(task, 'help') + '</section>';
}
