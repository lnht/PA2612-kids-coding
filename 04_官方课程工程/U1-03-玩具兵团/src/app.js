import { installTaskPageStyles } from '../../../02_产品平台与工具/平台基础框架/task-page.js';
import { NO_ACTION, NO_ACTION_MESSAGE } from '../../../02_产品平台与工具/平台基础框架/积木引擎/no-action.js';
import * as Blockly from 'blockly/core';
import {
  registerBlocks, buildToolbox, THEME, createProgramWorkspace, applyGreenCourseTheme, createGreenEditor,
  bindProgramDelete, openCourseStorage, createProgramPreview, sizeProgramPreview, blockKey,
  compile, fingerprintOf, createEventRunner, icon, modal, openLessonPicker,
  openLessonWin, platformHomeHref, renderLessonTopbar, updateLessonStars,
  applyProgramDisplay, blockScale, programDisplay, bindWorkspaceFeedback, errorFeedback, playSound, stepFeedback,
} from '../../../02_产品平台与工具/平台基础框架/index.js';
import { definitions, levels, messageName, roleNames } from './level.js';
import { currentRank } from './campaign.js';
import { coordinateFields, scopedBlock, typeFor, upgradeCoordinates } from './levels/scripts.js';
import { actorType, applyAction, canFireMissile, canyonRoundCell, cellAt, colOf, createWorld, directions, enemyNames, inspect,
  missileLaneWarning, noteReport, questionName, rowOf } from './world.js';
import { judge } from './levels/judge.js';
import { renderCourseMap, renderHelp, renderPickerLevels, renderTask } from './pages.js';
import { mountRadioPractice } from './radio-practice.js';
import { mountStage } from './stage.js';
import { programLane, renderRewardStar } from '../../../02_产品平台与工具/平台基础框架/课程框架/green-course.js';
import { stageArt as art } from './stage-art.js';
import courseWordmark from './assets/course-wordmark.webp';
import stylesheet from './bridge.css';
import taskStyles from './task.css';
import typeStyles from './typography.css';
import pickerStyles from './picker.css';
import campaignStyles from './campaign.css';

const $ = (selector) => document.querySelector(selector);
const platformHref = platformHomeHref(__PLATFORM_BUNDLE__);
const describe = registerBlocks(definitions);
const scrollbarWidth = 19;
Blockly.Scrollbar.scrollbarThickness = scrollbarWidth;
const storage = openCourseStorage('toy-brigade-u1-03-v1');
const progress = { drafts: {}, stars: {}, last: null, ...storage.read({}) };
const retiredSixth = 'switched-targets';
const save = () => storage.write(progress);
function archiveDraft(id) {
  if (!progress.drafts[id]) return;
  progress.previousDrafts ??= {};
  const backups = [progress.previousDrafts[id]].flat().filter(Boolean);
  progress.previousDrafts[id] = [...backups, progress.drafts[id]];
  delete progress.drafts[id];
}
delete progress.trials;
if (progress.rulesVersion !== 1) {
  for (const { id, roles } of levels) {
    const roots = progress.drafts[id]?.blocks?.blocks;
    const compatibleRadarDraft = id === 'two-receivers' && Array.isArray(roots) && roots.every((block) =>
      roles.includes(block?.data) && knowsBlock(block, true));
    if (id !== 'first-radio' && !compatibleRadarDraft) archiveDraft(id);
  }
  progress.rulesVersion = 1;
  save();
}
if (progress.drafts[retiredSixth]) {
  archiveDraft(retiredSixth);
  save();
}
const statuses = {
  idle: '等待试跑', running: '运行中', step: '单步试跑', paused: '已暂停', passed: '试跑通过', failed: '试跑未通过',
};
const layout = { width: 250, inset: 8, top: 12 };
const typographyPilot = 'stair-hill';
// Blockly's theme uses points for SVG text. Scale its 16 pt labels to 14 CSS px.
const pilotBlockScale = 14 / (THEME.fontStyle.size * (96 / 72));
const blockGrowth = 1.2;
const trace = [];
const received = new Set();
const previews = new Map();
const radioPractices = new Map();
const programParents = new Map();
const radarDecisions = new Map();
let route, level, stage, world, workspace, active, blamed, verdict, runSignature, timer, helpDialog, pendingEffect;
let starterBlock, aimingBlock;
let awaitingFinish = false;
let paletteOpen = false;
let status = 'idle';

