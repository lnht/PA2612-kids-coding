import * as Blockly from 'blockly/core';
import { registerBlocks, buildToolbox } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/blocks.js';
import { createProgramWorkspace, bindProgramFilters, bindProgramDelete, selectProgramCategory } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/editor.js';
import { blockKey, fingerprintOf } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/engine.js';
import { createEventRunner } from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/events.js';
import { definitions, level, roles } from './level.js';
import { applyAction, createWorld } from './world.js';
import footArt from './assets/foot.webp';
import tankArt from './assets/tank-v2.webp';
import heliArt from './assets/heli.webp';
import { mountStage } from './stage.js';
import stylesheet from './bridge.css';

const $ = (selector) => document.querySelector(selector);
const art = { foot: footArt, tank: tankArt, heli: heliArt };
const label = Object.fromEntries(roles.map((role) => [role.id, role.name]));
const describe = registerBlocks(definitions);
const toolbox = buildToolbox(level.blocks, describe);
const actionText = { build: '士兵架好了桥。', cross: '坦克过桥，开到了对岸。' };
const statuses = {
  idle: '等待试跑', running: '运行中', step: '单步试跑', paused: '已暂停',
  passed: '试跑通过', failed: '试跑未通过',
};
const layout = { split: 250, inset: 11, startY: 16 };
const exampleY = { foot: 48, tank: 164, heli: 194 };
const compactEditor = matchMedia('(max-width: 1319px)');
const events = [];
const received = new Set();
let stage;
let workspace;
let scripts;
let world = createWorld(level.board);
let category = 0;
let paletteOpen = !compactEditor.matches;
let status = 'idle';
let verdict;
let runSignature;
let timer;

function setupPage() {
  const style = document.createElement('style');
  style.textContent = stylesheet;
  document.head.append(style);
  document.title = '玩具兵团 · 三角色并行样板';
  document.body.classList.add('bridge-sample');
  $('#topbar').innerHTML = '<div class="topbar-start"><span class="wordmark">玩具兵团</span></div><span class="sample-name">第 3 课 · 三角色并行样板</span>';
  $('#codePage').hidden = false;
  $('#wsHint').hidden = true;
  $('.hint-toggle').hidden = true;
  $('.stage-col').setAttribute('aria-label', '棋盘与运行结果');
  $('#kitchenTitle').textContent = level.title;
  $('#btnClear').textContent = '恢复示例';

  const lanes = document.createElement('div');
  lanes.className = 'lane-labels';
  lanes.setAttribute('aria-label', '角色泳道');
  lanes.innerHTML = roles.map(({ id, name }) => '<div data-actor="' + id + '"><img src="' +
    art[id] + '" alt="">' + name + '</div>').join('');
  $('.code-main').style.setProperty('--lanes', roles.length);
  $('.editor-canvas').before(lanes);
  $('.editor-canvas').insertAdjacentHTML('beforeend',
    roles.slice(1).map(() => '<div class="lane-divider" aria-hidden="true"></div>').join(''));
  stage = mountStage($('#stage'), level.board, roles, art);
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  dialog.setAttribute('aria-labelledby', 'sampleTaskTitle');
  dialog.innerHTML = '<h2 class="dlg-title" id="sampleTaskTitle">任务说明</h2><ol class="dlg-text">' +
    level.task.map((item) => '<li>' + item + '</li>').join('') +
    '</ol><form method="dialog" class="dlg-actions"><button class="button primary">回到编程</button></form>';
  document.body.append(dialog);
  $('#btnTaskHelp').onclick = () => {
    if (status === 'running') pause();
    dialog.showModal();
  };
}

function laneX(index) {
  return layout.inset + layout.split * index;
}

