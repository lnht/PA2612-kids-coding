import * as Blockly from 'blockly/core';
import { registerBlocks, buildToolbox } from './platform/blocks.js';
import { START_INSET, createProgramWorkspace, selectProgramCategory, bindProgramFilters, bindProgramDelete, createProgramPreview, sizeProgramPreview } from './platform/editor.js';
import { createRunner, fingerprintOf, topBlockOf } from './platform/engine.js';
import { createWorld, applyAction, applyInput, checkCondition, getView, kitchenFacts, cookingStateKey } from './world/kitchen.js';
import { kitchenArt, kitchenBlocks } from './kitchen-blocks.js';
import { burgerStack, renderWorld } from './kitchen-view.js';
import { actionId } from './levels/evidence.js';
import { levels } from './levels/index.js';
import { icon, modal, openLessonPicker, renderLessonMap, renderLessonTopbar, updateLessonStars } from './platform/lesson-shell.js';
import { createProgress } from './progress.js';

const describeBlock = registerBlocks(kitchenBlocks);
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
const S = {
  page: 'task',
  plan: ['', '', ''],
  world: null,
  scenario: null,
  scenarioResults: {},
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

function totalStars() {
  return levels.reduce((sum, level) => sum + progress.stars(level.id), 0);
}

function updateStars() {
  updateLessonStars(S.starsCurrent, LEVEL?.stars, totalStars());
}

function renderTopbar() {
  renderLessonTopbar($('#topbar'), {
    title: '机器人厨房', level: LEVEL, count: LEVEL_COUNT, page: S.page,
    earned: S.starsCurrent, total: totalStars(), onPage: switchPage, onPicker: openLevelMap,
  });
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
  if (!exampleWorkspace) exampleWorkspace = createProgramPreview(host, [exampleChain(LEVEL.design.concept.example)]);
  sizeProgramPreview(host, exampleWorkspace);
}

function renderTask() {
  const { design } = LEVEL;
  $('#taskPage').innerHTML = `
    <aside class="task-brief">
      <h1 id="taskTitle" tabindex="-1">${LEVEL.title}</h1>
      <p>${LEVEL.brief.require}<br>${LEVEL.brief.goal}</p>
    </aside>
    <section class="task-design" aria-labelledby="designTitle">
      <h2 id="designTitle">${LEVEL.design.question}</h2>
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

function switchPage(id) {
  if (!LEVEL || !Object.hasOwn(pages, id)) return;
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
const collapsiblePalette = window.matchMedia(
  '(max-width: 650px), (min-width: 670px) and (max-width: 780px) and (max-height: 560px)',
);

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
  toggle.textContent = open ? '收起模块' : '展开模块';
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
  if (!block || S.page !== 'code' || !S.paletteOpen || !collapsiblePalette.matches) return;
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
      <p class="res-text">${v.text}</p></div>`;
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
    const style = v.next ? 'waiting' : 'bad';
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

function renderScenarioProgress() {
  const panel = $('#scenarioProgress');
  const cases = LEVEL.resultScenarios ?? [];
  panel.hidden = !cases.length;
  if (!cases.length) {
    panel.replaceChildren();
    return;
  }
  const selectable = LEVEL.scenarios.length > 1;
  panel.innerHTML = cases.map(({ id, label }) => {
    const detail = S.scenarioResults[id]?.detail ?? '待试跑';
    return selectable
      ? `<button class="scenario-chip" type="button" data-scenario="${id}" aria-pressed="${S.scenario.id === id}" ${S.playback || runner.state.waiting ? 'disabled' : ''}><strong>${label}</strong><span>${detail}</span></button>`
      : `<div class="scenario-chip"><strong>${label}</strong><span>${detail}</span></div>`;
  }).join('');
}

function renderStage() {
  if (LEVEL.id === 'l04' && S.world.served) {
    const image = dishArt();
    image.className = 'served-dish';
    $('#stage').replaceChildren(image);
  } else {
    renderWorld($('#stage'), getView(S.world));
  }
  renderResult();
}

const judge = (trace, dishName) => LEVEL.judge({
  facts: kitchenFacts(S.world), trace, scenarioId: S.scenario.id, scenarioResults: S.scenarioResults, dishName,
});

function finishTrial(verdict, trace) {
  const v = verdict;
  if (v.record) S.scenarioResults[v.record.id] = v.record;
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
    const { state, ...result } = applyAction(S.world, key);
    S.world = state;
    S.trace = { seen: result.message || '机器人做了一步' };
    renderStage();
    return result;
  },
  onCond(key) { return checkCondition(S.world, key); },
  onInput(inputId, value) { S.world = applyInput(S.world, inputId, value); },
  stateKey() { return cookingStateKey(S.world); },
  onDecision({ op, key, pass, count, target }) {
    const seen = LEVEL.conditionStatus?.[key]?.[Number(pass)] ?? '检查条件';
    S.trace = op === 'repeat' ? { seen: `第 ${count}/${target} 次` } : {
      seen, next: op === 'if' ? (pass ? '走「如果」' : '走「否则」') : (pass ? '跳出循环' :
        ({ pork_boiled: '再煮一下', all_food_ready: '再做一次' })[key] ?? '再炒一下'),
    };
    renderStage();
  },
  onHighlight: highlight,
  onEnd(result, trace) {
    const v = result.ok ? judge(trace) : {
      ok: false,
      title: '机器人停住了',
      symptom: result.message,
      where: '停在这里',
      guide: result.guide || '看看这一步以前，锅里是什么样子。',
      blameId: result.blockId,
    };
    finishTrial(v, trace);
  },
});

