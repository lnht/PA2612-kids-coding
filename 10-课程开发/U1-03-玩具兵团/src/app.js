import * as Blockly from 'blockly/core';
import { registerBlocks, buildToolbox, THEME } from '../../program-modules/blocks.js';
import { createProgramWorkspace, bindProgramFilters, bindProgramDelete, selectProgramCategory, createProgramPreview, sizeProgramPreview } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/editor.js';
import { blockKey, fingerprintOf } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/engine.js';
import { createEventRunner } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/events.js';
import { icon, modal, openLessonPicker, renderLessonTopbar, updateLessonStars } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/lesson-shell.js';
import { definitions, levels, messageName, roleNames } from './level.js';
import { scopedBlock, typeFor } from './levels/scripts.js';
import { actorType, applyAction, createWorld, directions, enemyNames, inspect, noteReport } from './world.js';
import { judge } from './levels/judge.js';
import { renderCourseMap, renderHelp, renderPickerLevels, renderTask } from './pages.js';
import { mountStage } from './stage.js';
import { stageArt as art, rewardStar } from './stage-art.js';
import courseWordmark from './assets/course-wordmark.webp';
import stylesheet from './bridge.css';
import taskStyles from './task.css';
import typeStyles from './typography.css';
import pickerStyles from './picker.css';

const $ = (selector) => document.querySelector(selector);
const renderRewardStar = () => '<span class="reward-star" aria-hidden="true"><img src="' + rewardStar +
  '" alt="">' + icon('star') + '</span>';
const describe = registerBlocks(definitions);
const scrollbarWidth = 19;
Blockly.Scrollbar.scrollbarThickness = scrollbarWidth;
const storageKey = 'toy-brigade-u1-03-v1';
const progress = { drafts: {}, trials: {}, stars: {}, last: null };
try { Object.assign(progress, JSON.parse(localStorage.getItem(storageKey)) ?? {}); } catch {}
const save = () => {
  try { localStorage.setItem(storageKey, JSON.stringify(progress)); } catch {}
};
const statuses = {
  idle: '等待试跑', running: '运行中', step: '单步试跑', paused: '已暂停', passed: '试跑通过', failed: '试跑未通过',
};
const layout = { width: 250, inset: 8, top: 12 };
const typographyPilot = 'stair-hill';
// Blockly's theme uses points for SVG text. Scale its 16 pt labels to 14 CSS px.
const pilotBlockScale = 14 / (THEME.fontStyle.size * (96 / 72));
const trace = [];
const scriptTrails = [];
const sent = new Set();
const received = new Set();
const previews = new Map();
let route, level, scenario, stage, world, workspace, active, blamed, verdict, runSignature, timer, helpDialog;
let starterBlock;
let category = 0;
let paletteOpen = false;
let status = 'idle';

const sheet = document.createElement('style');
sheet.textContent = [stylesheet, taskStyles, typeStyles, pickerStyles].join('\n');
document.head.append(sheet);
document.body.classList.add('bridge-sample');
document.body.style.setProperty('--program-scrollbar-width', scrollbarWidth + 'px');
document.title = '第 3 课 · 玩具兵团';
$('#wsHint').hidden = true;
$('.hint-toggle').hidden = true;
$('.stage-col').setAttribute('aria-label', '棋盘与运行结果');
$('#btnClear').textContent = '重置';
const paletteButton = $('#btnPalette');
const paletteHead = $('.palette-head');
const paletteTitle = Object.assign(document.createElement('div'), { className: 'palette-title' });
paletteHead.prepend(paletteTitle);
paletteTitle.append(paletteHead.querySelector('h2'), paletteButton);
const moduleFilters = paletteHead.querySelector('.filters');
moduleFilters.id = 'moduleFilters';
paletteButton.setAttribute('aria-controls', 'moduleFilters');
const editorSubhead = Object.assign(document.createElement('div'), { className: 'editor-subhead' });
const laneLabels = Object.assign(document.createElement('div'), { className: 'lane-labels' });
laneLabels.setAttribute('aria-label', '角色泳道');
editorSubhead.append(moduleFilters, laneLabels);
$('.editor-canvas').before(editorSubhead);
$('#btnTaskHelp').insertAdjacentHTML('afterbegin', icon('book'));
const laneX = (index) => layout.inset + layout.width * index;
const nameOf = (actor) => level.roleNames?.[actor] ?? roleNames[actor];
const artOf = (actor) => art.teams.green[actorType(level.board, actor)].src;
const taskVisuals = { nameOf, artOf };
const namesForStage = () => Object.fromEntries(level.roles.map((actor) => [actor, nameOf(actor)]));
// A nested condition with two icons must still fit a four-role lane on narrow screens.
const minEditorScale = () => level.roles.length === 4 ? 0.32 : 0.5;
const actorAt = (x) => level.roles[Math.min(Math.max(Math.floor(x / layout.width), 0), level.roles.length - 1)];
const isEventRoot = (block) => ['start', 'receive'].includes(describe(block.type)?.kind);
const starterGuidance = () => '把第一条指令接到' + nameOf(level.starterActor) + '的「开始」下面。';
function sizeExample(host, preview) {
  const followsTypeSpec = level.id === typographyPilot || host.closest('.task-type-preview');
  const maxScale = followsTypeSpec ? pilotBlockScale : host.hasAttribute('data-example') ? 1.12 : 0.8;
  sizeProgramPreview(host, preview, maxScale);
}