function arrangeLanes() {
  if (!scripts || workspace.isDragging()) return;
  const anchors = scripts.map(({ root }) => root);
  const occupied = scripts.map(() => []);
  Blockly.Events.disable();
  try {
    const place = (block, lane, top) => {
      const position = block.getRelativeToSurfaceXY();
      const x = laneX(lane);
      if (x !== position.x || top !== position.y) block.moveBy(x - position.x, top - position.y);
      occupied[lane].push({ top, bottom: top + block.getHeightWidth().height });
    };

    anchors.forEach((root, lane) => place(root, lane, Math.max(layout.startY, root.getRelativeToSurfaceXY().y)));
    const loose = workspace.getTopBlocks(false).filter((block) => !anchors.includes(block));
    for (const block of loose) {
      const position = block.getRelativeToSurfaceXY();
      const column = Math.floor((position.x + layout.inset) / layout.split);
      const lane = Math.min(Math.max(column, 0), occupied.length - 1);
      let top = Math.max(layout.startY, position.y);
      const height = block.getHeightWidth().height;
      for (const area of occupied[lane].sort((a, b) => a.top - b.top)) {
        if (top < area.bottom + 12 && top + height + 12 > area.top) top = area.bottom + 12;
      }
      place(block, lane, top);
    }
  } finally {
    Blockly.Events.enable();
  }
  workspace.resizeContents();
}

function resizeEditor() {
  const canvas = $('.editor-canvas');
  Blockly.svgResize(workspace);
  const paletteWidth = paletteOpen ? workspace.getToolbox().getFlyout().getWidth() : 0;
  const usableWidth = Math.max(1, canvas.clientWidth - paletteWidth - 14);
  const scale = Math.min(0.69, Math.max(0.5, usableWidth / (roles.length * 257)));
  if (Math.abs(workspace.scale - scale) > 0.001) workspace.setScale(scale);
  layout.split = usableWidth / (roles.length * workspace.scale);
  canvas.parentElement.style.setProperty('--lane-left', paletteWidth + 'px');
  canvas.querySelectorAll('.lane-divider').forEach((divider, index) => {
    divider.style.setProperty('--lane-boundary', paletteWidth + (index + 1) * usableWidth / roles.length + 'px');
  });
  arrangeLanes();
  workspace.scroll(0, workspace.scrollY, false);
}

function selectCategory(index) {
  category = index;
  selectProgramCategory(workspace, $('.filters'), index);
}

function setPalette(open) {
  paletteOpen = open;
  $('#codePage').classList.toggle('palette-visible', open);
  $('.code-main').classList.toggle('palette-closed', !open);
  $('#btnPalette').textContent = open ? '收起模块' : '展开模块';
  $('#btnPalette').setAttribute('aria-expanded', String(open));
  if (open) selectCategory(category);
  else workspace.getToolbox().clearSelection();
  resizeEditor();
}

function signature() {
  return JSON.stringify(scripts.map(({ root }) => [
    blockKey(root, describe(root.type)), fingerprintOf(workspace, describe, root),
  ]));
}

function restoreExample() {
  Blockly.Events.disable();
  try {
    Blockly.serialization.workspaces.load({ blocks: {
      languageVersion: 0,
      blocks: roles.map(({ id }, i) => ({ ...level.example[id], id: 'script-' + id, x: laneX(i), y: exampleY[id] })),
    } }, workspace);
    scripts = roles.map((role) => {
      const root = workspace.getBlockById('script-' + role.id);
      root.setDeletable(false);
      return { actor: role.id, root };
    });
    arrangeLanes();
    workspace.scroll(0, 0, false);
  } finally {
    Blockly.Events.enable();
  }
  workspace.clearUndo();
  resetRun();
}

function record(kind, actor, text) {
  events.push({ kind, actor, text });
}

