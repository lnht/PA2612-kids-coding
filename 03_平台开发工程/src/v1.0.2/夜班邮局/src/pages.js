// 任务页/弹窗的读稿呈现、折叠参考与课内打印入口。文字全部取自 levels/*.js 与 course.js 的包内文案。
// 首屏：标题、情境、目标、三条规则、知识回顾（正式关）、小课堂、想一想、预备活动（仅任务页）。
// 折叠：看看一种做法（步骤 + 包内流程图原件）、打印页与家长页（课内新增入口）。

const escape = (text) => String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

function reviewOf(course, level) {
  const ref = level.task.help?.review;
  if (!ref || ref.omit) return '';
  const shared = course.shared[ref.ref];
  return shared?.body ? `<section><h3>知识回顾</h3><p>${escape(shared.body)}</p></section>` : '';
}

function solutionOf(level) {
  const solution = level.task.help?.solution;
  if (!solution) return '';
  const steps = solution.steps.map((step) => `<li>${escape(step)}</li>`).join('');
  const figure = level.diagram
    ? `<figure class="np-diagram"><img src="${level.diagram}" alt="${escape(level.task.title)}的参考流程图"><figcaption>参考流程图 · 取自内容包 ${escape(level.sourceVersion ?? 'V0.1.1')}</figcaption></figure>`
    : '';
  return `<details class="task-section np-reference">
    <summary>看看一种做法</summary>
    <div><ol>${steps}</ol>${figure}</div>
  </details>`;
}

export function taskBody(course, level) {
  const task = level.task;
  return {
    scene: `<p class="np-scene">${escape(task.scene)}</p>`,
    goal: `<p class="np-goal"><strong>今晚要做：</strong>${escape(task.goal)}</p>`,
    rules: `<section><h3>规则</h3><ul>${task.rules.map((rule) => `<li>${escape(rule)}</li>`).join('')}</ul></section>`,
    classroom: `<section><h3>小课堂</h3><p>${escape(task.help.classroom)}</p></section>`,
    think: `<section><h3>想一想</h3><p>${escape(task.help.think)}</p></section>`,
    review: reviewOf(course, level),
    solution: solutionOf(level),
    preActivity: task.pre_activity
      ? `<section class="np-pre"><h3>预备活动（可跳过）</h3><p>${escape(task.pre_activity)}</p></section>` : '',
  };
}

function laneGrid(level) {
  const cells = [];
  for (let cell = level.lane.start; cell <= level.lane.end; cell++) {
    cells.push(`<div${cell === level.reception ? ' class="hot"' : ''}><small>${cell} 格</small>${
      cell === 0 ? '取件台' : cell === level.reception ? '收件' : ''}</div>`);
  }
  return `<div class="np-paper-lane">${cells.join('')}</div>`;
}

export function printCard(course, level) {
  return `<details class="task-section np-print">
    <summary>打印页与家长页（选印）</summary>
    <div class="np-print-body">
      <p>孩子页 1 张必印、家长页 1 张选印，均为黑白 A4 横向；屏幕上直接看也可以。</p>
      <p><a href="${level.printPage}" target="_blank" rel="noopener">打开《${escape(level.task.title)}》孩子页与家长页（两页）</a></p>
      <h4>家长可以这样带</h4>
      <p><strong>开始前：</strong>${escape(course.parent.before)}</p>
      <p><strong>尝试中：</strong>${escape(course.parent.during)}</p>
      <p><strong>卡住时：</strong>${escape(course.parent.stuck)}</p>
      <p><strong>结束时：</strong>${escape(course.parent.after)}</p>
      <h4>纸上推演</h4>
      <p>格道（粗框是今晚亮灯的收件格）：</p>
      ${laneGrid(level)}
      <p class="np-print-note">${escape(course.outcome)}</p>
    </div>
  </details>`;
}

/** 把包内文案整理进各关对象，供任务页与编程内任务弹窗共用。 */
export function installNightPost({ course, levels }) {
  for (const level of levels) {
    const body = taskBody(course, level);
    level.taskSections = body.rules + body.review + body.classroom + body.think + body.solution + body.preActivity + printCard(course, level);
    level.dialogHelp = body.rules + body.review + body.classroom + body.think + body.solution;
    level.courseInfo = course;
  }
}
