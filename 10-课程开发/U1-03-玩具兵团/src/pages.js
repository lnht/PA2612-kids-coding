import {
  icon,
} from '../../lesson-kit/index.js';
import { renderRadioPractice } from './radio-practice.js';
import courseMap from './assets/course-map.webp';
import { stageArt } from './stage-art.js';

const preview = (attributes) => '<div class="concept-preview" ' + attributes + ' aria-hidden="true" inert></div>';
const section = (title, body) => '<section class="task-section"><h3>' + title + '</h3>' + body + '</section>';
const lines = (items) => items.map((item) => '<p>' + item + '</p>').join('');

function surroundDiagram({ hillImage, redTank }) {
  const tiles = Array.from({ length: 9 }, (_, index) => {
    const image = index === 4 ? redTank : [1, 3, 5, 7].includes(index) ? hillImage : '';
    return '<span>' + (image ? '<img src="' + image + '" alt="">' : '') + '</span>';
  });
  return '<figure class="surround-example"><div aria-hidden="true">' + tiles.join('') +
    '</div><figcaption>上下左右都是山丘。坦克到不了守卫旁边，把导弹留给这里。</figcaption></figure>';
}

function examples(level, { nameOf, artOf }) {
  if (level.exampleActors) {
    return '<div class="task-signal-pair">' + level.exampleActors.map((actor, index) =>
      '<div class="task-signal-card"><div class="task-signal-role"><img src="' + artOf(actor) + '" alt=""><span>' +
      nameOf(actor) + '</span></div>' + preview('data-teaching="0" data-example="' + index + '"') + '</div>'
    ).join(icon('arrow')) + '</div>';
  }
  return '<div class="task-program-examples">' + level.teaching.map(([title], index) =>
    '<figure><figcaption>' + title + '</figcaption>' + preview('data-teaching="' + index + '"') + '</figure>'
  ).join('') + '</div>';
}

function rulesFor(level) {
  const rules = ['合法清除地图上的敌人后，由士兵在旗台格执行「夺旗」即可通关。'];
  if (level.taskRules) return [...rules, ...level.taskRules];
  rules.push('可以经过友军所在的格子，停下的格子要空着。');
  if (level.board.build) rules.push('士兵到架桥区才能架桥。坦克从桥上过河。');
  if (level.board.hills) rules.push('山丘挡住地面角色，需要绕过去。');
  if (level.board.hides) rules.push('未知敌人一定是红方坦克或飞机。呼叫雷达后，侦察机会飞过指定格，再回传敌人的类型。');
  if (level.blocks.includes('shell')) rules.push('坦克能打击上下左右相邻格的红方坦克和士兵。');
  if (level.board.ammo) rules.push('导弹只能由导弹车发射。本关有 ' + level.board.ammo + ' 枚。先确认目标，再发射。');
  return rules;
}

function ideaFlow(title, question, yes, no) {
  return '<figure class="task-flow"><figcaption>' + title + '</figcaption>' +
    '<p class="task-flow-question">' + question + '</p>' +
    '<div class="task-flow-paths"><div><strong>是 <span aria-hidden="true">↓</span></strong>' + yes + '</div>' +
    '<div><strong>否 <span aria-hidden="true">↓</span></strong>' + no + '</div></div></figure>';
}

function taskSections(level, visuals) {
  const concepts = level.teaching.map(([, description]) => description);
  const questions = level.questions ?? ['哪一个角色先行动？', '它做完哪一步，队友才可以出发？'];
  const hasOtherwise = level.blocks.includes('if_else');
  const condition = hasOtherwise || level.blocks.includes('if')
    ? ideaFlow('条件怎么走', '条件成立吗？', '执行条件成立时的动作', hasOtherwise ? '有「否则」就执行，没有就跳过' : '跳过条件里的动作')
    : '';
  const loop = level.blocks.includes('repeat')
    ? ideaFlow('循环怎么走', '还有次数没做完吗？', '做一轮动作，再回去检查次数', '继续做循环后面的事')
    : '';
  const reference = '<details class="task-section task-reference"><summary>参考做法</summary>' +
    '<ol>' + level.hints.map((hint) => '<li>' + hint + '</li>').join('') + '</ol>' + loop + condition + '</details>';
  return section(level.exampleActors ? '认识广播' : '这关的新本领', lines(concepts)) +
    renderRadioPractice(level, visuals) +
    section('用哪些程序模块', examples(level, visuals)) +
    '<div class="task-reading-pair">' + section('棋盘约定', lines(rulesFor(level)) +
      (level.surroundExample ? surroundDiagram(visuals) : '')) + section('先想一想', lines(questions)) +
    '</div>' + reference;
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
    stageArt.paint['red-team'] + '" alt="">' + level.opposition + '</span>' + rank(level) + '</a></li>').join('');
  container.innerHTML = '<div class="campaign-map"><h1 class="campaign-visually-hidden" id="mapTitle" tabindex="-1">关卡地图</h1>' +
    '<img src="' + courseMap + '" class="campaign-terrain" alt="">' +
    '<section class="campaign-camp" aria-labelledby="campTitle"><h2 id="campTitle">训练营</h2><ol>' + training + '</ol></section>' +
    '<section class="campaign-battles" aria-label="正式关"><ol>' + battles + '</ol></section></div>';
}

export function renderTask(container, level, visuals) {
  container.innerHTML = '<aside class="task-brief" aria-labelledby="taskTitle"><p class="task-panel-title">本关任务</p>' +
    '<h1 id="taskTitle" tabindex="-1">' + level.title + '</h1><p class="task-story">' + level.story + '</p>' +
    '<p class="task-goal">' + level.goal + '</p>' +
    '<p class="task-campaign-details">' + (level.opposition ? '<span>阻击部队 · ' + level.opposition + '</span>' : '') +
    '<span>过关授衔 · ' + level.rank + '</span></p>' +
    '<div class="task-board" id="taskStage"></div></aside>' +
    '<section class="task-design" aria-labelledby="designTitle"><h2 class="task-panel-title" id="designTitle">任务说明</h2>' +
    '<div class="task-reading" role="region" aria-labelledby="designTitle" tabindex="0">' + taskSections(level, visuals) + '</div>' +
    '<footer class="task-footer"><a class="button primary" id="startCode" href="' + codeLink(level) + '">去编程 ' + icon('arrow') + '</a></footer></section>';
}

export const renderHelp = (level, visuals) =>
  '<p class="dlg-text">' + level.goal + '</p>' + taskSections(level, visuals);
