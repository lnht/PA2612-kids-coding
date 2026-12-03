import * as Blockly from 'blockly/core';
import robotChefWordmark from './assets/robot-chef-wordmark-v1.webp';
import { THEME, registerBlocks, buildToolbox } from './platform/blocks.js';
import { START_INSET, createProgramWorkspace, selectProgramCategory, bindProgramFilters, bindProgramDelete } from './platform/editor.js';
import { createRunner, fingerprintOf, topBlockOf } from './platform/engine.js';
import { createWorld, applyAction, applyInput, checkCondition, getView, kitchenFacts, cookingStateKey } from './world/kitchen.js';
import { kitchenArt, kitchenBlocks } from './kitchen-blocks.js';
import { burgerStack, renderWorld } from './kitchen-view.js';
import { actionId } from './levels/evidence.js';
import { levels as originalLevels } from './levels/index.js';
import { createProgress } from './progress.js';
import { cleanChoices, createExpedition, expeditionAction, expeditionBlocks, expeditionCondition, expeditionInput, expeditionLevels, loopOverrunHint } from './expedition/index.js';
import { finaleImage, flowHint, renderTripStage, renderTripTask, tripFlag, tripThumbnail } from './expedition/view.js';

const levels = [...originalLevels, ...expeditionLevels];
const describeBlock = registerBlocks([...kitchenBlocks, ...expeditionBlocks]);
const LEVEL_COUNT = levels.length;
const progress = createProgress(() => window.localStorage, levels);
let LEVEL = null;
let workspace = null;
let exampleWorkspace = null;
let toolboxConfig;
const describe = (type) => LEVEL?.blocks.includes(type) ? describeBlock(type) : undefined;
const $ = (selector) => document.querySelector(selector);
const pages = {
  task: { label: '任务', title: '#taskTitle' },
  code: { label: '编程', title: '#programTitle' },
};
const learner = '学员';
const icons = {
  chevron: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  play: '<path d="m8 4 12 8-12 8Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  book: '<path d="M12 6c-2-2-5-3-9-2v14c4-1 7 0 9 2 2-2 5-3 9-2V4c-4-1-7 0-9 2Zm0 0v14M6 8l3 1m6 0 3-1"/>',
  collapsePalette: '<path d="M5 5v14m11-12-5 5 5 5m-5-5h8"/>',
  expandPalette: '<path d="M5 5v14m10-12 5 5-5 5m-4-5h9"/>',
  star: '<path class="star-base" d="M11.1 3.6a1 1 0 0 1 1.8 0l2.3 4.7 5.2.8a1 1 0 0 1 .5 1.7l-3.8 3.6.9 5.2a1 1 0 0 1-1.5 1l-4.5-2.4-4.6 2.4a1 1 0 0 1-1.5-1l.9-5.2-3.8-3.6a1 1 0 0 1 .5-1.7l5.2-.8Z"/><path class="star-light" d="m11.8 6.2-1.9 3.7-3.9.6"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const S = {
  page: 'task',
  plan: ['', '', ''],
  choices: {},
  world: null,
  scenario: null,
  verified: '',
  stageMotion: '',
  orderDialog: null,
  starsCurrent: 0,
  hintOn: true,
  verdict: null,
  trace: null,
  playback: null,
  paused: false,
  runMode: null,
  category: 0,
  paletteOpen: true,
};
const dishArt = () => $('#dishArt').content.firstElementChild.cloneNode(true);

function updateStars() {
  const levelStars = $('#levelStars');
  if (levelStars) {
    levelStars.classList.toggle('earned', S.starsCurrent > 0);
    levelStars.setAttribute('aria-label', `本关已获得 ${S.starsCurrent} 颗星，可获得 ${LEVEL.stars} 颗星`);
  }
  const total = levels.reduce((sum, level) => sum + progress.stars(level.id), 0);
  $('#totalStars').setAttribute('aria-label', `累计获得 ${total} 颗星`);
  $('#totalCount').textContent = total;
}

function renderTopbar() {
  const wordmark = `<img src="${robotChefWordmark}" width="740" height="176" alt="机器人厨师">`;
  $('#topbar').innerHTML = `
    <div class="topbar-start">
      ${LEVEL ? `<a class="wordmark" href="#" aria-label="机器人厨师，返回关卡地图">${wordmark}</a>`
        : `<span class="wordmark">${wordmark}</span>`}
      ${LEVEL ? `<button type="button" class="quiet level-button" id="crumbBtn" aria-haspopup="dialog"
        aria-label="选关，第 ${LEVEL.index}/${LEVEL_COUNT} 关">
        <span>第 ${LEVEL.index}/${LEVEL_COUNT} 关</span>${icon('chevron')}
      </button>` : ''}
    </div>
    ${LEVEL ? `<nav class="lesson-nav" aria-label="关卡页面">${Object.entries(pages).map(([id, page]) => `
      <button type="button" data-page="${id}" ${id === S.page ? 'aria-current="page"' : ''}>${page.label}${
        id === 'code' ? `<span class="level-stars" id="levelStars" role="img">${icon('star').repeat(LEVEL.stars)}</span>` : ''
      }</button>`
    ).join('')}</nav>` : '<span></span>'}
    <div class="topbar-end">
      <span class="total-stars" id="totalStars" role="img" title="累计获得的星星">${icon('star')}<span id="totalCount"></span></span>
      <button type="button" class="quiet learner-button" id="whoBtn" aria-haspopup="dialog" aria-label="家长菜单，${learner}">
        ${learner}${icon('chevron')}
      </button>
    </div>
  `;
  updateStars();
  $('#whoBtn').onclick = openParentMenu;
  if (!LEVEL) return;
  $('#crumbBtn').onclick = openLevelMap;
  $('.lesson-nav').onclick = (event) => {
    const button = event.target.closest('[data-page]');
    if (button && button.dataset.page !== S.page) switchPage(button.dataset.page);
  };
}

