import * as Blockly from 'blockly/core';
import { registerBlocks, buildToolbox } from '../../program-modules/blocks.js';
import { createProgramWorkspace, bindProgramFilters, selectProgramCategory } from './editor.js';
import { createRunner, topBlockOf } from './engine.js';
import { icon, modal, openLessonPicker, openLessonWin, renderLessonMap, renderLessonTopbar, updateLessonStars } from './lesson-shell.js';
import { openCourseStorage } from './storage.js';

export function mountSingleRoleCourse({ id, title, mapIcon, definitions, levels, world, storageKey = id + '.v1' }) {
  const $ = (selector) => document.querySelector(selector);
  const entries = levels.map((level, index) => ({ ...level, index: index + 1 }));
  const types = new Set(definitions.map(({ type }) => type));
  if (!/^[\w-]+$/.test(id) || !entries.length || types.size !== definitions.length ||
      new Set(entries.map(({ id }) => id)).size !== entries.length ||
      entries.some(level => !/^[\w-]+$/.test(level.id) || !Number.isInteger(level.stars) ||
        level.stars < 1 || level.stars > 3 || !types.has(level.start) || level.blocks.some(type => !types.has(type)))) {
    throw new Error('检查课程和关卡 ID、星数、首发模块与开放模块。');
  }
  const available = new Set(entries.flatMap(({ blocks }) => blocks));
  const active = definitions.filter(({ type }) => available.has(type));
  if (active.some(({ kind }) => ['broadcast', 'receive'].includes(kind))) {
    throw new Error('广播与接收请由课程通过 createEventRunner 组装。');
  }
  if (active.some(({ kind }) => ['if', 'until'].includes(kind)) && typeof world.check !== 'function') {
    throw new Error('使用条件模块的课程需要提供 world.check。');
  }
  const describe = registerBlocks(definitions);
  const storage = openCourseStorage(storageKey);
  const saved = { drafts: {}, stars: {}, last: null, ...storage.read({}) };
  const save = () => storage.write(saved);
  const stars = (id) => saved.stars[id] ?? 0;
  const total = () => entries.reduce((sum, entry) => sum + stars(entry.id), 0);
  let level, workspace, runner, scene, timer;
  let running = false;
  const filters = $('.filters');
  const result = $('#resultBody');
  $('#wsHint').hidden = true;
  $('.hint-toggle').hidden = true;

  function go(entry, view) {
    location.hash = entry ? entry.id + (view === 'code' ? '/code' : '') : 'map';
  }

  function stop() {
    clearTimeout(timer);
    running = false;
    $('#ws').inert = false;
    $('#btnStep').disabled = false;
    $('#btnClear').disabled = false;
    $('#btnRun').innerHTML = icon('play') + ' 运行全部';
  }

  function status(state, text) {
    $('#runStatus').dataset.state = state;
    $('#ptrLabel').textContent = text;
  }

  function persist() {
    saved.drafts[level.id] = Blockly.serialization.workspaces.save(workspace);
    save();
  }

  function starter() {
    const block = workspace.newBlock(level.start);
    block.initSvg();
    block.render();
    block.moveBy(20, 16);
    block.setDeletable(false);
    block.setMovable(false);
  }

  function ready() {
    stop();
    runner = null;
    scene = world.create(level);
    world.render($('#stage'), scene, level);
    status('idle', '等待试跑');
    result.textContent = '把动作模块接到「开始」下面，再试跑。';
  }

  function runStep(continuous) {
    if (!runner) {
      const entry = topBlockOf(workspace, describe);
      if (!entry?.getNextBlock()) {
        result.textContent = '请先把动作模块接到「开始」下面。';
        return;
      }
      runner = createRunner({
        describe,
        onExec(key, _id, amount, target) {
          const action = world.apply(scene, key, amount, target, level);
          world.render($('#stage'), scene, level);
          result.textContent = action.message;
          return action;
        },
        onCond: world.check && ((key, target, _id, value) => world.check(scene, key, target, value, level)),
        onHighlight: (id) => workspace.highlightBlock(id),
        onEnd(execution, trace) {
          stop();
          runner = null;
          const verdict = execution.ok ? world.judge(scene, level, trace) : execution;
          status(verdict.ok ? 'passed' : 'failed', verdict.ok ? '试跑通过' : '试跑未通过');
          result.textContent = verdict.message;
          if (!verdict.ok) return;
          const firstWin = !stars(level.id);
          const current = level;
          const next = entries[level.index];
          saved.stars[level.id] = level.stars;
          save();
          updateLessonStars(level.stars, level.stars, total());
          openLessonWin({ stars: level.stars, firstWin, text: verdict.message, hasNext: Boolean(next),
            isCurrent: () => level === current && Boolean(workspace), onNext: () => go(next, 'task') });
        },
      });
      scene = world.create(level);
      world.render($('#stage'), scene, level);
      runner.load(workspace, entry);
    }
    if (continuous) {
      running = true;
      $('#ws').inert = true;
      $('#btnClear').disabled = $('#btnStep').disabled = true;
      $('#btnRun').innerHTML = icon('pause') + ' 暂停';
    }
    status(continuous ? 'running' : 'step', continuous ? '运行中' : '单步试跑');
    if (runner.step() === 'continue' && continuous) timer = setTimeout(() => runStep(true), 360);
  }

  function route() {
    stop();
    if (workspace) {
      persist();
      workspace.dispose();
      workspace = null;
    }
    for (const card of document.querySelectorAll('dialog[open]')) card.close();
    const [routeId, requested] = location.hash.slice(1).split('/');
    level = entries.find(({ id }) => id === routeId);
    const page = !level ? 'map' : requested === 'code' ? 'code' : 'task';
    for (const pane of ['map', 'task', 'code']) $('#' + pane + 'Page').hidden = pane !== page;
    renderLessonTopbar($('#topbar'), { title, mapHref: '#map', homeHref: null, level, count: entries.length, page,
      earned: level ? stars(level.id) : 0, total: total(), onPage: view => go(level, view),
      onPicker: () => openLessonPicker({ levels: entries, current: level, stars, mapHref: '#map',
        onSelect: id => go(entries.find(entry => entry.id === id), 'task') }),
    });
    if (page === 'map') {
      renderLessonMap($('#mapPage'), { title, course: '编程练习', prompt: '选择一个任务开始。',
        levels: entries, recent: entries.find(entry => entry.id === saved.last), stars, image: () => mapIcon });
    } else {
      saved.last = level.id;
      save();
      if (page === 'task') {
        $('#taskPage').innerHTML = '<div class="task-brief"><h1 id="taskTitle"></h1><p></p></div>' +
          '<div class="task-design"><h2>任务说明</h2><details class="reference"><summary>提示</summary><p></p></details>' +
          '<div class="design-footer"><a class="button primary" id="startCode">去编程</a></div></div>';
        $('#taskTitle').textContent = level.title;
        $('.task-brief p').textContent = level.goal;
        $('.reference p').textContent = level.hint;
        $('#startCode').href = '#' + level.id + '/code';
      } else {
        $('#kitchenTitle').textContent = level.title;
        const toolbox = buildToolbox(level.blocks, describe);
        $('.code-main').classList.remove('palette-closed');
        $('#btnPalette').setAttribute('aria-expanded', 'true');
        $('#btnPalette').textContent = '收起模块';
        workspace = createProgramWorkspace('ws', toolbox, 0.8);
        bindProgramFilters(filters, toolbox, index => selectProgramCategory(workspace, filters, index));
        selectProgramCategory(workspace, filters, 0);
        if (saved.drafts[level.id]) {
          try { Blockly.serialization.workspaces.load(saved.drafts[level.id], workspace); }
          catch { workspace.clear(); }
        }
        if (!topBlockOf(workspace, describe)) starter();
        workspace.clearUndo();
        ready();
        workspace.addChangeListener((event) => {
          if (!['create', 'delete', 'move', 'change'].includes(event.type)) return;
          persist();
          ready();
        });
      }
    }
    window.scrollTo(0, 0);
  }

  $('#btnStep').onclick = () => runStep(false);
  $('#btnRun').onclick = () => {
    if (running) {
      stop();
      status('paused', '已暂停');
      $('#btnRun').innerHTML = icon('play') + ' 继续';
    } else runStep(true);
  };
  $('#btnClear').onclick = () => {
    const current = workspace;
    const dialog = modal({ title: '重置这关？', actions:
      '<button class="button" value="cancel" autofocus>再想想</button><button class="button danger" value="reset">重置</button>' });
    dialog.addEventListener('close', () => {
      if (dialog.returnValue !== 'reset' || current !== workspace) return;
      workspace.clear();
      starter();
      persist();
      ready();
    });
  };
  $('#btnTaskHelp').onclick = () => {
    if (running) $('#btnRun').click();
    const dialog = modal({ title: level.title, body: '<p class="dlg-text"></p>',
      actions: '<button class="button primary" autofocus>回到编程</button>' });
    dialog.querySelector('.dlg-text').textContent = level.goal + ' ' + level.hint;
  };
  $('#btnPalette').onclick = () => {
    const toolbox = workspace.getToolbox();
    const open = $('#btnPalette').getAttribute('aria-expanded') === 'true';
    if (open) toolbox.clearSelection();
    else selectProgramCategory(workspace, filters, Number(filters.querySelector('[aria-pressed="true"]')?.dataset.category ?? 0));
    $('.code-main').classList.toggle('palette-closed', open);
    $('#btnPalette').setAttribute('aria-expanded', String(!open));
    $('#btnPalette').textContent = open ? '展开模块' : '收起模块';
    Blockly.svgResize(workspace);
  };
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', () => { if (workspace) Blockly.svgResize(workspace); });
  window.addEventListener('pagehide', () => { if (workspace) persist(); });
  route();
}