function programScripts() {
  return workspace.getTopBlocks(false).filter((root) => isEventRoot(root) && (root !== starterBlock || root.getNextBlock()))
    .map((root) => ({ root, actor: root.data }))
    .sort((a, b) => level.roles.indexOf(a.actor) - level.roles.indexOf(b.actor));
}

function arrangeLanes() {
  if (workspace.isDragging()) return;
  const topBlocks = workspace.getTopBlocks(false);
  for (const block of topBlocks) {
    if (!level.roles.includes(block.data)) block.data = actorAt(block.getRelativeToSurfaceXY().x);
  }
  Blockly.Events.disable();
  try {
    level.roles.forEach((actor, lane) => {
      const topOf = (block) => block.getRelativeToSurfaceXY().y;
      let bottom = layout.top - 14;
      const blocks = topBlocks.filter((item) => item.data === actor)
        .sort((a, b) => Number(b === starterBlock) - Number(a === starterBlock) || topOf(a) - topOf(b));
      for (const block of blocks) {
        const { x, y } = block.getRelativeToSurfaceXY();
        const top = block === starterBlock ? layout.top : Math.max(y, bottom + 14);
        if (x !== laneX(lane) || y !== top) block.moveBy(laneX(lane) - x, top - y);
        bottom = top + block.getHeightWidth().height;
      }
    });
  } finally {
    Blockly.Events.enable();
  }
  workspace.resizeContents();
}

function resizeEditor() {
  if (!workspace || $('#codePage').hidden) return;
  const canvas = $('.editor-canvas');
  Blockly.svgResize(workspace);
  const paletteWidth = paletteOpen ? workspace.getToolbox().getFlyout().getWidth() : 0;
  const usableWidth = Math.max(1, canvas.clientWidth - paletteWidth - scrollbarWidth);
  const nominalWidth = Math.max(level.roles.length === 3 ? 300 : 236, ...workspace.getTopBlocks(false).map((root) => root.getHeightWidth().width + layout.inset * 2));
  const maxScale = level.id === typographyPilot ? pilotBlockScale : matchMedia('(min-width: 1500px)').matches ? 0.94 : 0.69;
  const scale = Math.min(maxScale, Math.max(minEditorScale(), usableWidth / (level.roles.length * nominalWidth)));
  if (Math.abs(workspace.scale - scale) > 0.001) workspace.setScale(scale);
  layout.width = usableWidth / (level.roles.length * workspace.scale);
  editorSubhead.style.setProperty('--lane-left', paletteOpen ? paletteWidth + 'px' : 'var(--palette-rail)');
  canvas.querySelectorAll('.lane-divider').forEach((divider, index) => {
    divider.style.setProperty('--lane-boundary', paletteWidth + (index + 1) * usableWidth / level.roles.length + 'px');
  });
  arrangeLanes();
  workspace.scroll(0, workspace.scrollY, false);
}

function selectCategory(index) {
  category = index;
  selectProgramCategory(workspace, moduleFilters, index);
}