const answerArt = {
  egg: '<ellipse cx="55" cy="55" rx="43" ry="10" fill="#ede2ff" stroke="#9276c1" stroke-width="3"/><path d="M25 50c-2-9 6-14 12-13-1-9 7-15 15-11 6-8 20-5 23 3 11 0 17 9 13 16-9 10-49 12-63 5Z" fill="#ffcf43" stroke="#e9a220" stroke-width="3"/><path d="M45 37q7-5 14-2m7 4q6-3 10 1M47 17q-6-6 1-11m12 12q-4-6 1-12" fill="none" stroke="#f8af2c" stroke-width="3" stroke-linecap="round"/>',
  tomato: '<path d="M16 45Q51 69 83 30L70 16Q48 30 16 45Z" fill="#df4538" stroke="#bb342c" stroke-width="3"/><path d="M16 45Q47 46 70 16 39 12 16 45Z" fill="#ff7862" stroke="#e94d3a" stroke-width="3"/><path d="M53 52q14 21 44-8L88 31Q75 45 53 52Z" fill="#ff6d54" stroke="#c83e32" stroke-width="3"/><path d="m40 31 4-2m7-3 4-2m15 28 4-2m8-4 4-2" stroke="#ffd88c" stroke-width="3" stroke-linecap="round"/>',
};

function taskIllustration(level) {
  if (level.id === 'l04') return dishArt();
  const image = document.createElement('img');
  image.className = 'task-symbol';
  image.src = kitchenArt[level.art];
  image.alt = '';
  return image;
}

function exampleChain(parts) {
  return parts.reduceRight((next, part) => {
    const { type, count, condition, body, otherwise } = typeof part === 'string' ? { type: part } : part;
    const block = { type };
    if (count !== undefined) block.fields = { N: count };
    if (condition || body || otherwise) block.inputs = {
      ...(condition ? { COND: { block: { type: condition } } } : {}),
      ...(body ? { DO: { block: exampleChain(body) } } : {}),
      ...(otherwise ? { ELSE: { block: exampleChain(otherwise) } } : {}),
    };
    if (next) block.next = { block: next };
    return block;
  }, null);
}

function renderExample() {
  const host = $('.concept-preview');
  if (!host) return;
  if (!exampleWorkspace) {
    exampleWorkspace = Blockly.inject(host, {
      readOnly: true, theme: THEME, renderer: __RENDERER__, media: __MEDIA_BASE__, sounds: false,
      move: { scrollbars: false, drag: false, wheel: false },
    });
    const example = exampleChain(LEVEL.design.concept.example);
    Blockly.Events.disable();
    try {
      Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [example] } }, exampleWorkspace);
      const root = exampleWorkspace.getTopBlocks(false)[0];
      root.moveBy(14, 14);
    } finally {
      Blockly.Events.enable();
    }
  }
  const bounds = exampleWorkspace.getBlocksBoundingBox();
  const scale = Math.min(0.8, (host.clientWidth - 12) / (bounds.right + 12));
  exampleWorkspace.setScale(scale);
  host.style.height = `${Math.ceil(bounds.bottom * scale + 16)}px`;
  Blockly.svgResize(exampleWorkspace);
}

function renderTask() {
  if (LEVEL.chapter) {
    renderTripTask($('#taskPage'), LEVEL, S.choices, (choices) => {
      progress.saveChoices(LEVEL.id, choices);
      if (workspace) resetRun();
    }, () => switchPage('code'));
    return;
  }
  const { design } = LEVEL;
  $('#taskPage').innerHTML = `
    <aside class="task-brief">
      <h1 id="taskTitle" tabindex="-1">${LEVEL.title}</h1>
      <p>${LEVEL.brief.require}<br>${LEVEL.brief.goal}</p>
    </aside>
    <section class="task-design" aria-labelledby="designTitle">
      <h2 id="designTitle">${LEVEL.design.question}</h2>
      ${design.recipePlanner ? recipePlanner() : ''}
      ${design.choices ? `<div class="design-grid">
        <div>
          <div class="choices" role="group" aria-label="选择下一步">
            ${LEVEL.design.choices.map(({ id, label }) => `
              <button class="choice" type="button" data-choice="${id}" aria-pressed="false">
                <svg viewBox="0 0 110 70" aria-hidden="true">${answerArt[id]}</svg><span>${label}</span>
              </button>`).join('')}
          </div>
          <p class="choice-feedback" aria-live="polite">${LEVEL.design.prompt}</p>
        </div>
        <div>
          <p class="plan-title">我的计划 <span>（可以和家长一起写）</span></p>
          <div class="plan">${S.plan.map((_, index) => `
            <label class="plan-row"><span class="plan-number" aria-hidden="true">${index + 1}</span>
              <input aria-label="第 ${index + 1} 段做什么" placeholder="${['先做什么？', '然后做什么？', '最后做什么？'][index]}">
            </label>`).join('')}</div>
        </div>
      </div>` : `
        ${design.stack ? burgerStack(design.stack, true) : ''}
      `}
      ${design.concept ? `<section class="concept-card" aria-labelledby="conceptTitle">
        <h3 id="conceptTitle">${design.concept.title}</h3>
        <p>${design.concept.explanation}</p>
        <figure class="concept-figure">
          <div class="concept-preview" aria-hidden="true" inert></div>
          <figcaption>${design.concept.caption}</figcaption>
        </figure>
      </section>` : ''}
      <div class="design-footer">
        <details class="reference"><summary>看参考做法</summary>
          <ol>${LEVEL.design.reference.map((line) => `<li>${line}</li>`).join('')}</ol>
        </details>
        <button class="button primary" id="startCode" type="button">去编程 ${icon('arrow')}</button>
      </div>
    </section>`;
  $('.task-brief').append(taskIllustration(LEVEL));
  if (design.recipePlanner) bindRecipePlanner($('.recipe-planner'));
  const choices = $('.choices');
  if (choices) choices.onclick = (event) => {
    const button = event.target.closest('[data-choice]');
    if (!button) return;
    const choice = LEVEL.design.choices.find(({ id }) => id === button.dataset.choice);
    document.querySelectorAll('[data-choice]').forEach((option) => {
      option.setAttribute('aria-pressed', option === button);
    });
    const feedback = $('.choice-feedback');
    feedback.textContent = choice.feedback;
    feedback.classList.toggle('good', Boolean(choice.correct));
  };
  document.querySelectorAll('.plan input').forEach((field, index) => {
    field.oninput = () => { S.plan[index] = field.value; };
  });
  $('#startCode').onclick = () => switchPage('code');
}