function runStatus() {
  if (runner.state.waiting) return ['paused', '等待选择'];
  if (S.playback) return ['running', '运行中'];
  if (S.verdict?.needsName) return ['step', '等待起菜名'];
  if (S.verdict?.next) return ['step', '还需试跑'];
  if (S.verdict) return S.verdict.ok ? ['passed', '试跑通过'] : ['failed', '试跑未通过'];
  if (S.paused) return ['paused', '已暂停'];
  if (runner.state.steps) return ['step', '单步试跑'];
  return ['idle', '等待试跑'];
}

function updateControls() {
  $('#btnRun').innerHTML = S.playback ? `${icon('pause')} 暂停` : `${icon('play')} 运行全部`;
  const waiting = Boolean(runner.state.waiting);
  $('#btnRun').disabled = waiting;
  $('#btnStep').disabled = Boolean(S.playback) || waiting;
  $('#btnClear').disabled = Boolean(S.playback) || waiting;
  const [state, label] = runStatus();
  $('#runStatus').dataset.state = state;
  if ($('#ptrLabel').textContent !== label) $('#ptrLabel').textContent = label;
  document.body.classList.toggle('playing', Boolean(S.playback));
  $('#ws').inert = Boolean(S.playback) || waiting;
  renderScenarioProgress();
}

function resetRun(fingerprint = fingerprintOf(workspace, describe)) {
  if (fingerprint !== lastFingerprint) S.scenarioResults = {};
  lastFingerprint = fingerprint;
  S.paused = false;
  S.runMode = null;
  S.world = createWorld(S.scenario);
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

function promptOrder(resume) {
  const request = runner.state.waiting;
  const level = LEVEL;
  const dialog = modal(`<h2 class="dlg-title" id="dialogTitle">${request.question}</h2>
    <p class="dlg-text">机器人会走符合这一单口味的那条路。</p>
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
    S.scenarioResults = {};
    updateControls();
    persistProgram();
  }, { once: true });
}

function renderMap() {
  renderLessonMap($('#mapPage'), {
    title: '机器人厨房', course: '第 2 课', prompt: '挑一道菜，写程序教机器人做菜。',
    levels, recent: levels.find((level) => level.id === progress.last()), stars: progress.stars,
    image: (level) => kitchenArt[level.art],
  });
}

function openLevelMap() {
  openLessonPicker({
    levels, current: LEVEL, stars: progress.stars, onSelect: (id) => { location.hash = id; },
  });
}

function openTaskHelp() {
  modal(`<h2 class="dlg-title" id="dialogTitle">任务说明</h2>
    <section class="task-help">
      <h3>${LEVEL.title}</h3>
      <p class="dlg-text">${LEVEL.brief.require}<br>${LEVEL.brief.goal}</p>
      <details class="reference"><summary>提示做法</summary>
        <ol>${LEVEL.design.reference.map((line) => `<li>${line}</li>`).join('')}</ol>
      </details>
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
    page: 'task', plan: ['', '', ''], scenario: LEVEL.scenarios[0], scenarioResults: {},
    starsCurrent: progress.stars(LEVEL.id), paletteOpen: true, category: 0,
  });
  progress.remember(LEVEL.id);
  $('.code-main').classList.remove('palette-closed');
  $('#btnPalette').textContent = '收起模块';
  $('#btnPalette').setAttribute('aria-expanded', 'true');
  document.title = '机器人厨房 · ' + LEVEL.title;
  renderTask();
  switchPage('task');
}

function boot() {
  $('#btnTaskHelp').insertAdjacentHTML('afterbegin', icon('book'));
  $('#btnTaskHelp').onclick = openTaskHelp;
  $('#btnPalette').onclick = () => setPalette(!S.paletteOpen);
  $('#btnStep').onclick = doStep;
  $('#btnRun').onclick = doRun;
  $('#btnClear').onclick = doClear;
  $('#scenarioProgress').onclick = (event) => {
    const id = event.target.closest('[data-scenario]')?.dataset.scenario;
    const next = LEVEL.scenarios.find((scenario) => scenario.id === id);
    if (!next || next === S.scenario || S.playback || runner.state.waiting) return;
    S.scenario = next;
    resetRun();
    $(`[data-scenario="${id}"]`)?.focus();
  };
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
  collapsiblePalette.addEventListener('change', (event) => {
    if (workspace && !event.matches && !S.paletteOpen) setPalette(true);
  });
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