applyGreenCourseTheme({ feedback: true });
const sheet = document.createElement('style');
sheet.textContent = [stylesheet, taskStyles, typeStyles, pickerStyles, campaignStyles].join('\n');
document.head.append(sheet);
installTaskPageStyles();
document.body.classList.add('bridge-sample');
document.body.style.setProperty('--program-scrollbar-width', scrollbarWidth + 'px');
document.title = '第 3 课 · 玩具兵团';
$('.stage-col').setAttribute('aria-label', '棋盘与运行结果');
$('#btnClear').textContent = '重置';
const greenEditor = createGreenEditor();
greenEditor.watchCanvas(resizeEditor);
const { button: paletteButton, categories, laneLabels } = greenEditor;
const laneX = (index) => layout.inset + layout.width * index;
const nameOf = (actor) => level.roleNames?.[actor] ?? roleNames[actor];
const artOf = (actor) => art.teams.green[actorType(level.board, actor)].src;
const taskVisuals = { nameOf, artOf };
const namesForStage = () => Object.fromEntries(level.roles.map((actor) => [actor, nameOf(actor)]));
// A nested condition with two icons must still fit a four-role lane on narrow screens.
const brigadeDisplay = {
  'first-radio': { layout: 'stage-first', density: 'comfort', blocks: 'large' },
  'wrong-radio': { layout: 'balanced', density: 'comfort', blocks: 'large' },
  'two-receivers': { layout: 'code-first', density: 'compact', blocks: 'large' },
  'two-routes': { layout: 'code-first', density: 'compact', blocks: 'large' },
  'two-orders': { layout: 'balanced', density: 'compact', blocks: 'large' },
  'stair-hill': { layout: 'balanced', density: 'comfort', blocks: 'large' },
  'ridge-pass': { layout: 'code-first', density: 'compact', blocks: 'large' },
  'canyon-relay': { layout: 'code-first', density: 'compact', blocks: 'medium' },
  summit: { layout: 'code-first', density: 'compact', blocks: 'medium' },
  hill: { layout: 'code-first', density: 'compact', blocks: 'large' },
  'final-flag': { layout: 'code-first', density: 'compact', blocks: 'medium' },
};
const display = () => programDisplay({ programDisplay: brigadeDisplay[level?.id] }, { layout: 'compatible' });
const baseMinScale = () => ({ 4: 0.30, 3: 0.40 }[level.roles.length] ?? 0.50);
const actorAt = (x) => level.roles[Math.min(Math.max(Math.floor(x / layout.width), 0), level.roles.length - 1)];
const isEventRoot = (block) => ['start', 'receive', 'receiveAll'].includes(describe(block.type)?.kind);
const starterGuidance = () => level.starterActor
  ? '把第一条指令接到' + nameOf(level.starterActor) + '的「开始」下面。'
  : '从「事件」拖一个「开始」到你选的角色泳道，再接上它的第一条指令。';
function sizeExample(host, preview) {
  const followsTypeSpec = level.id === typographyPilot || host.closest('#taskPage');
  const maxScale = followsTypeSpec ? pilotBlockScale : host.hasAttribute('data-example') ? 1.12 : 0.8;
  sizeProgramPreview(host, preview, maxScale * blockGrowth);
}

function programScripts() {
  return workspace.getTopBlocks(false).filter((root) => isEventRoot(root) && (root !== starterBlock || root.getNextBlock()))
    .map((root) => ({ root, actor: root.data }))
    .sort((a, b) => level.roles.indexOf(a.actor) - level.roles.indexOf(b.actor));
}

function tankRouteBlocks(scripts) {
  return scripts.filter(({ root, actor }) => actor === 'tank' && root.isEnabled())
    .flatMap(({ root }) => compile(workspace, describe, root))
    .filter(({ op, key }) => op === 'repeat' || (op === 'action' && Object.hasOwn(directions, key)));
}