function setPalette(open) {
  paletteOpen = open;
  $('#codePage').classList.toggle('palette-visible', open);
  $('.code-main').classList.toggle('palette-closed', !open);
  const label = open ? '收起模块' : '展开模块';
  paletteButton.setAttribute('aria-label', label);
  paletteButton.setAttribute('aria-expanded', String(open));
  paletteButton.title = label;
  paletteButton.innerHTML = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M9 4v16 M' +
    (open ? '16.5 9l-3 3 3 3' : '13.5 9l3 3-3 3') + '"/></svg>';
  if (open) selectCategory(category);
  else workspace.getToolbox().clearSelection();
  resizeEditor();
}

function signature(scripts = programScripts(), includeActors = true) {
  return JSON.stringify(scripts.map(({ root, actor }) => {
    const parts = [root.isEnabled(), blockKey(root, describe(root.type)), JSON.parse(fingerprintOf(workspace, describe, root))];
    return includeActors ? [actor, ...parts] : parts;
  }), (key, value) => key === 'id' ? undefined : value);
}

function mountExamples(container) {
  for (const host of container.querySelectorAll('[data-teaching]')) {
    if (previews.has(host)) continue;
    const { teaching, example } = host.dataset;
    const blocks = level.teaching[Number(teaching)][2];
    const visible = example === undefined ? blocks : [blocks[Number(example)]];
    const preview = createProgramPreview(host, visible.map((block) => scopedBlock(level, block)));
    previews.set(host, preview);
    sizeExample(host, preview);
  }
}

function removeExamples(container) {
  for (const [host, preview] of previews) {
    if (!container.contains(host)) continue;
    preview.dispose();
    previews.delete(host);
  }
}

function knowsBlock(block) {
  return !block || (describe(block.type) && knowsBlock(block.next?.block) &&
    Object.values(block.inputs ?? {}).every((input) => knowsBlock(input.block) && knowsBlock(input.shadow)));
}

function ensureStarter() {
  const candidates = workspace.getTopBlocks(true).filter((block) =>
    block.type === 'toy_start' && block.data === level.starterActor && block.isEnabled());
  starterBlock = candidates.find((block) => !block.isMovable() && !block.isDeletable()) ?? candidates[0];
  if (!starterBlock) {
    starterBlock = workspace.newBlock('toy_start');
    starterBlock.data = level.starterActor;
    starterBlock.initSvg();
    starterBlock.render();
  }
  starterBlock.setMovable(false);
  starterBlock.setDeletable(false);
  starterBlock.contextMenu = false;
  starterBlock.getSvgRoot().classList.add('lesson-starter');
}

function loadProgram(draft) {
  if (draft?.blocks?.blocks?.some((block) => !knowsBlock(block))) {
    throw new Error('Saved program uses retired blocks');
  }
  Blockly.Events.disable();
  try {
    Blockly.serialization.workspaces.load(draft ?? {}, workspace);
    const previous = new Map(level.scripts.map(({ id, actor }) => [id, actor]));
    for (const block of workspace.getTopBlocks(false)) {
      if (level.roles.includes(block.data)) continue;
      const id = block.id.startsWith('script-') ? block.id.slice(7) : '';
      block.data = previous.get(id) ?? level.legacyOwners?.[id] ?? actorAt(block.getRelativeToSurfaceXY().x);
    }
    const trial = draft && progress.trials[level.id];
    const oldScripts = trial ? programScripts() : [];
    ensureStarter();
    resizeEditor();
    workspace.scroll(0, 0, false);
    workspace.clearUndo();
    if (trial && (trial.signature === signature(oldScripts) || trial.signature === signature(oldScripts, false))) {
      trial.signature = signature();
    }
  } finally {
    Blockly.Events.enable();
  }
}

function keepDraft() {
  progress.drafts[level.id] = Blockly.serialization.workspaces.save(workspace);
  save();
}

function record(kind, actor, text) {
  trace.push({ kind, actor, text });
}

function actionDetail(actor, key, amount, target, result) {
  const name = nameOf(actor);
  const cell = world.actors[actor].cell;
  if (Object.hasOwn(directions, key)) return name + '向' + directions[key].label + '移动 ' + amount + ' 格，到 ' + cell + '。';
  if (key === 'build') return '士兵在 ' + world.board.build + ' 架好桥。';
  if (key === 'shell') return name + '发射炮弹，清除 ' + result.target + ' 的' + enemyNames[result.enemy] + '。';
  if (key === 'missile') return name + '清除 ' + target + ' 的' + enemyNames[result.enemy] + '。导弹剩 ' + world.ammo + ' 枚。';
  return '士兵到达 ' + world.board.flag + '，夺旗成功。';
}

