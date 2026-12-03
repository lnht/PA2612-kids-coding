import { icon, renderLessonMap } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/lesson-shell.js';

const preview = (attributes) => '<div class="concept-preview" ' + attributes + ' aria-hidden="true" inert></div>';
const section = (title, body) => '<section class="task-section"><h3>' + title + '</h3>' + body + '</section>';
const lines = (items) => items.map((item) => '<p>' + item + '</p>').join('');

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
  if (level.taskRules) return level.taskRules;
  const rules = ['可以经过友军所在的格子，停下的格子要空着。'];
  if (level.board.build) rules.push('士兵到架桥区才能架桥。坦克从桥上过河。');
  if (level.board.hides) rules.push('坦克靠近问号格以后，才能判断里面有什么。');
  if (level.board.ridges) rules.push('丘脊会挡住炮弹。');
  if (level.board.ammo) rules.push('导弹可以命中任一已经认出的敌人。本关只有一枚。');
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
    section('用哪些程序模块', examples(level, visuals)) +
    '<div class="task-reading-pair">' + section('棋盘约定', lines(rulesFor(level))) + section('先想一想', lines(questions)) +
    '</div>' + reference;
}

export const codeLink = (level) => '#' + level.id + '/code';

export function renderPickerLevels({ levels, current, stars }, renderStar) {
  const sections = [['教学', 'teaching'], ['正式', 'mission'], ['挑战', 'challenge']];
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

export function renderCourseMap(container, options) {
  renderLessonMap(container, options);
  const recent = container.querySelector('.map-intro a');
  if (recent) recent.firstChild.textContent = '回到' + options.recent.title + ' ';
  const grid = container.querySelector('.course-grid');
  const cards = [...grid.children];
  const chapters = new Map();
  options.levels.forEach(({ chapter, chapterIndex }, index) => {
    if (!chapters.has(chapter)) {
      const section = document.createElement('section');
      section.className = 'map-chapter';
      section.innerHTML = '<h3>' + chapter + '关</h3><div class="course-grid"></div>';
      chapters.set(chapter, section.querySelector('.course-grid'));
      grid.before(section);
    }
    const card = cards[index];
    card.querySelector('.course-number').textContent = chapter + ' ' + chapterIndex;
    chapters.get(chapter).append(card);
  });
  grid.remove();
}

export function renderTask(container, level, visuals) {
  container.innerHTML = '<aside class="task-brief" aria-labelledby="taskTitle"><p class="task-panel-title">本关任务</p>' +
    '<h1 id="taskTitle" tabindex="-1">' + level.title + '</h1><p class="task-story">' + level.story + '</p>' +
    '<p class="task-goal">' + level.goal + '</p>' +
    '<div class="task-board" id="taskStage"></div></aside>' +
    '<section class="task-design" aria-labelledby="designTitle"><h2 class="task-panel-title" id="designTitle">任务说明</h2>' +
    '<div class="task-reading" role="region" aria-labelledby="designTitle" tabindex="0">' + taskSections(level, visuals) + '</div>' +
    '<footer class="task-footer"><a class="button primary" id="startCode" href="' + codeLink(level) + '">去编程 ' + icon('arrow') + '</a></footer></section>';
}

export const renderHelp = (level, visuals) =>
  '<p class="dlg-text">' + level.goal + '</p>' + taskSections(level, visuals);