function recipePlanner() {
  const group = (title, options, multiple = false) => `<fieldset><legend>${title}</legend>
    <div class="recipe-options">${options.map((option) => `<label>
      <input type="${multiple ? 'checkbox' : 'radio'}" name="${title}" value="${option}"><span>${option}</span>
    </label>`).join('')}</div></fieldset>`;
  return `<section class="recipe-planner" aria-label="想一想我的菜谱">
    ${group('挑两样想放在一起的食材', ['鸡蛋', '西红柿', '熟肉片', '玉米', '青椒', '蘑菇'], true)}
    ${group('怎么做熟？', ['翻炒', '加水焖'])}
    ${group('想加一点自己的变化吗？', ['加第三种食材', '按客人口味调味', '起一个好玩的菜名'])}
    <p class="recipe-note" aria-live="polite">先点你想放在一起的食材，想好了就可以去编程。</p>
    <p>想加挑战？在调味时问客人要甜口还是咸口，再用「如果／否则」决定加糖或盐。</p>
  </section>`;
}

function bindRecipePlanner(planner) {
  planner.onchange = () => {
    const picked = [...planner.querySelectorAll('input:checked')];
    const foods = picked.filter((choice) => choice.type === 'checkbox').map(({ value }) => value);
    const [method, twist] = [...planner.querySelectorAll('fieldset')].slice(1)
      .map((group) => group.querySelector('input:checked')?.value);
    const note = planner.querySelector('.recipe-note');
    note.textContent = foods.length < 2 ? '先挑至少两样食材，你也可以选更多。'
      : !method ? `选好了${foods.join('、')}。想翻炒还是加水焖？`
        : `我的菜：${foods.join('＋')}，用${method}。${twist ? '我的点子：' + twist + '。' : ''}去用程序做出来吧！`;
  };
}