function focusBlock(id) {
  const block = workspace.getBlockById(id);
  if (!block?.getSvgRoot()) return;
  const bounds = block.getSvgRoot().getBoundingClientRect();
  const canvas = $('#ws').getBoundingClientRect();
  if (bounds.top < canvas.top || bounds.top > canvas.bottom - 50) {
    const view = workspace.getMetricsManager().getViewMetrics();
    const scroll = workspace.getMetricsManager().getScrollMetrics();
    const next = workspace.scrollY - (bounds.top - canvas.top - 14);
    workspace.scroll(0, Math.max(view.height - scroll.height, Math.min(0, next)), false);
  }
}

const runner = createEventRunner({
  describe,
  onExec(actor, key, amount, _id, target) {
    active = actor;
    const result = applyAction(world, actor, key, amount, target);
    if (result.ok) {
      if (result.path) stage.animate(actor, result.path);
      if (key === 'shell' || key === 'missile') stage.showShot(world.actors[actor].cell, result.target ?? target, key);
      record(key, actor, actionDetail(actor, key, amount, target, result));
    }
    return result;
  },
  onCond(actor, key, target) {
    active = actor;
    const result = inspect(world, actor, key, target);
    if (!result.ok) return result;
    const checked = key === 'lastReport' ? '查看「' + messageName[target] + '」是不是第二份回执' :
      '查看 ' + target + '：' + (enemyNames[result.enemy] ?? '空地');
    record('check', actor, nameOf(actor) + checked + '，条件' + (result.pass ? '成立。' : '不成立。'));
    return result.pass;
  },
  onDecision(actor, { op, count, target }) {
    if (op !== 'repeat') return;
    active = actor;
    record('repeat', actor, nameOf(actor) + '开始第 ' + count + ' 次重复，共 ' + target + ' 次。');
  },
  onScriptEnd(actor, runTrace, root) {
    scriptTrails.push({ actor, trigger: blockKey(root, describe(root.type)), trace: runTrace });
  },
  onMessage(actor, key, receivers, blockId) {
    active = actor;
    sent.add(key);
    const signal = '「' + messageName[key] + '」';
    record('send', actor, nameOf(actor) + '广播' + signal + '。');
    const report = noteReport(world, actor, key);
    if (!report.ok) {
      blamed = blockId;
      const detail = nameOf(actor) + '：' + report.message;
      world.error ||= detail;
      record('blocked', actor, detail);
    }
    for (const target of receivers) {
      received.add(target);
      record('receive', target, nameOf(target) + '收到' + signal + '。');
    }
  },
  onError(actor, message, blockId) {
    active = actor;
    blamed = blockId;
    const detail = nameOf(actor) + '：' + message;
    world.error ||= detail;
    record('blocked', actor, detail);
  },
  onHighlight(id) {
    workspace.highlightBlock(id);
    focusBlock(id);
  },
});

function winners() {
  const trial = progress.trials[level.id];
  return trial?.signature === signature() ? trial.passed : [];
}

