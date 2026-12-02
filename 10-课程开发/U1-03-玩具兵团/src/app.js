import * as Blockly from 'blockly/core';
import { registerBlocks, buildToolbox } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/blocks.js';
import { createProgramWorkspace, bindProgramFilters, bindProgramDelete, selectProgramCategory, createProgramPreview, sizeProgramPreview } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/editor.js';
import { blockKey, fingerprintOf } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/engine.js';
import { createEventRunner } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/events.js';
import { icon, openLessonPicker, renderLessonTopbar, updateLessonStars } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/lesson-shell.js';
import { definitions, levels, messageName, roleNames, typeFor } from './level.js';
import { actorType, applyAction, createWorld, directions, enemyNames, inspect, noteReport } from './world.js';
import { judge } from './levels/judge.js';
import { fillHelp, renderCourseMap, renderTask } from './pages.js';
import footArt from './assets/foot.webp';
import tankArt from './assets/tank-v2.webp';
import planeArt from './assets/heli.webp';
import launcherArt from './assets/launcher.webp';
import flagArt from './assets/red-flag.webp';
import riverArt from './assets/river-tile.webp';
import { mountStage } from './stage.js';
import stylesheet from './bridge.css';

const $ = (selector) => document.querySelector(selector);
const art = { foot: footArt, tank: tankArt, plane: planeArt, launcher: launcherArt, flag: flagArt, river: riverArt };
const describe = registerBlocks(definitions);
const compactEditor = matchMedia('(max-width: 1319px)');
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
const trace = [];
const scriptTrails = [];
const sent = new Set();
const received = new Set();
const previews = new Map();
let route, level, scenario, stage, world, workspace, scripts, active, blamed, verdict, runSignature, timer;
let category = 0;
let paletteOpen = false;
let status = 'idle';

const sheet = document.createElement('style');
sheet.textContent = stylesheet;
document.head.append(sheet);
document.body.classList.add('bridge-sample');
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
$('#btnTaskHelp').insertAdjacentHTML('afterend', '<button class="quiet" id="btnReference" type="button">参考程序</button>');
const dialog = document.createElement('dialog');
dialog.className = 'dialog mission-help';
dialog.setAttribute('aria-labelledby', 'mission-help-title');
document.body.append(dialog);

