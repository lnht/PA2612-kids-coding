import styles from './task-page.css';
import { icon } from './lesson-shell.js';

export function installTaskPageStyles() {
  const sheet = document.createElement('style');
  sheet.textContent = styles;
  document.head.append(sheet);
}

export function storyCard({ title, description, image, alt }, variant = '') {
  return `<article class="lesson-story ${variant}">
    <img src="${image}" alt="${alt}" width="640" height="320">
    <div><h2>${title}</h2><p>${description}</p></div>
  </article>`;
}

const steps = (items) => items?.length ? `<ol>${items.map((item) => `<li>${item}</li>`).join('')}</ol>` : '';

export function taskInstructions({ goal, requirements }) {
  return `<p class="pilot-goal task-goal">${goal}</p>${steps(requirements)}`;
}

export function taskReference({ reference, diagram }, instance) {
  return `<details class="pilot-reference reference task-reference">
    <summary>参考解法</summary>
    <div>${steps(reference)}${diagram?.(instance) ?? ''}</div>
  </details>`;
}

export function renderTaskFrame(container, { title, start, brief, help, stageIntro }) {
  container.classList.add('task-frame');
  container.classList.toggle('has-stage-intro', Boolean(stageIntro));
  container.innerHTML = `${stageIntro ? storyCard(stageIntro, 'stage-story') : ''}
  <section class="pilot-brief" aria-labelledby="taskBriefTitle">
    <header class="task-frame-heading">
      <p class="pilot-section-label" id="taskBriefTitle">${icon('clipboard')}本关任务</p>
      ${start}
    </header>
    <div class="task-frame-body" role="region" aria-labelledby="taskBriefTitle" tabindex="0">
      <h1 id="taskTitle" tabindex="-1">${title}</h1>
      ${brief}
    </div>
  </section>
  <section class="pilot-help" aria-labelledby="designTitle">
    <header class="task-frame-heading"><h2 class="pilot-section-label" id="designTitle">${icon('book')}任务帮助</h2></header>
    <div class="task-frame-body task-reading" role="region" aria-labelledby="designTitle" tabindex="0">
      ${help}
    </div>
  </section>`;
  container.scrollTop = 0;
}

export function classroomContent({ classroom, extraClassroom = '' }) {
  return `<section class="pilot-classroom">
    <h3>小课堂</h3><p class="pilot-overview">${classroom.overview}</p>
    ${classroom.topics.map(([heading, description]) => `<section class="pilot-topic"><h4>${heading}</h4><p>${description}</p></section>`).join('')}
    ${extraClassroom}
  </section>
  ${classroom.question ? `<p class="pilot-think"><strong>想一想</strong> ${classroom.question}</p>` : ''}`;
}

export function renderStructuredTask(container, task, start, visual) {
  const { title, story, stageIntro } = task;
  renderTaskFrame(container, {
    title, start, stageIntro,
    brief: `${story ? `<p class="pilot-context task-story">${story}</p>` : ''}
    <div class="pilot-instructions"><h2>任务说明</h2>${taskInstructions(task)}</div>
    ${task.extraBrief ?? ''}
    ${visual}`,
    help: classroomContent(task) + taskReference(task, 'task') + (task.practice ?? ''),
  });
}

export const taskStartLabel = '去编程 ' + icon('arrow');

export function flowchart({ title, width, height, nodes, edges, lanes = [], wide = false }, instance) {
  const arrow = 'flow-arrow-' + instance;
  const laneMarkup = lanes.map(([name, x, laneWidth]) => `<rect class="flow-lane" x="${x}" y="5" width="${laneWidth}" height="${height - 10}" rx="12"/>
    <text class="flow-lane-title" x="${x + laneWidth / 2}" y="31">${name}</text>`).join('');
  const edgeMarkup = edges.map(([path, label, x, y, signal]) => `<path class="flow-edge${signal ? ' flow-signal' : ''}" d="${path}" marker-end="url(#${arrow})"/>
    ${label ? `<text class="flow-edge-label" x="${x}" y="${y}">${label}</text>` : ''}`).join('');
  const nodeMarkup = nodes.map(([label, x, y, nodeWidth, kind = 'action', nodeHeight = 36]) => {
    const halfWidth = nodeWidth / 2;
    const halfHeight = nodeHeight / 2;
    const shape = kind === 'decision'
      ? `<polygon points="${x},${y - halfHeight} ${x + halfWidth},${y} ${x},${y + halfHeight} ${x - halfWidth},${y}"/>`
      : `<rect x="${x - halfWidth}" y="${y - halfHeight}" width="${nodeWidth}" height="${nodeHeight}" rx="${kind === 'terminal' ? halfHeight : 3}"/>`;
    const labelLines = Array.isArray(label) ? label : [label];
    const text = labelLines.map((line, index) =>
      `<tspan x="${x}" y="${y + (index - (labelLines.length - 1) / 2) * 18}">${line}</tspan>`).join('');
    return `<g class="flow-${kind}">${shape}<text dominant-baseline="central">${text}</text></g>`;
  }).join('');
  return `<figure class="pilot-flow${wide ? ' pilot-flow-wide' : ''}">
    <figcaption id="${arrow}-title">${title}</figcaption>
    <div class="pilot-flow-scroll" role="region" aria-labelledby="${arrow}-title" tabindex="0">
      <svg viewBox="0 0 ${width} ${height}" style="--flow-width:${width}px" role="img" aria-labelledby="${arrow}-title">
        <defs><marker id="${arrow}" markerWidth="7" markerHeight="7" refX="7" refY="3.5" orient="auto">
          <path class="flow-arrowhead" d="M0 0L7 3.5L0 7Z"/>
        </marker></defs>
        ${laneMarkup}${edgeMarkup}${nodeMarkup}
      </svg>
    </div>
  </figure>`;
}