function render() {
  stage.render(world, namesForStage(), active);
  document.querySelectorAll('.lane-labels [data-actor]').forEach((header) => {
    const actor = header.dataset.actor;
    header.dataset.active = String(active === actor);
    header.dataset.received = String(received.has(actor));
  });
  $('#runStatus').dataset.state = status;
  $('#ptrLabel').textContent = verdict?.ok && !verdict.earned ? '布置 ' + scenario.id + ' 通过' : statuses[status];
  const playing = status === 'running';
  $('#ws').inert = playing;
  $('#btnRun').innerHTML = playing ? icon('pause') + ' 暂停' : icon('play') + (status === 'paused' ? ' 继续' : ' 运行全部');
  for (const id of ['btnStep', 'btnClear', 'btnPalette']) $('#' + id).disabled = playing;
  const choices = $('#scenarioProgress');
  choices.hidden = level.scenarios.length === 1;
  if (!choices.hidden) {
    const passed = winners();
    for (const button of choices.querySelectorAll('button')) {
      const id = button.dataset.scenario;
      button.textContent = '布置 ' + id + (passed.includes(id) ? ' ✓' : '');
      button.disabled = playing;
      button.setAttribute('aria-pressed', String(scenario.id === id));
    }
  }
  const panel = $('#resultBody');
  if (!trace.length && !verdict) {
    const hasProgram = programScripts().some(({ root }) => root.getNextBlock());
    const next = hasProgram
      ? (level.readyText ?? '运行前先想一想，谁会先出发。') + '可以先点「执行一步」。'
      : starterGuidance();
    panel.innerHTML = '<div class="result-empty"><strong>等待试跑</strong><p>' + next + '</p></div>';
    return;
  }
  const log = '<ol class="bridge-log" aria-label="运行记录">' + trace.map(({ kind, actor, text }) =>
    '<li data-event="' + kind + '" data-actor="' + actor + '">' + text + '</li>').join('') + '</ol>';
  const heading = verdict?.text ?? '运行记录';
  const badge = verdict?.earned ? '<span class="res-stars" role="img" aria-label="本次获得 ' + verdict.earned +
    ' 颗星">' + renderRewardStar().repeat(verdict.earned) + '</span>' : '';
  const locate = blamed ? '<button type="button" class="res-where" id="locateProblem">定位出错模块</button>' : '';
  const nextLevel = levels[level.index];
  const advance = verdict?.earned ? '<a class="next-mission" href="#' + (nextLevel?.id ?? 'map') + '">' +
    (nextLevel ? '去下一关 →' : '返回关卡地图') + '</a>' : '';
  panel.innerHTML = '<div class="feedback' + (verdict && !verdict.ok ? ' bad' : '') + '">' +
    '<strong class="res-head">' + heading + badge + '</strong>' + locate + advance + log + '</div>';
  if (blamed) $('#locateProblem').onclick = () => {
    workspace.highlightBlock(blamed);
    focusBlock(blamed);
  };
  if (playing || status === 'step') panel.querySelector('.bridge-log').scrollTop = panel.querySelector('.bridge-log').scrollHeight;
}

function resetRun() {
  clearTimeout(timer);
  timer = undefined;
  stage.reset();
  world = createWorld(level.board, scenario);
  sent.clear();
  received.clear();
  trace.length = 0;
  scriptTrails.length = 0;
  active = blamed = verdict = runSignature = undefined;
  workspace.highlightBlock(null);
  status = 'idle';
  render();
}

function pause() {
  clearTimeout(timer);
  timer = undefined;
  status = 'paused';
  render();
}

function prepareRun() {
  const scripts = programScripts();
  const starting = scripts.filter(({ root }) => describe(root.type).kind === 'start' && root.getNextBlock());
  if (!starting.some(({ root }) => root.isEnabled())) {
    resetRun();
    verdict = { ok: false, text: starting.length
      ? '画布上的「开始」已停用。启用一块「开始」再试。'
      : starterGuidance() };
    status = 'failed';
    render();
    return false;
  }
  const current = signature(scripts);
  if (status === 'idle' || verdict || current !== runSignature) {
    resetRun();
    runner.load(workspace, scripts);
    runSignature = current;
  }
  return true;
}

function finish() {
  active = undefined;
  verdict = judge(world, level, { sent, received, scripts: scriptTrails });
  status = verdict.ok ? 'passed' : 'failed';
  if (!verdict.ok) return;
  const passed = [...new Set([...winners(), scenario.id])];
  progress.trials[level.id] = { signature: runSignature, passed };
  if (passed.length === level.scenarios.length) {
    progress.stars[level.id] = level.stars;
    verdict.earned = level.stars;
    updateLessonStars(stars(level.id), level.stars, totalStars());
  } else {
    verdict.text = '布置 ' + scenario.id + ' 通过！保持程序，试试另一个布置。';
  }
  save();
}

function stepRun() {
  if (runner.step() === 'end') finish();
  render();
}

function runTick() {
  stepRun();
  if (status === 'running') timer = setTimeout(runTick, 475);
}

function setScenario(index) {
  scenario = level.scenarios[index];
  resetRun();
}