const laneX = (index) => layout.inset + layout.width * index;
const nameOf = (actor) => level.roleNames?.[actor] ?? roleNames[actor];
const namesForStage = () => Object.fromEntries(level.roles.map((actor) => [actor, nameOf(actor)]));
const minEditorScale = () => level.roles.length === 4 ? 0.42 : 0.5;
function arrangeLanes() {
  if (!scripts || workspace.isDragging()) return;
  const topBlocks = workspace.getTopBlocks(false);
  const anchors = new Set(scripts.map(({ root }) => root));
  Blockly.Events.disable();
  try {
    level.roles.forEach((actor, lane) => {
      const owned = scripts.filter((script) => script.actor === actor).map(({ root }) => root);
      const loose = topBlocks.filter((block) => {
        if (anchors.has(block)) return false;
        const column = Math.floor(block.getRelativeToSurfaceXY().x / layout.width);
        return Math.min(Math.max(column, 0), level.roles.length - 1) === lane;
      });
      const topOf = (block) => block.getRelativeToSurfaceXY().y;
      let bottom = layout.top - 14;
      for (const block of [...owned, ...loose].sort((a, b) => topOf(a) - topOf(b))) {
        const { x, y } = block.getRelativeToSurfaceXY();
        const top = Math.max(y, bottom + 14);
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
  const usableWidth = Math.max(1, canvas.clientWidth - paletteWidth - 14);
  const nominalWidth = Math.max(level.roles.length === 3 ? 300 : 236, ...workspace.getTopBlocks(false).map((root) => root.getHeightWidth().width + layout.inset * 2));
  const maxScale = matchMedia('(min-width: 1500px)').matches ? 0.94 : 0.69;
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

function signature() {
  return JSON.stringify(scripts.map(({ root }) => [
    root.isEnabled(), blockKey(root, describe(root.type)), JSON.parse(fingerprintOf(workspace, describe, root)),
  ]), (key, value) => key === 'id' ? undefined : value);
}

function scopedBlock(block) {
  const copy = { ...block, type: typeFor(level, block.type) };
  if (block.next) copy.next = { block: scopedBlock(block.next.block) };
  if (block.inputs) copy.inputs = Object.fromEntries(Object.entries(block.inputs).map(([key, input]) =>
    [key, { block: scopedBlock(input.block) }]));
  return copy;
}

function mountExamples(container) {
  for (const host of container.querySelectorAll('[data-teaching]')) {
    const blocks = level.teaching[Number(host.dataset.teaching)][2];
    const preview = createProgramPreview(host, blocks.map(scopedBlock));
    previews.set(host, preview);
    sizeProgramPreview(host, preview);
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

function loadProgram(reference, draft) {
  if (draft?.blocks?.blocks?.some((block) => !knowsBlock(block))) {
    throw new Error('Saved program uses retired blocks');
  }
  Blockly.Events.disable();
  try {
    const source = draft ?? { blocks: { languageVersion: 0, blocks: level.scripts.map(({ id, actor, y, body }) => ({
      ...scopedBlock(body(reference)), id: 'script-' + id, x: laneX(level.roles.indexOf(actor)), y,
    })) } };
    Blockly.serialization.workspaces.load(source, workspace);
    scripts = level.scripts.map(({ id, actor }) => {
      const root = workspace.getBlockById('script-' + id);
      if (!root) throw new Error('Missing script ' + id);
      root.setDeletable(false);
      return { actor, root };
    });
    resizeEditor();
    workspace.scroll(0, 0, false);
    workspace.clearUndo();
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
  for (const id of ['btnStep', 'btnClear', 'btnPalette', 'btnReference']) $('#' + id).disabled = playing;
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
    const next = level.readyText ?? (level.scenarios.length > 1 ? '同一份程序要试过布置 A 和 B。' : '补齐广播，让两支接收程序接着跑。');
    panel.innerHTML = '<div class="result-empty"><strong>等待试跑</strong><p>' + next +
      '可以先点「执行一步」。</p></div>';
    return;
  }
  const log = '<ol class="bridge-log" aria-label="运行记录">' + trace.map(({ kind, actor, text }) =>
    '<li data-event="' + kind + '" data-actor="' + actor + '">' + text + '</li>').join('') + '</ol>';
  const heading = verdict?.text ?? '运行记录';
  const badge = verdict?.earned ? '<span class="res-stars">' + '★'.repeat(verdict.earned) + '</span>' : '';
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
  const current = signature();
  if (status === 'idle' || verdict || current !== runSignature) {
    resetRun();
    runner.load(workspace, scripts);
    runSignature = current;
  }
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
    art[actorType(level.board, id)] + '" alt=""><span>' + nameOf(id) + '</span></div>').join('');
  $('.editor-canvas').querySelectorAll('.lane-divider').forEach((node) => node.remove());
  $('.editor-canvas').insertAdjacentHTML('beforeend', level.roles.slice(1).map(() => '<div class="lane-divider" aria-hidden="true"></div>').join(''));
  fillHelp(dialog, level);

  const toolbox = buildToolbox(level.blocks.map((name) => typeFor(level, 'toy_' + name)), describe);
  category = 0;
  stage = mountStage($('#stage'), level.board, level.roles, art);
  workspace = createProgramWorkspace('ws', toolbox, 0.69, { minScale: minEditorScale() });
  bindProgramFilters(moduleFilters, toolbox, selectCategory);
  bindProgramDelete(workspace, $('#toast'));
  setPalette(!compactEditor.matches);
  try {
    loadProgram(false, progress.drafts[level.id]);
  } catch {
    if (progress.drafts[level.id]) {
      progress.previousDrafts ??= {};
      const backups = [progress.previousDrafts[level.id]].flat().filter(Boolean);
      progress.previousDrafts[level.id] = [...backups, progress.drafts[level.id]];
      delete progress.drafts[level.id];
      delete progress.trials[level.id];
      save();
    }
    loadProgram(false);
  }
  $('#scenarioProgress').innerHTML = level.scenarios.map(({ id }) =>
    '<button type="button" data-scenario="' + id + '" aria-pressed="false"></button>').join('');
  $('#scenarioProgress').onclick = (event) => {
    const id = event.target.closest('[data-scenario]')?.dataset.scenario;
    if (id && id !== scenario.id) setScenario(level.scenarios.findIndex((item) => item.id === id));
  };
  setScenario(0);
  workspace.addChangeListener((event) => {
    if (!['create', 'delete', 'move', 'change', 'drag'].includes(event.type) || workspace.isDragging()) return;
    resizeEditor();
    keepDraft();
    if (runSignature !== undefined && signature() !== runSignature) resetRun();
    else render();
  });
}

const stars = (id) => progress.stars[id] ?? 0;
const totalStars = () => levels.reduce((sum, item) => sum + stars(item.id), 0);

function useLessonTopbar() {
  renderLessonTopbar($('#topbar'), {
    title: '玩具兵团', level, count: levels.length, page: route.view,
    mapHref: '#map', homeHref: null, earned: level ? stars(level.id) : 0, total: totalStars(),
    onPage: (view) => { location.hash = level.id + (view === 'code' ? '/code' : ''); },
    onPicker: () => openLessonPicker({
      levels, current: level, stars, mapHref: '#map', onSelect: (id) => { location.hash = id; },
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
    workspace = scripts = undefined;
  } else if (workspace && status === 'running') {
    pause();
  }
  if (dialog.open) dialog.close();
  removeExamples(dialog);
  removeExamples($('#taskPage'));
  level = nextLevel;
  route = { view: !level ? 'map' : view === 'code' ? 'code' : 'task' };
  for (const page of ['map', 'task', 'code']) $('#' + page + 'Page').hidden = page !== route.view;
  useLessonTopbar();
  if (level) {
    progress.last = level.id;
    save();
  }
  if (route.view === 'map') renderCourseMap($('#mapPage'), {
    title: '玩具兵团', course: '第 3 课', prompt: '用广播告诉队友什么时候出发，用条件处理问号格。',
    levels, recent: levels.find(({ id }) => id === progress.last), stars,
    image: (item) => item.roles.includes('launcher') ? launcherArt : item.board.build ? footArt : tankArt,
  });
  if (route.view === 'task') {
    renderTask($('#taskPage'), level);
    mountExamples($('#taskPage'));
    const preview = mountStage($('#taskStage'), level.board, level.roles, art);
    preview.render(createWorld(level.board, level.scenarios[0]), namesForStage());
  } else {
    $('#taskPage').replaceChildren();
  }
  if (route.view === 'code') {
    if (workspace) resizeEditor();
    else openCode();
  }
  const heading = { map: '#mapTitle', task: '#taskTitle', code: '#programTitle' }[route.view];
  $(heading)?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function replaceProgram(reference) {
  const message = reference ? '载入参考程序会替换这关当前的程序。继续吗？' : '把这关的程序恢复到练习起点吗？';
  if (!confirm(message)) return;
  loadProgram(reference);
  keepDraft();
  resetRun();
}

window.addEventListener('resize', () => {
  resizeEditor();
  for (const [host, preview] of previews) sizeProgramPreview(host, preview);
});
window.addEventListener('hashchange', showRoute);
compactEditor.addEventListener('change', (event) => { if (workspace) setPalette(!event.matches); });
$('#btnTaskHelp').onclick = () => {
  if (status === 'running') pause();
  dialog.showModal();
  if (!dialog.querySelector('.blocklySvg')) mountExamples(dialog);
};
dialog.addEventListener('close', () => {
  if (!dialog.open) removeExamples(dialog);
});
$('#btnPalette').onclick = () => setPalette(!paletteOpen);
$('#btnClear').onclick = () => replaceProgram(false);
$('#btnReference').onclick = () => replaceProgram(true);
$('#btnStep').onclick = () => {
  prepareRun();
  status = 'step';
  stepRun();
};
$('#btnRun').onclick = () => {
  if (status === 'running') return pause();
  prepareRun();
  status = 'running';
  runTick();
};
showRoute();