function switchPage(id) {
  if (!LEVEL || !Object.hasOwn(pages, id)) return;
  if (id === 'code' && LEVEL.choices?.some(([key]) => !S.choices[key])) {
    $('#tripChallenge')?.scrollIntoView({ block: 'start' });
    return;
  }
  stopPlayback();
  S.page = id;
  Object.keys(pages).forEach((page) => { $(`#${page}Page`).hidden = page !== id; });
  renderTopbar();
  if (id === 'task') renderExample();
  if (id === 'code') {
    if (!workspace) createWorkspace();
    Blockly.svgResize(workspace);
    if (S.paletteOpen && !workspace.getToolbox().getSelectedItem()) selectCategory(S.category);
    if (!workspace.getAllBlocks(false).length) seedStart();
    workspace.scroll(0, workspace.scrollY, false);
    renderStage();
    updateControls();
  }
  $(pages[id].title).focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

const narrow = window.matchMedia('(max-width: 650px)');
const tight = window.matchMedia('(min-width: 901px) and (max-width: 1100px)');
const programScale = () => narrow.matches ? 0.72 : tight.matches ? 0.84 : 0.92;

function createWorkspace() {
  toolboxConfig = buildToolbox(LEVEL.blocks, describe);
  workspace = createProgramWorkspace('ws', toolboxConfig, programScale());
  bindProgramFilters($('.filters'), toolboxConfig, selectCategory);
  bindProgramDelete(workspace, $('#toast'));
  const saved = progress.program(LEVEL.id);
  if (saved) {
    try {
      Blockly.Events.disable();
      Blockly.serialization.workspaces.load(saved, workspace);
    } catch {
      workspace.clear();
    } finally {
      Blockly.Events.enable();
    }
  }
  if (!saved && LEVEL.starter) {
    Blockly.Events.disable();
    try {
      Blockly.serialization.workspaces.load({
        blocks: { languageVersion: 0, blocks: [exampleChain(['kc_start', ...LEVEL.starter])] },
      }, workspace);
    } finally {
      Blockly.Events.enable();
    }
  }
  if (!topBlockOf(workspace, describe)) seedStart();
  workspace.clearUndo();
  fitProgram();
  workspace.addChangeListener(watchProgram);
  resetRun();
}

function selectCategory(index) {
  S.category = index;
  selectProgramCategory(workspace, $('.filters'), index);
}

function setPalette(open) {
  S.paletteOpen = open;
  $('.code-main').classList.toggle('palette-closed', !open);
  const toggle = $('#btnPalette');
  toggle.setAttribute('aria-expanded', open);
  toggle.title = open ? '收起模块' : '展开模块';
  toggle.setAttribute('aria-label', toggle.title);
  toggle.innerHTML = icon(open ? 'collapsePalette' : 'expandPalette');
  if (S.page !== 'code') return;
  if (open) selectCategory(S.category);
  else workspace.getToolbox().clearSelection();
  Blockly.svgResize(workspace);
  workspace.scroll(0, workspace.scrollY, false);
}

function anchorProgram() {
  Blockly.Events.disable();
  try {
    for (const block of workspace.getTopBlocks(false)) {
      const position = block.getRelativeToSurfaceXY();
      const start = block.type === 'kc_start';
      if (start) {
        block.setMovable(false);
        block.setDeletable(false);
      }
      const x = start ? START_INSET : Math.max(0, position.x);
      const y = start ? START_INSET : Math.max(START_INSET, position.y);
      if (x !== position.x || y !== position.y) block.moveBy(x - position.x, y - position.y);
    }
  } finally {
    Blockly.Events.enable();
  }
  workspace.resizeContents();
  workspace.scroll(0, workspace.scrollY, false);
}

function fitProgram() {
  anchorProgram();
  workspace.scroll(0, 0, false);
}

function seedStart() {
  Blockly.Events.disable();
  try {
    const block = workspace.newBlock('kc_start');
    block.initSvg();
    block.render();
    fitProgram();
  } finally {
    Blockly.Events.enable();
  }
  lastFingerprint = fingerprintOf(workspace, describe);
}

function revealWideBlock(block) {
  if (!block || S.page !== 'code' || !S.paletteOpen) return;
  if (block.getSvgRoot().getBoundingClientRect().right > $('#ws').getBoundingClientRect().right - 5) {
    setPalette(false);
  }
}

function focusBlock(id) {
  const block = workspace.getBlockById(id);
  if (!block) return;
  revealWideBlock(block);
  const bounds = block.getSvgRoot().getBoundingClientRect();
  const area = $('#ws').getBoundingClientRect();
  if (bounds.top < area.top || bounds.bottom > area.bottom) {
    const offset = bounds.top - area.top - START_INSET;
    workspace.scroll(0, workspace.scrollY - offset, false);
  }
}

function highlight(id) {
  workspace.highlightBlock(id);
  if (id) focusBlock(id);
}

let markedId = null;
function markBlame(id, message) {
  const previous = markedId && workspace.getBlockById(markedId);
  if (previous) {
    previous.getSvgRoot().classList.remove('kc-blamed');
    previous.setWarningText(null, 'kc_blame');
  }
  markedId = null;
  if (!id || !S.hintOn) return;
  const block = workspace.getBlockById(id);
  if (block) {
    markedId = id;
    block.getSvgRoot().classList.add('kc-blamed');
    block.setWarningText(message, 'kc_blame');
  }
}

function renderResult() {
  const box = $('#resultBody');
  const v = S.verdict;
  if (v?.ok) {
    box.innerHTML = `<div class="feedback"><p class="res-head ok">${v.title}
      <span class="res-stars" aria-label="获得 ${LEVEL.stars} 颗星">${'★'.repeat(LEVEL.stars)}</span></p>
      ${v.dishName ? '<p class="dish-name"></p>' : ''}
      <p class="res-text">${v.text}</p>${S.verified ? `<p class="res-text">${S.verified}</p>` : ''}</div>`;
    if (v.dishName) box.querySelector('.dish-name').textContent = v.dishName;
  } else if (v?.needsName) {
    if (box.querySelector('.dish-form')) return;
    box.innerHTML = `<div class="feedback waiting"><p class="res-head waiting">${v.title}</p>
      <form class="dish-form">
        <label class="dish-label" for="dishName">菜名</label>
        <input id="dishName" type="text" maxlength="24" required>
        <button class="button primary" type="submit">完成</button>
      </form></div>`;
    const input = $('#dishName');
    input.oninput = () => input.setCustomValidity('');
    box.querySelector('.dish-form').onsubmit = (event) => {
      event.preventDefault();
      if (S.verdict !== v || !runner.state.done) return;
      if (fingerprintOf(workspace, describe) !== lastFingerprint) {
        resetRun();
        return;
      }
      const name = input.value.trim();
      if (!name) {
        input.setCustomValidity('写一个菜名再完成。');
        input.reportValidity();
        return;
      }
      finishTrial(judge(runner.state.trace, name), runner.state.trace);
      updateControls();
    };
  } else if (v) {
    const style = 'bad';
    box.innerHTML = `<div class="feedback ${style}"><p class="res-head ${style}">${v.title}</p><p class="res-text">${v.symptom}</p>
      ${v.where && v.blameId && S.hintOn ? `<button type="button" class="res-where">${v.where} · 查看模块</button>` : ''}
      ${v.guide ? `<p class="res-guide">${v.guide}</p>` : ''}</div>`;
    const location = $('.res-where');
    if (location) location.onclick = () => focusBlock(v.blameId);
  } else if (S.trace) {
    const { seen, next } = S.trace;
    box.innerHTML = `<div class="trace"><span>${seen}</span>${next ? `${icon('arrow')}<strong>${next}</strong>` : ''}</div>`;
  } else {
    const lastDish = progress.dishName(LEVEL.id);
    box.innerHTML = `<div class="result-empty"><strong>还没试跑</strong>
      <p>写好程序后，点「运行全部」看看做出来的菜。</p>${lastDish ? '<p class="last-dish"></p>' : ''}</div>`;
    if (lastDish) box.querySelector('.last-dish').textContent = `上次完成「${lastDish}」`;
  }
}

function renderStage() {
  if (LEVEL.chapter) {
    renderTripStage($('#stage'), S.world, LEVEL, S.stageMotion);
  } else if (LEVEL.id === 'l04' && S.world.served) {
    const image = dishArt();
    image.className = 'served-dish';
    $('#stage').replaceChildren(image);
  } else {
    renderWorld($('#stage'), getView(S.world));
  }
  renderResult();
}

const freshWorld = (scenario) => LEVEL.chapter ? createExpedition(scenario, S.choices) : createWorld(scenario);
const advanceWorld = (world, key) => LEVEL.chapter ? expeditionAction(world, key) : applyAction(world, key);
const readWorld = (world, key) => LEVEL.chapter ? expeditionCondition(world, key) : checkCondition(world, key);
const worldKey = (world) => LEVEL.chapter ? JSON.stringify(world) : cookingStateKey(world);
const judge = (trace, dishName, world = S.world) => LEVEL.judge({
  facts: LEVEL.chapter ? world : kitchenFacts(world), trace, dishName,
});

function failedRun(result, trace) {
  return {
    ok: false, title: '机器人停住了', symptom: result.message,
    where: '停在这里', guide: result.guide || '看看这一步以前，锅里是什么样子。',
    blameId: result.blockId, ...loopOverrunHint(LEVEL.id, result, trace),
  };
}

function checkAnotherSetup(verdict) {
  if (!verdict.ok && !verdict.needsName) return verdict;
  const alternative = LEVEL.scenarios.find((scenario) => scenario !== S.scenario);
  if (!alternative) return verdict;
  let alternateWorld = freshWorld(alternative);
  const check = createRunner({
    describe,
    onExec(key) {
      const result = advanceWorld(alternateWorld, key);
      alternateWorld = result.state;
      return result;
    },
    onCond: (key) => readWorld(alternateWorld, key),
    stateKey: () => worldKey(alternateWorld),
  });
  check.load(workspace);
  let outcome;
  while ((outcome = check.step()) === 'continue') { /* The runner bounds its own steps. */ }
  if (outcome === 'input') return verdict; // A customer must choose; a background check cannot answer for them.
  const other = check.state.result.ok
    ? judge(check.state.trace, undefined, alternateWorld)
    : failedRun(check.state.result, check.state.trace);
  if (!other.ok && !other.needsName) {
    S.scenario = alternative;
    S.world = alternateWorld;
    S.stageMotion = 'error';
    return { ...other, title: `${alternative.label}还有一步要改` };
  }
  S.verified = `同一份程序也通过了「${alternative.label}」${other.detail ? ' · ' + other.detail : ''}。`;
  return verdict;
}

function finishTrial(verdict, trace) {
  const v = verdict;
  const firstWin = v.ok && progress.award(LEVEL.id, LEVEL.stars, v.dishName);
  if (v.ok) {
    S.starsCurrent = progress.stars(LEVEL.id);
    updateStars();
  }
  if (!v.blameId && v.blameType) v.blameId = actionId(trace, v.blameType);
  S.verdict = v;
  markBlame(v.blameId, v.symptom);
  if (v.blameId && S.hintOn) focusBlock(v.blameId);
  renderStage();
  if (v.ok && (firstWin || S.runMode === 'all')) showWin(v, firstWin);
}
const runner = createRunner({
  describe,
  onExec(key) {
    const servedBefore = LEVEL.chapter ? S.world.served.length : 0;
    const { state, ...result } = advanceWorld(S.world, key);
    S.world = state;
    S.stageMotion = result.input ? 'wait' : !result.ok ? 'error'
      : LEVEL.chapter && S.world.served.length > servedBefore ? 'serve'
        : key.endsWith('_rotate') ? 'turn'
          : /_(cook|bake|steam|heat|soak|preheat|broth)$/.test(key) ? 'heat' : 'work';
    if (result.input) {
      renderStage();
      return result;
    }
    S.trace = { seen: result.message || '机器人做了一步' };
    renderStage();
    return result;
  },
  onCond(key) {
    const outcome = readWorld(S.world, key);
    if (outcome?.input && LEVEL.chapter) { S.stageMotion = 'wait'; renderStage(); }
    return outcome;
  },
  onInput(inputId, value) {
    S.world = LEVEL.chapter ? expeditionInput(S.world, inputId, value) : applyInput(S.world, inputId, value);
  },
  stateKey() { return worldKey(S.world); },
  onDecision({ op, key, pass, count, target }) {
    S.stageMotion = 'look';
    const seen = LEVEL.conditionStatus?.[key]?.[Number(pass)] ?? '检查条件';
    S.trace = op === 'repeat' ? { seen: `第 ${count}/${target} 次` } : {
      seen, next: op === 'if' ? (pass ? '走「如果」' : '走「否则」') : (pass ? '跳出循环' :
        (LEVEL.chapter ? '执行循环里的动作' : ({ pork_boiled: '再煮一轮', all_food_ready: '再做一次' })[key] ?? '再翻炒一次')),
    };
    renderStage();
  },
  onHighlight: highlight,
  onEnd(result, trace) {
    const verdict = result.ok ? checkAnotherSetup(judge(trace)) : failedRun(result, trace);
    finishTrial(verdict, trace);
  },
});

function runStatus() {
  if (runner.state.waiting) return ['paused', '等待选择'];
  if (S.playback) return ['running', '运行中'];
  if (S.verdict?.needsName) return ['step', '等待起菜名'];
  if (S.verdict) return S.verdict.ok ? ['passed', '试跑通过'] : ['failed', '试跑未通过'];
  if (S.paused) return ['paused', '已暂停'];
  if (runner.state.steps) return ['step', '单步试跑'];
  return ['idle', '等待试跑'];
}

function updateControls() {
  $('#btnRun').innerHTML = S.playback ? `${icon('pause')} 暂停` : `${icon('play')} 运行全部`;
  const waiting = Boolean(runner.state.waiting);
  $('#btnRun').disabled = waiting;
  $('#btnStep').disabled = Boolean(S.playback) || waiting || Boolean(LEVEL.chapter && S.verdict?.needsName);
  $('#btnClear').disabled = Boolean(S.playback) || waiting;
  const [state, label] = runStatus();
  $('#runStatus').dataset.state = state;
  if ($('#ptrLabel').textContent !== label) $('#ptrLabel').textContent = label;
  document.body.classList.toggle('playing', Boolean(S.playback));
  $('#ws').inert = Boolean(S.playback) || waiting;
}

function resetRun(fingerprint = fingerprintOf(workspace, describe)) {
  lastFingerprint = fingerprint;
  S.paused = false;
  S.runMode = null;
  S.world = freshWorld(S.scenario);
  S.verified = '';
  S.stageMotion = '';
  S.trace = null;
  S.verdict = null;
  markBlame(null);
  runner.load(workspace);
  toggleWsHint();
  renderStage();
  updateControls();
}

function readyToRun() {
  const fingerprint = fingerprintOf(workspace, describe);
  if (fingerprint !== lastFingerprint || runner.state.done || !runner.state.code.length) {
    resetRun(fingerprint);
  }
  if (runner.state.code.length) return true;
  S.trace = { seen: '先把第一个模块接在「开始」下面。' };
  renderResult();
  return false;
}

function doStep() {
  if (!S.playback && readyToRun()) {
    S.runMode = 'step';
    S.paused = false;
    if (runner.step() === 'input') promptOrder(false);
    updateControls();
  }
}

function stopPlayback() {
  if (!S.playback) return;
  S.playback = null;
  S.paused = !runner.state.done;
  updateControls();
}

async function doRun() {
  if (S.playback) {
    stopPlayback();
    return;
  }
  if (!readyToRun()) return;
  const token = {};
  S.runMode = 'all';
  S.paused = false;
  S.playback = token;
  updateControls();
  try {
    while (S.playback === token && !runner.state.done) {
      if (runner.step() === 'input') {
        promptOrder(true);
        break;
      }
      if (!runner.state.done) await new Promise((resolve) => setTimeout(resolve, S.trace?.next ? 285 : 155));
    }
  } finally {
    if (S.playback === token) stopPlayback();
  }
}

function modal(html, name = '') {
  const card = document.createElement('dialog');
  card.className = `dialog ${name}`;
  card.setAttribute('aria-labelledby', 'dialogTitle');
  card.innerHTML = html;
  document.body.append(card);
  card.addEventListener('close', () => card.remove(), { once: true });
  card.showModal();
  return card;
}

function promptOrder(resume) {
  const request = runner.state.waiting;
  const level = LEVEL;
  const dialog = modal(`<h2 class="dlg-title" id="dialogTitle">${request.question}</h2>
    <p class="dlg-text">${request.description ?? '你来扮演顾客。选甜口或咸口都可以，机器人会接着做。'}</p>
    <form method="dialog" class="dlg-actions">
      <button class="quiet" value="cancel">取消本次</button>
      ${request.options.map(({ value, label }) => `<button class="button primary" value="${value}">${label}</button>`).join('')}
    </form>`, 'small order-dialog');
  S.orderDialog = dialog;
  dialog.addEventListener('close', () => {
    if (S.orderDialog !== dialog || LEVEL !== level || runner.state.waiting !== request) return;
    S.orderDialog = null;
    const value = dialog.returnValue;
    if (!request.options.some((option) => option.value === value)) {
      resetRun();
      return;
    }
    const outcome = runner.answer(value);
    updateControls();
    if (outcome === 'input') promptOrder(resume);
    else if (resume && !runner.state.done) doRun();
  }, { once: true });
}

function showWin(verdict, firstWin) {
  const openDialog = $('dialog[open]');
  if (openDialog) {
    openDialog.addEventListener('close', () => {
      if (S.verdict === verdict) showWin(verdict, firstWin);
    }, { once: true });
    return;
  }
  const level = LEVEL;
  const next = levels[level.index];
  const dialog = modal(`<h2 class="dlg-title" id="dialogTitle">过关啦！</h2>
    ${level.id === 'l18' ? finaleImage() : ''}
    <div class="win-stars" aria-hidden="true">${icon('star').repeat(S.starsCurrent)}</div>
    <p class="win-gain">${firstWin ? '获得' : '本关已获'} ${S.starsCurrent} 颗星</p>
    ${verdict.dishName ? '<p class="dish-name"></p>' : ''}
    <p class="dlg-text">${verdict.text}</p>
    <form method="dialog" class="dlg-actions">
      <button class="button" value="continue">继续本关</button>
      <button class="button primary" value="next" autofocus>${next ? '下一关' : '返回地图'}</button>
    </form>`, 'win-dialog');
  if (verdict.dishName) dialog.querySelector('.dish-name').textContent = verdict.dishName;
  dialog.addEventListener('close', () => {
    if (LEVEL === level && dialog.returnValue === 'next') location.hash = next?.id ?? '';
  }, { once: true });
}

function doClear() {
  const dialog = modal(`<h2 class="dlg-title" id="dialogTitle">清空你的程序？</h2>
    <form method="dialog" class="dlg-actions"><button class="button" value="cancel" autofocus>再想想</button>
    <button class="button danger" value="clear">清空</button></form>`, 'small');
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'clear') return;
    const start = workspace.getTopBlocks(false).find((block) => block.type === 'kc_start');
    Blockly.Events.setGroup(true);
    try {
      start?.getNextBlock()?.dispose(false);
      workspace.getTopBlocks(false).filter((block) => block !== start).forEach((block) => block.dispose(false));
    } finally {
      Blockly.Events.setGroup(false);
    }
    if (start) fitProgram();
    else seedStart();
    resetRun();
    updateControls();
    persistProgram();
  }, { once: true });
}