function openCode() {
  $('#kitchenTitle').textContent = level.title;
  $('#codePage').style.setProperty('--lanes', level.roles.length);
  $('#codePage').dataset.lanes = String(level.roles.length);
  laneLabels.innerHTML = level.roles.map((id) => '<div data-actor="' + id + '"><img src="' +
    artOf(id) + '" alt=""><span>' + nameOf(id) + '</span></div>').join('');
  $('.editor-canvas').querySelectorAll('.lane-divider').forEach((node) => node.remove());
  $('.editor-canvas').insertAdjacentHTML('beforeend', level.roles.slice(1).map(() => '<div class="lane-divider" aria-hidden="true"></div>').join(''));
  const types = ['start', 'receive', ...level.blocks].map((name) => typeFor(level, 'toy_' + name));
  const toolbox = buildToolbox(types, describe, { eventRoots: true });
  category = 0;
  stage = mountStage($('#stage'), level.board, level.roles, art);
  starterBlock = undefined;
  workspace = createProgramWorkspace('ws', toolbox, 0.69, { minScale: minEditorScale(), withGrid: false });
  bindProgramFilters(moduleFilters, toolbox, selectCategory);
  moduleFilters.style.setProperty('--category-columns', Math.min(4, toolbox.contents.length));
  bindProgramDelete(workspace, $('#toast'));
  setPalette(true);
  try {
    loadProgram(progress.drafts[level.id]);
  } catch {
    if (progress.drafts[level.id]) {
      progress.previousDrafts ??= {};
      const backups = [progress.previousDrafts[level.id]].flat().filter(Boolean);
      progress.previousDrafts[level.id] = [...backups, progress.drafts[level.id]];
      delete progress.drafts[level.id];
      delete progress.trials[level.id];
      save();
    }
    loadProgram();
  }
  keepDraft();
  $('#scenarioProgress').innerHTML = level.scenarios.map(({ id }) =>
    '<button type="button" data-scenario="' + id + '" aria-pressed="false"></button>').join('');
  $('#scenarioProgress').onclick = (event) => {
    const id = event.target.closest('[data-scenario]')?.dataset.scenario;
    if (id && id !== scenario.id) setScenario(level.scenarios.findIndex((item) => item.id === id));
  };
  setScenario(0);
  workspace.addChangeListener((event) => {
    if (!['create', 'delete', 'move', 'change', 'drag'].includes(event.type) || workspace.isDragging()) return;
    if (event.type === 'move' && event.recordUndo && event.newCoordinate && event.reason?.includes('drag')) {
      const block = workspace.getBlockById(event.blockId);
      const newOwner = actorAt(event.newCoordinate.x);
      if (block && !block.getParent() && block.data !== newOwner) {
        const oldOwner = block.data;
        block.data = newOwner;
        if (level.roles.includes(oldOwner)) {
          const editor = block.workspace;
          const move = event.run.bind(event);
          // Restore ownership by role ID, since undo coordinates may predate a resize.
          event.run = (forward) => {
            const moved = editor.getBlockById(event.blockId);
            if (moved) moved.data = forward ? newOwner : oldOwner;
            move(forward);
          };
        }
      }
    }
    resizeEditor();
    keepDraft();
    if (runSignature !== undefined && signature() !== runSignature) resetRun();
    else render();
  });
}

const stars = (id) => progress.stars[id] ?? 0;
const totalStars = () => levels.reduce((sum, item) => sum + stars(item.id), 0);

function useLessonTopbar() {
  $('#topbar').classList.toggle('topbar-with-mission', Boolean(level));
  renderLessonTopbar($('#topbar'), {
    title: '玩具兵团', brandWordmark: courseWordmark, renderStar: renderRewardStar, level, count: levels.length, page: route.view,
    mapHref: '#map', homeHref: null, earned: level ? stars(level.id) : 0, total: totalStars(),
    onPage: (view) => { location.hash = level.id + (view === 'code' ? '/code' : ''); },
    onPicker: () => openLessonPicker({
      levels, current: level, stars, mapHref: '#map', onSelect: (id) => { location.hash = id; },
      dialogClass: 'grouped-picker', focusCurrent: true,
      renderLevels: (options) => renderPickerLevels(options, renderRewardStar),
    }),
  });
}