function arrangeLanes() {
  if (workspace.isDragging()) return;
  const topBlocks = workspace.getTopBlocks(false);
  for (const block of topBlocks) {
    if (!level.roles.includes(block.data)) block.data = actorAt(block.getRelativeToSurfaceXY().x);
    const wrongLane = !canFireMissile(level.board, block.data);
    for (const module of block.getDescendants(false)) {
      if (describe(module.type)?.key !== 'missile') continue;
      const classes = module.getSvgRoot()?.classList;
      if (!classes || classes.contains('missile-wrong-lane') === wrongLane) continue;
      classes.toggle('missile-wrong-lane', wrongLane);
      module.setWarningText(wrongLane ? missileLaneWarning : null, 'missile-lane');
    }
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
  const flyout = workspace.getToolbox().getFlyout();
  if (paletteOpen) flyout.reflow();
  Blockly.svgResize(workspace);
  const paletteWidth = paletteOpen ? flyout.getWidth() : 0;
  const usableWidth = Math.max(1, canvas.clientWidth - paletteWidth - scrollbarWidth);
  const rootsWidth = Math.max(0, ...workspace.getTopBlocks(false).map((root) => root.getHeightWidth().width + layout.inset));
  const nominalWidth = Math.max(level.roles.length === 3 ? 300 : 236, rootsWidth + layout.inset);
  const baseMaxScale = level.id === typographyPilot ? pilotBlockScale : matchMedia('(min-width: 1500px)').matches ? 0.94 : 0.69;
  const basePalette = paletteOpen ? parseFloat(getComputedStyle($('#codePage')).getPropertyValue('--palette-base')) : 0;
  const sharedRow = matchMedia('(min-width: 960px)').matches;
  const stageWidth = sharedRow ? $('.stage-col').clientWidth : 0;
  const reclaimed = stageWidth * 0.25;
  const chosenDisplay = display();
  const baseRoom = (chosenDisplay.layout === 'compatible'
    ? usableWidth + paletteWidth - basePalette - reclaimed
    : usableWidth) / level.roles.length;
  const preferred = blockScale(Math.min(baseMaxScale, Math.max(baseMinScale(), baseRoom / nominalWidth)) * blockGrowth, chosenDisplay);
  const laneRoom = usableWidth / level.roles.length;
  const scale = rootsWidth ? Math.min(preferred, Math.max(1, laneRoom - 4) / rootsWidth) : preferred;
  if (Math.abs(workspace.scale - scale) > 0.001) workspace.setScale(scale);
  layout.width = usableWidth / (level.roles.length * workspace.scale);
  greenEditor.alignPalette(paletteOpen, paletteWidth);
  canvas.querySelectorAll('.lane-divider').forEach((divider, index) => {
    divider.style.setProperty('--lane-boundary', paletteWidth + (index + 1) * usableWidth / level.roles.length + 'px');
  });
  arrangeLanes();
  workspace.scroll(0, workspace.scrollY, false);
}

function setPalette(open) {
  paletteOpen = open;
  greenEditor.setPalette(workspace, open);
  resizeEditor();
}

function signature(scripts = programScripts()) {
  return JSON.stringify(scripts.map(({ root, actor }) =>
    [actor, root.type, root.isEnabled(), blockKey(root, describe(root.type)), JSON.parse(fingerprintOf(workspace, describe, root))]),
  (key, value) => key === 'id' ? undefined : value);
}

function mountExamples(container) {
  const practice = container.querySelector('[data-radio-practice]');
  if (practice && !radioPractices.has(practice)) {
    radioPractices.set(practice, mountRadioPractice(practice, level, describe, nameOf));
  }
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
  const practice = container.querySelector('[data-radio-practice]');
  if (radioPractices.has(practice)) {
    radioPractices.get(practice)();
    radioPractices.delete(practice);
  }
  for (const [host, preview] of previews) {
    if (!container.contains(host)) continue;
    preview.dispose();
    previews.delete(host);
  }
}

function knowsBlock(block, checkMessages = false) {
  if (!block) return true;
  const definition = describe(block.type);
  if (!definition) return false;
  const message = block.fields?.MESSAGE;
  if (checkMessages && definition.messages && message !== undefined &&
      !definition.messages.some(([, key]) => key === message)) return false;
  return knowsBlock(block.next?.block, checkMessages) && Object.values(block.inputs ?? {}).every(({ block: child, shadow }) =>
    knowsBlock(child, checkMessages) && knowsBlock(shadow, checkMessages));
}

function ensureStarter() {
  for (const block of workspace.getTopBlocks(false)) {
    if (block.type !== 'toy_start' || block.isMovable() || block.isDeletable()) continue;
    if (block.data === level.starterActor && block.isEnabled()) continue;
    // Retire empty automatic starts while preserving any saved program attached to one.
    if (!block.getNextBlock()) block.dispose(false);
    else {
      block.setMovable(true);
      block.setDeletable(true);
      block.contextMenu = true;
    }
  }
  if (!level.starterActor) {
    starterBlock = undefined;
    return;
  }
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
    const compatible = structuredClone(draft ?? {});
    compatible.blocks?.blocks?.forEach(upgradeCoordinates);
    Blockly.serialization.workspaces.load(compatible, workspace);
    const previous = new Map(level.scripts.map(({ id, actor }) => [id, actor]));
    for (const block of workspace.getTopBlocks(false)) {
      if (level.roles.includes(block.data)) continue;
      const id = block.id.startsWith('script-') ? block.id.slice(7) : '';
      block.data = previous.get(id) ?? level.legacyOwners?.[id] ?? actorAt(block.getRelativeToSurfaceXY().x);
    }
    ensureStarter();
    resizeEditor();
    workspace.scroll(0, 0, false);
    workspace.clearUndo();
  } finally {
    Blockly.Events.enable();
  }
}

function keepDraft() {
  const draft = Blockly.serialization.workspaces.save(workspace);
  if (level.draftVersion) draft.levelVersion = level.draftVersion;
  progress.drafts[level.id] = draft;
  save();
}

function record(kind, actor, text) {
  trace.push({ kind, actor, text });
}

function actionDetail(actor, key, amount, target, result) {
  const name = nameOf(actor);
  if (Object.hasOwn(directions, key)) return name + '向' + directions[key].label + '移动 ' + amount + ' 格。';
  if (key === 'build') return '士兵在架桥区架好桥。';
  if (key === 'radar') return name + '呼叫雷达，' + questionName(world.board, target) + '是' + enemyNames[result.enemy] + '。';
  if (key === 'shell' || key === 'strike') return name + '向' + directions[target].label + '打击，清除' + enemyNames[result.enemy] + '。';
  if (key === 'missile') return name + '向 ' + target + ' 发射导弹，清除' + enemyNames[result.enemy] + '。导弹剩 ' + world.ammo + ' 枚。';
  return '士兵抵达旗台并拿到旗子。';
}