function renderMap() {
  const last = progress.last();
  const recent = levels.find((level) => level.id === last);
  const section = (group, title) => `<section>
    <div class="map-section-head"><h2>${title}</h2><span>已通过 ${group.filter((level) => progress.stars(level.id)).length}/${group.length} 关</span></div>
    <div class="course-grid">${group.map((level) => {
      const earned = progress.stars(level.id);
      const chapter = level.chapter;
      return `<a class="course-card${chapter ? ' trip-card' : ''}" href="#${level.id}"><span class="course-number">第 ${level.index} 关${chapter
        ? ` <span class="course-country"><span aria-hidden="true">·</span> ${chapter.mapLabel ?? chapter.country}${tripFlag(chapter)}</span>` : ''}</span>
        ${chapter ? tripThumbnail(level) : `<img src="${kitchenArt[level.art]}" alt="" class="course-art">`}
        <strong>${level.title}</strong>
        <span class="course-stars${earned ? ' earned' : ''}" aria-label="已获得 ${earned} 颗星，可获得 ${level.stars} 颗星">${icon('star').repeat(level.stars)}</span></a>`;
    }).join('')}</div></section>`;
  const stamps = expeditionLevels.filter((level) => progress.stars(level.id));
  const passport = `<details class="trip-passport reference"><summary>我的美食护照 · ${stamps.length}/${expeditionLevels.length} 枚章</summary>
      ${stamps.length ? `<ul>${stamps.map(({ id, chapter }) =>
        `<li><a href="#${id}">${chapter.country}</a> · ${chapter.stamp}</li>`).join('')}</ul>`
        : '<p>去第 9 关打开邀请函。每学会一道世界美食，回来就能看到你的厨房笔记。</p>'}</details>`;
  const resume = recent ? `<a class="button primary" href="#${recent.id}">回到第 ${recent.index} 关 ${icon('arrow')}</a>` : '';
  let mapActions = resume;
  if (__PLATFORM_BUNDLE__) {
    const sharecode = location.protocol === 'file:' ? null : new URLSearchParams(location.search).get('sharecode');
    const search = sharecode ? `?${new URLSearchParams({ sharecode })}` : '';
    mapActions = `<div class="map-actions"><a class="button" href="index.html${search}">返回课程总览</a>${resume}</div>`;
  }
  const lessonMap = $('#mapPage');
  lessonMap.innerHTML = `<div class="map-intro">
    <div><p class="map-course">第 2 课</p><h1 id="mapTitle" tabindex="-1">机器人厨房</h1>
      <p>挑一道菜，写程序教机器人做菜。</p></div>
    ${mapActions}
  </div>
  ${section(originalLevels, '机器人厨房 · 基础八关')}
  ${section(expeditionLevels, '世界美食大赛 · 十站旅程')}
  ${passport}`;
}