function showRoute() {
  const [id, view] = location.hash.slice(1).split('/');
  const nextLevel = levels.find((item) => item.id === id);
  if (workspace && nextLevel !== level) {
    clearTimeout(timer);
    keepDraft();
    stage.reset();
    workspace.dispose();
    workspace = undefined;
  } else if (workspace && status === 'running') {
    pause();
  }
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  if (helpDialog) removeExamples(helpDialog);
  removeExamples($('#taskPage'));
  level = nextLevel;
  route = { view: !level ? 'map' : view === 'code' ? 'code' : 'task' };
  document.body.classList.toggle('type-pilot', level?.id === typographyPilot);
  document.body.classList.toggle('show-task', route.view === 'task');
  $('#taskPage').classList.toggle('task-type-preview', route.view === 'task' && level.id === 'first-radio');
  for (const page of ['map', 'task', 'code']) $('#' + page + 'Page').hidden = page !== route.view;
  useLessonTopbar();
  if (level) {
    progress.last = level.id;
    save();
  }
  if (route.view === 'map') renderCourseMap($('#mapPage'), {
    title: '玩具兵团', course: '第 3 课', prompt: '用广播告诉队友什么时候出发，用条件处理问号格。',
    levels, recent: levels.find(({ id }) => id === progress.last), stars,
    image: (item) => art.teams.green[item.roles.includes('launcher') ? 'launcher' : item.board.build ? 'foot' : 'tank'].src,
    renderStar: renderRewardStar,
  });
  if (route.view === 'task') {
    renderTask($('#taskPage'), level, taskVisuals);
    mountExamples($('#taskPage'));
    const preview = mountStage($('#taskStage'), level.board, level.roles, art);
    preview.render(createWorld(level.board, level.scenarios[0]), namesForStage());
  } else {
    $('#taskPage').replaceChildren();
  }
  if (route.view === 'code') {
    if (workspace) setPalette(true);
    else openCode();
  }
  const heading = { map: '#mapTitle', task: '#taskTitle', code: '#programTitle' }[route.view];
  $(heading)?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function resetProgram() {
  const sectionsToRemove = workspace.getTopBlocks(false)
    .map((root) => describe(root.type)?.kind === 'start' ? root.getNextBlock() : root)
    .filter(Boolean);
  if (!sectionsToRemove.length) {
    applyProgramReset(sectionsToRemove);
    return;
  }
  const currentWorkspace = workspace;
  const dialog = modal({
    title: '重置这关？',
    body: '<p class="dlg-text">保留「开始」，清除其余程序模块，并重新试跑。</p>',
    actions: '<button class="button" value="cancel" autofocus>再想想</button><button class="button danger" value="reset">重置</button>',
    name: 'small reset-dialog',
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'reset' && workspace === currentWorkspace && route.view === 'code') {
      applyProgramReset(sectionsToRemove);
    }
  }, { once: true });
}

function applyProgramReset(sectionsToRemove) {
  Blockly.Events.disable();
  try {
    for (const block of sectionsToRemove) block.dispose(false);
    ensureStarter();
  } finally {
    Blockly.Events.enable();
  }
  workspace.clearUndo();
  resizeEditor();
  workspace.scroll(0, 0, false);
  delete progress.trials[level.id];
  keepDraft();
  resetRun();
}

window.addEventListener('resize', () => {
  resizeEditor();
  for (const [host, preview] of previews) sizeExample(host, preview);
});
window.addEventListener('hashchange', showRoute);
$('#btnTaskHelp').onclick = () => {
  if (status === 'running') pause();
  const dialog = modal({
    title: level.title,
    body: renderHelp(level, taskVisuals),
    actions: '<button class="button primary" autofocus>回到编程</button>',
    name: 'mission-help',
  });
  helpDialog = dialog;
  mountExamples(dialog);
  dialog.addEventListener('close', () => {
    removeExamples(dialog);
    if (helpDialog === dialog) helpDialog = undefined;
  }, { once: true });
};
$('#btnPalette').onclick = () => setPalette(!paletteOpen);
$('#btnClear').onclick = resetProgram;
$('#btnStep').onclick = () => {
  if (!prepareRun()) return;
  status = 'step';
  stepRun();
};
$('#btnRun').onclick = () => {
  if (status === 'running') return pause();
  if (!prepareRun()) return;
  status = 'running';
  runTick();
};
showRoute();