function focusBlock(id) {
  const block = workspace.getBlockById(id);
  if (!block?.getSvgRoot()) return;
  greenEditor.revealLaneBlock(block.getSvgRoot());
  const bounds = block.getSvgRoot().getBoundingClientRect();
  const canvas = $('#ws').getBoundingClientRect();
  const end = $('.program-footer').getBoundingClientRect().top;
  if (bounds.top < canvas.top || bounds.top > end - 50) {
    const view = workspace.getMetricsManager().getViewMetrics();
    const scroll = workspace.getMetricsManager().getScrollMetrics();
    const next = workspace.scrollY - (bounds.top - canvas.top - 14);
    workspace.scroll(0, Math.max(view.height - scroll.height, Math.min(0, next)), false);
  }
}

function recordLoopMove(actor, id, path) {
  const { tactics } = world.board;
  if (actor !== tactics?.loopActor) return;
  const checkpoints = path.slice(1).filter((cell) => tactics.loopCells.includes(cell));
  if (!checkpoints.length) return;
  let parent = workspace.getBlockById(id)?.getSurroundParent();
  while (parent) {
    if (describe(parent.type)?.kind === 'repeat' && parent.getFieldValue('N') >= 2) {
      const stops = world.tactics.loopMoves.get(id) ?? new Set();
      for (const cell of checkpoints) stops.add(cell);
      world.tactics.loopMoves.set(id, stops);
      return;
    }
    parent = parent.getSurroundParent();
  }
}

function insideRadarDecision(id, actor, cell, enemy) {
  return programParents.get(id)?.some(({ id: condition, branch }) => {
    const decision = radarDecisions.get(condition);
    return decision?.actor === actor && decision.cell === cell && decision.enemy === enemy && branch === decision.pass;
  });
}

function dispatchAirSupport(actor, signal, id) {
  const cell = world.board.airSupport?.[signal];
  if (!cell) return;
  const name = questionName(world.board, cell);
  if (actor !== 'tank' || !insideRadarDecision(id, actor, cell, 'plane')) {
    const message = '请让坦克用雷达条件确认' + name + '是飞机，再发这条攻击口令。';
    world.blockedOrders.set(signal, message);
    return { ok: false, suppress: true, message };
  }
  world.blockedOrders.delete(signal);
  return { ok: true, airSupportCell: cell };
}

function canyonLoopOf(id) {
  let parent = workspace.getBlockById(id)?.getSurroundParent();
  while (parent) {
    if (describe(parent.type)?.kind === 'until' && parent.getInputTargetBlock('COND')?.type === 'toy_foot_at_exit') {
      return parent.id;
    }
    parent = parent.getSurroundParent();
  }
  return null;
}

function tankLoopError(id) {
  const loop = canyonLoopOf(id);
  if (!loop || (world.relay.loop && loop !== world.relay.loop)) {
    return '请把坦克的两步和「广播 跟上」放在同一个「重复到 已出峡谷」里。';
  }
  world.relay.loop = loop;
  return '';
}