function openLevelMap() {
  const items = levels.map((level) => {
    const current = level === LEVEL;
    const earned = progress.stars(level.id);
    return `<button type="button" data-level="${level.id}" class="lv-item ${current ? 'cur' : ''} ${earned ? 'done' : ''}"
      ${current ? 'aria-current="true"' : ''}><strong>${level.index}</strong>
      <span class="lv-name">${level.title} · ${(earned ? '★' : '☆').repeat(level.stars)}</span></button>`;
  }).join('');
  const dialog = modal(`<h2 class="dlg-title" id="dialogTitle">选一关</h2>
      <div class="lv-grid">${items}</div>
      <form method="dialog" class="dlg-actions"><a href="#" class="button">关卡地图</a>
        <button class="button" autofocus>返回本关</button></form>`);
  dialog.onclick = (event) => {
    const button = event.target.closest('[data-level]');
    if (!button) return;
    dialog.close();
    if (button.dataset.level !== LEVEL.id) location.hash = button.dataset.level;
  };
}

function openParentMenu() {
  modal(`<h2 class="dlg-title" id="dialogTitle">家长 · ${learner}</h2>
    <form method="dialog">
      <div class="learner-options">
        <button type="button" class="quiet" disabled>学习记录（未开放）</button>
        <button type="button" class="quiet" disabled>设置（未开放）</button>
      </div>
      <div class="dlg-actions"><button class="button" autofocus>关闭</button></div>
    </form>`);
}

