import {
  icon, renderGreenTask,
} from '../../lesson-kit/index.js';
import { renderRadioPractice } from './radio-practice.js';
import courseMap from './assets/course-map.webp';
import taskWarning from './assets/task-warning.webp';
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

function rulesFor(level) {
  if (level.board.canyon) return level.taskRules;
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
    : level.blocks.includes('repeat_until')
      ? ideaFlow('循环怎么走', '士兵已经出峡谷了吗？', '去旗台夺旗', '发出口令，等「安全」再跟上，接着检查是否到出口')
      : '';
  const reference = '<details class="task-section task-reference"><summary>参考做法</summary>' +
    '<ol>' + level.hints.map((hint) => '<li>' + hint + '</li>').join('') + '</ol>' + loop + condition + '</details>';
  const warning = level.routeBlockLimit ? '<aside class="task-warning">' +
    '<img src="' + taskWarning + '" alt="" width="22" height="22"><div><strong>坦克的行进积木最多 ' +
    level.routeBlockLimit + ' 个，超出即判本次试跑失败。</strong>' +
    '<p>每个接进程序且启用的移动或「重复」积木都算 1 个，循环里的积木也算。开炮、广播和士兵的积木可照常使用。</p></div></aside>' : '';
  return warning + section(level.exampleActors ? '认识广播' : '这关的新本领', lines(concepts)) +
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
    stageArt.paint[level.board.canyon ? 'mound' : 'red-team'] + '" alt="">' + level.opposition + '</span>' + rank(level) + '</a></li>').join('');
  container.innerHTML = '<div class="campaign-map"><h1 class="campaign-visually-hidden" id="mapTitle" tabindex="-1">关卡地图</h1>' +
    '<img src="' + courseMap + '" class="campaign-terrain" alt="">' +
    '<section class="campaign-camp" aria-labelledby="campTitle"><h2 id="campTitle">训练营</h2><ol>' + training + '</ol></section>' +
    '<section class="campaign-battles" aria-label="正式关"><ol>' + battles + '</ol></section></div>';
}

export function renderTask(container, level, visuals) {
  const details = '<p class="task-campaign-details">' +
    (level.board.canyon ? '<span>地形 · ' + level.opposition + '</span>' :
      level.opposition ? '<span>阻击部队 · ' + level.opposition + '</span>' : '') +
    '<span>过关授衔 · ' + level.rank + '</span></p>';
  renderGreenTask(container, { title: level.title, story: level.story, goal: level.goal,
    details, sections: taskSections(level, visuals), codeHref: codeLink(level) });
}

export const renderHelp = (level, visuals) =>
  '<p class="dlg-text">' + level.goal + '</p>' + taskSections(level, visuals);