const runner = createEventRunner({
  describe,
  onExec(actor, key, amount, id, target, event) {
    active = actor;
    if (world.board.canyon && Object.hasOwn(directions, key)) {
      if (actor === 'foot' && !world.relay.exited && event?.canyonRound !== world.relay.acknowledged) {
        return { ok: false, message: '请把士兵跟上的两步接在坦克通知的「当收到」下面。' };
      }
      if (actor === 'tank' && world.board.canyon.commander === 'tank') {
        const message = tankLoopError(id);
        if (message) return { ok: false, message };
      }
    }
    if (key === NO_ACTION) {
      record(key, actor, nameOf(actor) + '：' + NO_ACTION_MESSAGE);
      return { ok: true, text: NO_ACTION_MESSAGE };
    }
    if (world.board.airSupport) {
      if (key === 'shell' && actor === 'tank' && Object.hasOwn(directions, target)) {
        const pos = world.actors[actor].cell;
        const { dr, dc } = directions[target];
        const cell = cellAt(rowOf(pos) + dr, colOf(pos) + dc);
        if (world.radar.get(cell) === 'tank' && !insideRadarDecision(id, actor, cell, 'tank')) {
          return { ok: false, message: '把开炮积木放进确认' + questionName(world.board, cell) + '是坦克的判断分支。' };
        }
      }
      if (key === 'missile' && canFireMissile(world.board, actor) && event?.airSupportCell !== target) {
        return { ok: false, message: event?.airSupportCell ? '导弹要瞄准口令指定的' +
          questionName(world.board, event.airSupportCell) + '（' + event.airSupportCell + '）。' :
          '先让导弹车收到坦克的攻击口令，再发射导弹。' };
      }
    }
    const hadFlag = world.flagTaken;
    const result = applyAction(world, actor, key, amount, target);
    if (!hadFlag && world.flagTaken) playSound('goal-check');
    if (result.ok) {
      let motion, during;
      if (result.path) {
        recordLoopMove(actor, id, result.path);
        motion = stage.animate(actor, result.path);
        during = nameOf(actor) + '正在移动。';
      } else if (key === 'radar') {
        motion = stage.showRecon(result.target);
        during = '侦察机正在飞往' + questionName(world.board, target) + '。';
      } else if (['missile', 'shell', 'strike'].includes(key)) {
        motion = stage.showShot(world.actors[actor].cell, result.target, key);
        during = key === 'missile' ? '导弹正在飞向 ' + target + '。' : nameOf(actor) + '正在打击相邻目标。';
      }
      if (motion) pendingEffect = { motion, text: during };
      record(key, actor, actionDetail(actor, key, amount, target, result));
    }
    return result;
  },
  onCond(actor, key, target, id, value, event) {
    active = actor;
    const result = inspect(world, actor, key, target, value, event);
    if (!result.ok) return result;
    if (world.tactics && key === 'radarResult') world.tactics.usedRadarDecision = true;
    if (world.board.airSupport && key === 'radarResult') {
      radarDecisions.set(id, { actor, cell: target, enemy: result.enemy, pass: result.pass });
    }
    const checked = key === 'outOfCanyon' ? '查看自己是否已经出峡谷' :
      key === 'lastReport' ? '查看「' + messageName(level, target) + '」是不是第二份回执' :
      '判断' + questionName(world.board, target) + '是不是' + enemyNames[value];
    record('check', actor, nameOf(actor) + checked + '，条件' + (result.pass ? '成立。' : '不成立。'));
    return result.pass;
  },
  onDecision(actor, { op, count, target }) {
    if (op !== 'repeat') return;
    active = actor;
    record('repeat', actor, nameOf(actor) + '开始第 ' + count + ' 次重复，共 ' + target + ' 次。');
  },
  onMessage(actor, key, receivers, id) {
    active = actor;
    const signal = '「' + messageName(level, key) + '」';
    const canyonError = world.board.canyon?.commander === 'tank' && key === 'atPosition' && actor === 'tank'
      ? tankLoopError(id) : '';
    const report = canyonError ? { ok: false, suppress: true, message: canyonError }
      : dispatchAirSupport(actor, key, id) ?? noteReport(world, actor, key, receivers);
    const receiverBusy = report.canyonReceiver && receivers.length === 0 && programScripts().some(({ actor, root }) =>
      actor === report.canyonReceiver && root.isEnabled() && describe(root.type)?.kind === 'receive' &&
      blockKey(root, describe(root.type)) === key);
    const message = receiverBusy ? nameOf(report.canyonReceiver) + '的上一段程序还在运行，没接到这次通知。请缩短「当收到」下面的程序。' : report.message;
    record('send', actor, nameOf(actor) + '广播' + signal + '。');
    if (!report.ok) record('notice', actor, signal + (report.suppress ? '暂未送达。' : '暂不计入报到。') + message);
    if (world.board.canyon && !report.ok) world.error ||= message;
    if (report.suppress) return false;
    if (report.duplicate) {
      record('notice', actor, signal + '已计入报到，重复发送仍算一路。');
    }
    for (const target of receivers) {
      received.add(target);
      record('receive', target, nameOf(target) + '收到' + signal + '。');
    }
    return report;
  },
  onScriptEnd(actor, _trace, root) {
    const { board, relay } = world;
    if (!board.canyon) return;
    const eventKey = blockKey(root, describe(root.type));
    if (actor === 'tank' && (board.canyon.commander === 'tank'
      ? canyonRoundCell(board, 'tank', relay.acknowledged + 1)
      : eventKey === 'advance' && relay.issued > relay.acknowledged)) {
      world.error ||= '坦克停下了，还有一段没有走完并回报。';
    }
    if (actor === 'foot' && eventKey === 'atPosition' && !relay.exited &&
        world.actors.foot.cell !== canyonRoundCell(board, 'foot', relay.acknowledged)) {
      world.error ||= '士兵收到通知后，要把本段的两步都走完。';
    }
  },
  onReceiveAll(actor, key, pending) {
    const detail = pending.length ? '，还在等「' + messageName(level, pending[0]) + '」。' : '，两条消息齐了，开始行动。';
    if (!pending.length) received.add(actor);
    record('receive-all', actor, nameOf(actor) + '收到「' + messageName(level, key) + '」' + detail);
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
    stepFeedback(workspace, id);
  },
});

function refreshTargetPicker() {
  const block = !['running', 'step', 'paused'].includes(status) &&
    aimingBlock && workspace.getBlockById(aimingBlock.id) === aimingBlock &&
    canFireMissile(level.board, aimingBlock.getRootBlock().data) && aimingBlock;
  stage.pickTarget(block ? block.getFieldValue('COORD_ROW') + block.getFieldValue('COORD_COLUMN') : null);
}