function openTaskHelp() {
  modal(`<h2 class="dlg-title" id="dialogTitle">任务说明</h2>
    <section class="task-help">
      <h3>${LEVEL.title}</h3>
      <p class="dlg-text">${LEVEL.brief.require}<br>${LEVEL.brief.goal}</p>
      ${LEVEL.chapter ? flowHint(LEVEL) : `<details class="reference"><summary>提示做法</summary>
        <ol>${LEVEL.design.reference.map((line) => `<li>${line}</li>`).join('')}</ol>
      </details>`}
    </section>
    <form method="dialog" class="dlg-actions"><button class="button primary" autofocus>继续编程</button></form>`);
}

function toggleWsHint() {
  $('#wsHint').hidden = workspace.getAllBlocks(false).some((block) => block.type !== 'kc_start');
}

let lastFingerprint = '';
function watchProgram(event) {
  if (!workspace || event.workspaceId !== workspace.id || !['create', 'delete', 'move', 'change'].includes(event.type)) return;
  if (event.type === 'move' || event.type === 'create') anchorProgram();
  else if (event.type === 'delete') workspace.scroll(0, workspace.scrollY, false);
  if (event.type === 'move' && event.newParentId) {
    const moved = workspace.getBlockById(event.blockId);
    revealWideBlock(moved?.type === 'kc_repeat_until' ? moved : workspace.getBlockById(event.newParentId));
  }
  persistProgram();
  toggleWsHint();
  const fingerprint = fingerprintOf(workspace, describe);
  if (fingerprint === lastFingerprint) return;
  stopPlayback();
  resetRun(fingerprint);
}