const runner = createEventRunner({
  describe,
  onExec(actor, key, amount) {
    const result = applyAction(world, actor, key, amount);
    if (!result.ok) return result;
    if (result.path) stage.animate(actor, result.path);
    let detail = actionText[key];
    if (key === 'left') detail = label[actor] + '原地左转。';
    if (key === 'move') {
      const passedSoldier = actor === 'tank' && result.path.slice(1, -1).some(({ row, col }) =>
        row === world.actors.foot.row && col === world.actors.foot.col);
      detail = label[actor] + '前进 ' + amount + ' 格' + (passedSoldier ? '，经过士兵所在格。' : '。');
    }
    record(key, actor, detail);
    return result;
  },
  onMessage(actor, key, targets) {
    const signal = '「' + level.messageName[key] + '」';
    record('send', actor, label[actor] + '广播' + signal + '。');
    for (const target of targets) {
      received.add(target);
      record('receive', target, label[target] + '收到' + signal + '。');
    }
  },
  onError(actor, message) {
    const detail = label[actor] + '：' + message;
    world.error ||= detail;
    record('blocked', actor, detail);
  },
  onHighlight(id) {
    workspace.highlightBlock(id);
    const block = workspace.getBlockById(id);
    if (!block) return;
    const bounds = block.getSvgRoot().getBoundingClientRect();
    const canvas = $('#ws').getBoundingClientRect();
    if (bounds.top < canvas.top || bounds.bottom > canvas.bottom) {
      workspace.scroll(0, workspace.scrollY - (bounds.top - canvas.top - 14), false);
    }
  },
});

function render() {
  stage.render(world);
  document.querySelectorAll('.lane-labels [data-actor]').forEach((header) => {
    header.dataset.received = String(received.has(header.dataset.actor));
  });
  $('#runStatus').dataset.state = status;
  $('#ptrLabel').textContent = statuses[status];
  const playing = status === 'running';
  $('#ws').inert = playing;
  $('#btnRun').textContent = playing ? '暂停' : status === 'paused' ? '继续' : '运行全部';
  $('#btnStep').disabled = playing;
  $('#btnClear').disabled = playing;
  $('#btnPalette').disabled = playing;

  const panel = $('#resultBody');
  if (!events.length && !verdict) {
    panel.innerHTML = '<div class="result-empty"><strong>等待试跑</strong><p>拖住最上面的一块，可以上下移动整段程序。用「执行一步」看两条接收程序怎样出发。</p></div>';
    return;
  }
  panel.innerHTML = '<div class="feedback' + (verdict && !verdict.ok ? ' bad' : '') + '">' +
    (verdict ? '<strong class="res-head">' + verdict.text + '</strong>' : '<strong>刚刚发生了什么</strong>') +
    '<ol class="bridge-log" aria-label="运行记录">' +
    events.map(({ kind, actor, text }) => '<li data-event="' + kind + '" data-actor="' + actor + '">' + text + '</li>').join('') +
    '</ol></div>';
}

function resetRun() {
  clearTimeout(timer);
  timer = undefined;
  stage.reset();
  world = createWorld(level.board);
  received.clear();
  events.length = 0;
  verdict = undefined;
  runSignature = undefined;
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

function step() {
  if (runner.step() === 'end') {
    verdict = level.judge(world);
    status = verdict.ok ? 'passed' : 'failed';
  }
  render();
}

function runTick() {
  step();
  if (status === 'running') timer = setTimeout(runTick, 550);
}

setupPage();
workspace = createProgramWorkspace('ws', toolbox, 0.69);
bindProgramFilters($('.filters'), toolbox, selectCategory);
bindProgramDelete(workspace, $('#toast'));
setPalette(paletteOpen);
restoreExample();
workspace.addChangeListener((event) => {
  if (!['create', 'delete', 'move', 'change'].includes(event.type)) return;
  arrangeLanes();
  if (runSignature !== undefined && signature() !== runSignature) resetRun();
});
window.addEventListener('resize', resizeEditor);
compactEditor.addEventListener('change', (event) => setPalette(!event.matches));
$('#btnPalette').onclick = () => setPalette(!paletteOpen);
$('#btnClear').onclick = restoreExample;
$('#btnStep').onclick = () => {
  prepareRun();
  status = 'step';
  step();
};
$('#btnRun').onclick = () => {
  if (status === 'running') {
    pause();
    return;
  }
  prepareRun();
  status = 'running';
  runTick();
};