function renderControls() {
  document.querySelectorAll('.lane-labels [data-actor]').forEach((header) => {
    const actor = header.dataset.actor;
    header.dataset.active = String(active === actor);
    header.dataset.received = String(received.has(actor));
  });
  $('#runStatus').dataset.state = status;
  $('#ptrLabel').textContent = statuses[status];
  const playing = status === 'running';
  $('#ws').inert = playing || Boolean(pendingEffect);
  $('#btnRun').innerHTML = playing ? icon('pause') + ' 暂停' : icon('play') + (status === 'paused' ? ' 继续' : ' 运行全部');
  for (const id of ['btnStep', 'btnClear', 'btnPalette']) $('#' + id).disabled = playing || Boolean(pendingEffect);
}

function render() {
  renderControls();
  if (pendingEffect) stage.markActive(active);
  else {
    const limit = level.routeBlockLimit;
    stage.render(world, namesForStage(), active, limit && { used: tankRouteBlocks(programScripts()).length, limit });
  }
  refreshTargetPicker();
  const panel = $('#resultBody');
  if (!trace.length && !verdict && !pendingEffect) {
    const hasProgram = programScripts().some(({ root }) => root.getNextBlock());
    const next = hasProgram
      ? (level.readyText ?? '运行前先想一想，谁会先出发。') + '可以先点「执行一步」。'
      : starterGuidance();
    panel.innerHTML = '<div class="result-empty"><strong>等待试跑</strong><p>' + next + '</p></div>';
    return;
  }
  const visibleTrace = pendingEffect ? trace.slice(0, -1) : trace;
  const log = '<ol class="bridge-log" aria-label="运行记录">' + visibleTrace.map(({ kind, actor, text }) =>
    '<li data-event="' + kind + '" data-actor="' + actor + '">' + text + '</li>').join('') + '</ol>';
  const heading = pendingEffect?.text ?? verdict?.text ?? '运行记录';
  const badge = verdict?.earned ? '<span class="res-stars" role="img" aria-label="本次获得 ' + verdict.earned +
    ' 颗星">' + renderRewardStar().repeat(verdict.earned) + '</span>' : '';
  const locate = blamed ? '<button type="button" class="res-where" id="locateProblem">定位出错积木</button>' : '';
  const nextLevel = levels[level.index];
  const advance = verdict?.earned ? '<a class="next-mission" href="#' + (nextLevel?.id ?? 'map') + '">' +
    (nextLevel ? '去下一关 →' : '返回关卡地图') + '</a>' : '';
  panel.innerHTML = '<div class="feedback' + (verdict && !verdict.ok ? ' bad' : '') + '">' +
    '<strong class="res-head">' + heading + badge + '</strong>' + locate + advance + log + '</div>';
  if (blamed) $('#locateProblem').onclick = () => {
    workspace.highlightBlock(blamed);
    focusBlock(blamed);
  };
  if (status === 'running' || status === 'step') panel.querySelector('.bridge-log').scrollTop = panel.querySelector('.bridge-log').scrollHeight;
}

function resetRun(scenario = level.scenarios[0]) {
  clearTimeout(timer);
  timer = undefined;
  pendingEffect = undefined;
  awaitingFinish = false;
  stage.reset();
  world = createWorld(level.board, scenario);
  programParents.clear();
  radarDecisions.clear();
  received.clear();
  trace.length = 0;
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
  const enabledStarts = starting.filter(({ root }) => root.isEnabled());
  const extraStart = level.starterActor && enabledStarts.find(({ root }) => root !== starterBlock);
  if (extraStart) {
    resetRun();
    blamed = extraStart.root.id;
    verdict = { ok: false, text: '请把首发程序接到' + nameOf(level.starterActor) +
      '预放的「开始」下面。其他角色用「当收到」出发。' };
    status = 'failed';
    render();
    return false;
  }
  if (!enabledStarts.length || (!level.starterActor && enabledStarts.length > 1)) {
    resetRun();
    const text = enabledStarts.length > 1 ? '这关选一位首发角色。其他角色可以用「当收到」接力。' :
      starting.length ? '画布上的「开始」已停用。启用一块「开始」再试。' : starterGuidance();
    verdict = { ok: false, text };
    status = 'failed';
    render();
    return false;
  }
  if (level.routeBlockLimit) {
    const routeBlocks = tankRouteBlocks(scripts);
    if (routeBlocks.length > level.routeBlockLimit) {
      resetRun();
      blamed = routeBlocks[level.routeBlockLimit].id;
      verdict = { ok: false, text: '坦克用了 ' + routeBlocks.length + ' 个行进积木，最多 ' +
        level.routeBlockLimit + ' 个。把每一级的两步放进同一个「重复」。' };
      status = 'failed';
      render();
      return false;
    }
  }
  const duplicate = scripts.find(({ root }) => {
    const definition = describe(root.type);
    if (definition?.kind !== 'receiveAll' || !root.isEnabled() || !root.getNextBlock()) return false;
    const [first, second] = blockKey(root, definition);
    return first === second;
  });
  if (duplicate) {
    resetRun();
    blamed = duplicate.root.id;
    verdict = { ok: false, text: '请在「当收到……和……」里选择两条不同的消息。' };
    status = 'failed';
    render();
    return false;
  }
  const current = signature(scripts);
  if (status === 'idle' || verdict || current !== runSignature) {
    const index = level.scenarios.length > 1 ? Math.floor(Math.random() * level.scenarios.length) : 0;
    resetRun(level.scenarios[index]);
    if (world.board.airSupport) {
      for (const { root } of scripts) {
        for (const { id, parents } of compile(workspace, describe, root)) {
          if (id) programParents.set(id, parents);
        }
      }
    }
    runner.load(workspace, scripts);
    runSignature = current;
  }
  return true;
}