function persistProgram() {
  if (!workspace || !LEVEL) return;
  progress.saveProgram(LEVEL.id, Blockly.serialization.workspaces.save(workspace));
}

function route() {
  const next = levels.find((level) => '#' + level.id === location.hash) ?? null;
  if (next && next === LEVEL) return;
  stopPlayback();
  S.orderDialog = null;
  S.verdict = null;
  $('dialog[open]')?.close();
  persistProgram();
  exampleWorkspace?.dispose();
  exampleWorkspace = null;
  if (workspace) {
    workspace.dispose();
    workspace = null;
  }
  markedId = null;
  lastFingerprint = '';
  LEVEL = next;
  document.body.classList.toggle('expedition-page', Boolean(LEVEL?.chapter));
  $('#mapPage').hidden = Boolean(LEVEL);
  $('#taskPage').hidden = true;
  $('#codePage').hidden = true;
  document.body.classList.remove('playing');
  if (!LEVEL) {
    if (location.hash) history.replaceState(null, '', location.href.split('#')[0]);
    document.title = '机器人厨房';
    renderTopbar();
    renderMap();
    $('#mapTitle').focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return;
  }
  Object.assign(S, {
    page: 'task', plan: ['', '', ''], scenario: LEVEL.scenarios[0], verified: '', stageMotion: '', choices: cleanChoices(LEVEL, progress.choices(LEVEL.id)),
    starsCurrent: progress.stars(LEVEL.id), paletteOpen: true, category: 0,
  });
  progress.remember(LEVEL.id);
  $('#kitchenTitle').textContent = LEVEL.title;
  setPalette(true);
  document.title = '机器人厨房 · ' + LEVEL.title;
  renderTask();
  switchPage('task');
}

function boot() {
  document.body.classList.add('kitchen-course');
  const paletteTitle = $('.palette-head h2');
  const paletteHeading = document.createElement('div');
  const paletteToggle = $('#btnPalette');
  paletteHeading.className = 'palette-heading';
  paletteTitle.before(paletteHeading);
  paletteHeading.append(paletteTitle, paletteToggle);
  paletteToggle.classList.add('palette-icon');
  setPalette(true);
  $('#btnTaskHelp').insertAdjacentHTML('afterbegin', icon('book'));
  $('#btnTaskHelp').onclick = openTaskHelp;
  $('#btnPalette').onclick = () => setPalette(!S.paletteOpen);
  $('#btnStep').onclick = doStep;
  $('#btnRun').onclick = doRun;
  $('#btnClear').onclick = doClear;
  $('#hintToggle').checked = S.hintOn;
  $('#hintToggle').onchange = (event) => {
    S.hintOn = event.target.checked;
    markBlame(S.verdict?.blameId, S.verdict?.symptom);
    renderResult();
  };
  function resizeProgram() {
    if (!workspace) return;
    workspace.setScale(programScale());
    if (S.page === 'code') workspace.scroll(0, workspace.scrollY, false);
  }
  narrow.addEventListener('change', resizeProgram);
  tight.addEventListener('change', resizeProgram);
  window.addEventListener('resize', () => {
    if (LEVEL && S.page === 'task') renderExample();
    if (workspace && S.page === 'code') {
      Blockly.svgResize(workspace);
      workspace.scroll(0, workspace.scrollY, false);
    }
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('pagehide', persistProgram);
  window.addEventListener('storage', () => {
    if (LEVEL) S.starsCurrent = progress.stars(LEVEL.id);
    else renderMap();
    updateStars();
  });
  route();
  if (__DEBUG__) window.__P1__ = {
    Blockly, get workspace() { return workspace; }, get level() { return LEVEL; },
    state: S, runner, execStep: doStep, execAll: doRun, clearAll: doClear,
    switchPage, resetRun, fingerprint: () => fingerprintOf(workspace, describe),
    topBlock: () => topBlockOf(workspace, describe), judge: () => judge(runner.state.trace),
    fitProgram, toggleWsHint, persistProgram,
  };
}

boot();