function finish() {
  active = undefined;
  verdict = judge(world, level);
  status = verdict.ok ? 'passed' : 'failed';
  if (!verdict.ok) errorFeedback($('#resultBody'));
  if (!verdict.ok) {
    if (world.flagTaken) verdict.text = '旗子已拿到。本次运行有规则错误。' + verdict.text;
    return;
  }
  const firstWin = !creditedStars(level.id);
  const previousRank = currentRank(levels, creditedStars);
  progress.stars[level.id] = level.stars;
  const rank = currentRank(levels, creditedStars);
  verdict.earned = level.stars;
  updateLessonStars(stars(level.id), level.stars, totalStars());
  $('.campaign-rank').textContent = rank;
  save();
  const completed = verdict;
  const currentHash = location.hash;
  const next = levels[level.index];
  openLessonWin({
    stars: completed.earned, firstWin, hasNext: Boolean(next),
    dishName: firstWin ? (rank !== previousRank ? '晋升 ' + rank : '本关授衔 ' + level.rank) : '当前军衔 ' + rank,
    text: level.ending,
    isCurrent: () => verdict === completed && location.hash === currentHash,
    onNext: () => { location.hash = next?.id ?? 'map'; },
  });
}

function stepRun() {
  if (pendingEffect) {
    render();
    return;
  }
  if (awaitingFinish) {
    awaitingFinish = false;
    finish();
    render();
    return;
  }
  const started = performance.now();
  const ended = runner.step() === 'end' || (level.finishOnFlag && world.flagTaken);
  const advance = () => {
    if (ended) {
      awaitingFinish = status === 'paused';
      if (!awaitingFinish) finish();
    }
    render();
    if (status === 'running') timer = setTimeout(stepRun, Math.max(125, 475 - (performance.now() - started)));
  };
  const effect = pendingEffect;
  if (effect) {
    render();
    effect.motion.then(() => {
      if (pendingEffect !== effect) return;
      pendingEffect = undefined;
      advance();
    });
  } else advance();
}

function openCode() {
  greenEditor.resetLaneScroll();
  $('#stageTitle').textContent = level.title;
  $('#codePage').style.setProperty('--lanes', level.roles.length);
  $('#codePage').dataset.lanes = String(level.roles.length);
  laneLabels.replaceChildren(...level.roles.map((id) => programLane(nameOf(id), artOf(id), id)));
  $('.editor-canvas').querySelectorAll('.lane-divider').forEach((node) => node.remove());
  $('.editor-canvas').insertAdjacentHTML('beforeend', level.roles.slice(1).map(() => '<div class="lane-divider" aria-hidden="true"></div>').join(''));
  const types = [...(level.starterActor ? [] : ['start']), 'receive', ...level.blocks]
    .map((name) => typeFor(level, 'toy_' + name));
  const toolbox = buildToolbox(types, describe, { eventRoots: true });
  const onTarget = level.blocks.includes('missile') ? (cell) => {
    if (!aimingBlock || ['running', 'step', 'paused'].includes(status)) return;
    Blockly.DropDownDiv.hideWithoutAnimation();
    const hadGroup = Blockly.Events.getGroup();
    if (!hadGroup) Blockly.Events.setGroup(true);
    try {
      for (const [field, value] of Object.entries(coordinateFields(cell))) aimingBlock.setFieldValue(value, field);
    } finally {
      if (!hadGroup) Blockly.Events.setGroup(false);
    }
    refreshTargetPicker();
  } : null;
  stage = mountStage($('#stage'), level.board, level.roles, art, { onTarget, showStatus: true, requiredBlocks: level.requiredBlocks });
  starterBlock = aimingBlock = undefined;
  workspace = createProgramWorkspace('ws', toolbox, blockScale(0.69 * blockGrowth, display()),
    { minScale: blockScale(baseMinScale(), display()), withGrid: false });
  categories.mount(workspace, toolbox);
  bindProgramDelete(workspace, $('#toast'));
  setPalette(true);
  if (level.draftVersion && progress.drafts[level.id]?.levelVersion !== level.draftVersion) {
    archiveDraft(level.id);
  }
  try {
    loadProgram(progress.drafts[level.id]);
  } catch {
    archiveDraft(level.id);
    loadProgram();
  }
  keepDraft();
  resetRun();
  bindWorkspaceFeedback(workspace);
  workspace.addChangeListener((event) => {
    if (event.type === 'selected') {
      const block = event.newElementId && workspace.getBlockById(event.newElementId);
      if (block || !document.activeElement?.closest('.target-grid')) {
        aimingBlock = block && describe(block.type)?.key === 'missile' ? block : undefined;
      }
      refreshTargetPicker();
    }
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
const creditedStars = (id) => id === 'canyon-relay' ? Math.max(stars(id), stars(retiredSixth)) : stars(id);
const totalStars = () => levels.reduce((sum, item) => sum + creditedStars(item.id), 0);

function useLessonTopbar() {
  $('#topbar').classList.toggle('topbar-with-mission', Boolean(level));
  renderLessonTopbar($('#topbar'), {
    title: '玩具兵团', sound: true, brandWordmark: courseWordmark, renderStar: renderRewardStar, level, count: levels.length, page: route.view,
    mapHref: '#map', homeHref: null, platformHref, earned: level ? stars(level.id) : 0, total: totalStars(),
    onPage: (view) => { location.hash = level.id + (view === 'code' ? '/code' : ''); },
    onPicker: () => openLessonPicker({
      levels, current: level, stars, mapHref: '#map', onSelect: (id) => { location.hash = id; },
      dialogClass: 'grouped-picker', focusCurrent: true,
      renderLevels: (options) => renderPickerLevels(options, renderRewardStar),
    }),
  });
  $('.platform-home')?.addEventListener('click', () => {
    if (workspace && level) keepDraft();
  });
  if (level) {
    const compactLevel = document.createElement('span');
    compactLevel.className = 'compact-level';
    compactLevel.setAttribute('aria-hidden', 'true');
    compactLevel.textContent = level.chapter === '训练' ? '训练 ' + level.chapterIndex : '第 ' + level.chapterIndex + ' 关';
    $('#crumbBtn .icon').before(compactLevel);
  } else if (!platformHref) {
    $('.topbar-start').insertAdjacentHTML('beforeend', '<span class="campaign-top-title" aria-hidden="true">关卡地图</span>');
  }
  $('.topbar-end').insertAdjacentHTML('afterbegin', '<span class="campaign-rank" aria-live="polite">' +
    currentRank(levels, creditedStars) + '</span>');
}

function showRoute() {
  const [id, view] = location.hash.slice(1).split('/');
  const nextLevel = levels.find((item) => item.id === id);
  if (id === 'harbor' || id === retiredSixth) history.replaceState(null, '', '#map');
  if (workspace && nextLevel !== level) {
    clearTimeout(timer);
    pendingEffect = undefined;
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
  applyProgramDisplay(display());
  route = { view: !level ? 'map' : view === 'code' ? 'code' : 'task' };
  document.body.classList.toggle('type-pilot', level?.id === typographyPilot);
  document.body.classList.toggle('show-task', route.view === 'task');
  document.body.classList.toggle('task-viewport', route.view === 'task');
  document.body.classList.toggle('show-map', route.view === 'map');
  for (const page of ['map', 'task', 'code']) $('#' + page + 'Page').hidden = page !== route.view;
  useLessonTopbar();
  if (level) {
    progress.last = level.id;
    save();
  }
  if (route.view === 'map') renderCourseMap($('#mapPage'), {
    levels, recent: levels.find(({ id }) => id === progress.last), stars,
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
    .map((root) => root === starterBlock ? root.getNextBlock() : root)
    .filter(Boolean);
  if (!sectionsToRemove.length) {
    applyProgramReset(sectionsToRemove);
    return;
  }
  const currentWorkspace = workspace;
  const dialog = modal({
    title: '重置这关？',
    body: '<p class="dlg-text">' + (level.starterActor
      ? '保留「开始」，清除其余程序积木，并重新试跑。'
      : '清空程序画布，重新选择第一个出发的角色。') + '</p>',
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
  if (sectionsToRemove.length) playSound('block-delete');
  resizeEditor();
  workspace.scroll(0, 0, false);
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
  stepRun();
};
window.render_game_to_text = () => {
  const inCode = route?.view === 'code' && world;
  return JSON.stringify({
    page: route?.view,
    rank: currentRank(levels, creditedStars),
    mission: level && { id: level.id, title: level.title, award: level.rank },
    progress: { stars: totalStars(), cleared: levels.filter((item) => stars(item.id)).length, total: levels.length },
    ...(inCode ? {
      status, actors: world.actors, ammo: world.ammo, flag: world.board.flag, flagTaken: world.flagTaken,
      contacts: Object.fromEntries(Object.entries(world.enemies).map(([cell, type]) =>
        [cell, world.board.hides?.includes(cell) && !world.radar.has(cell) ? '?' : type])),
      reports: [...world.reports], stationsReached: world.relay?.acknowledged,
    } : {}),
  });
};
showRoute();
