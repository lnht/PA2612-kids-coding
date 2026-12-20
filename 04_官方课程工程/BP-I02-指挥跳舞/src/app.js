import {
  registerSounds,
  actionSound,
  playTogether,
  stopActions,
  errorFeedback,
} from '../../../02_产品平台与工具/平台基础框架/课程框架/feedback.js';
import { clips } from '../../../02_产品平台与工具/平台基础框架/公共素材/音效/dance.js';
import twist from './twist.mp3';
import kick from './kick.mp3';
import wave from './wave.mp3';
import music from './music/bank.js';
import logo from './forest-stage-V0.4.2.webp';
registerSounds({ ...clips, twist, kick, wave, ...music });
import * as Blockly from 'blockly/core';
import {
  programControls,
  registerBlocks,
  buildToolbox,
  createRunner,
  createProgramWorkspace,
  createProgramPreview,
  sizeProgramPreview,
  bindProgramDelete,
  openCourseStorage,
  applyGreenCourseTheme,
  createGreenEditor,
  renderGreenTask,
  icon,
  modal,
  openLessonPicker,
  settleLessonWin,
  renderLessonTopbar,
  platformHomeHref,
} from '../../../02_产品平台与工具/平台基础框架/index.js';
import {
  orderCourseLevels,
  renderCourseMap,
} from '../../../02_产品平台与工具/平台基础框架/课程框架/course-map.js';
import { programLane } from '../../../02_产品平台与工具/平台基础框架/课程框架/green-course.js';
import { nameCast, validNames } from './actors.js';
import config from './levels.json';
import awards from './awards.json';
import festival from './festival.json';
import { playable, plain } from './tasks.mjs';
import { readTask } from './task-reader.js';
import { mountFestival, exampleFrames } from './festival-stage.js';
import { takeShot, cueIndex } from './festival.mjs';
import { mountDuo } from './duo-stage.js';
const courseLevels = [...config.levels.slice(0,5), ...festival].sort((a,b)=>a.number-b.number);
import { initial, apply, judge, names } from './world.mjs';
import { createRunView } from './run-view.js';
import { glyph } from './action-icons.js';
import { portraits, castPhoto, photographer } from './art.js';
import { mountStage } from './stage.js';
import css from './style.css';

const $ = (s) => document.querySelector(s),
  title = config.title;
document.title = title;
const storage = openCourseStorage(config.storageKey),
  saved = storage.read({ drafts: {}, stars: {} });
let actors = validNames(saved.actors) ? saved.actors : config.actors;
function lessons() {
  const fill = (text) => text.replace(/\{([012])\}/g, (_, i) => actors[i]);
  return orderCourseLevels(
    courseLevels.map((l) => ({
      ...l,
      actors: l.roles.includes('o') ? [actors[0], actors[1], '摄影师'] : actors,
      positionLabel: '第 ' + l.number + ' 关',
      coach: fill(l.coach),
      help: fill(l.help),
      targets: l.targets?.map(fill),
      task: playable(l, actors),
      goal: plain(playable(l, actors)),
      story: fill(l.story),
      hint: fill(l.hint),
      ...awards[l.id],
      mapIcon: l.roles.includes('o') ? photographer : portraits[l.roles.length - 1],
    })),
  );
}
let levels = lessons();
function rename(index) {
  nameCast(
    actors,
    (values) => {
      actors = saved.actors = values;
      persist();
      levels = lessons();
      route();
    },
    index,
  );
}
const stars = (id) => (Number.isInteger(saved.stars[id]) ? Math.min(awards[id].stars, Math.max(0,saved.stars[id])) : 0);
const total = () => levels.reduce((sum, l) => sum + stars(l.id), 0);
const type = (key) => 'dance_' + key;
const describe = registerBlocks([
  ...programControls('dance', ['start']),
  ...[...new Set(levels.flatMap((l) => l.actions))].map((key) => ({
    type: type(key),
    key,
    kind: 'action',
    cat: 'act',
    text: names[key],
    icon: glyph(key),
  })),
]);
applyGreenCourseTheme({ feedback: true });
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
document.body.classList.add('green-single-course', 'dance-course');
const editor = createGreenEditor();
const code = $('#codePage'),
  run = $('#btnRun'),
  step = $('#btnStep'),
  reset = $('#btnClear'),
  result = $('#resultBody');
let roots = [];
const speed = document.createElement('button');
speed.id = 'tempo';
speed.type = 'button';
speed.setAttribute('aria-pressed', 'false');
speed.textContent = '慢速';
$('.result-header').append(speed);
const record = createRunView(result, { modal, pause, inspect(entry, segment) {
  if (segment && entry.frame) {
    pause();
    stage.draw([],entry.frame);
    light(entry.frame.id);
  } else if (entry.frame) review(entry.frame);
  else { pause(); light(entry.ids); }
} });
let slow = false;
speed.onclick = () => {
  slow = !slow;
  speed.setAttribute('aria-pressed', String(slow));
  speed.textContent = slow ? '慢速 ✓' : '慢速';
};
const compare = document.createElement('button');
compare.type = 'button';
compare.id = 'compare';
compare.textContent = '看目标';
compare.hidden = true;
$('.result-header').insertBefore(compare, speed);
let comparing = false,
  viewed;
function comparison(on) {
  comparing = on;
  compare.textContent = on ? '看实拍' : '看目标';
}
compare.onclick = () => {
  stopPreview();
  pause();
  comparison(!comparing);
  stage.draw(scene.frames, viewed, 0, comparing);
};
step.innerHTML = icon('arrow') + ' 单拍';
let ws,
  level,
  stage,
  preview,
  runner,
  scene,
  timer,
  playing = false,
  palette = true,
  finished = false;
const go = (l, view) => (location.hash = l ? l.id + (view === 'code' ? '/code' : '') : 'map');
function size() {
  if (preview) sizeProgramPreview($('#sampleModules'), preview, 0.75);
  if (!ws || code.hidden) return;
  Blockly.svgResize(ws);
  const flyout = ws.getToolbox().getFlyout();
  // Blockly caches the width even when a responsive breakpoint moves the palette.
  const width = parseFloat(getComputedStyle($('#ws')).getPropertyValue('--palette'));
  if (palette && Number.isFinite(width) && flyout.getWidth() !== width) {
    flyout.reflow();
    ws.scroll(0, ws.scrollY, false);
  }
  const offset = palette ? flyout.getWidth() : 0;
  editor.alignPalette(palette, offset);
  if (roots.length < 2) return;
  const lane = ($('.editor-canvas').clientWidth - offset - 16) / roots.length;
  document
    .querySelectorAll('.editor-canvas .lane-divider')
    .forEach((line, i) => line.style.setProperty('--lane-boundary', offset + (i + 1) * lane + 'px'));
  const preferred = Math.min(
    innerWidth < 1100 ? 0.7 : 0.8,
    level.festival
      ? Math.max(
          0.5,
          ($('#ws').clientHeight - $('.program-footer').offsetHeight - 36) / ((level.beats + 1) * 48),
        )
      : 1,
  );
  const scale = Math.max(0.5, Math.min(preferred, (lane - 10) / (roots.length === 3 ? 149 : 195)));
  if (Math.abs(ws.scale - scale) > 0.001) ws.setScale(scale);
  Blockly.Events.disable();
  try {
    roots.forEach((block, i) => {
      const { x, y } = block.getRelativeToSurfaceXY();
      const left =
        (i * lane) / ws.scale +
        Math.max(level.festival && i === 0 ? 24 / ws.scale : 6, (lane / ws.scale - 146) / 2);
      if (Math.abs(x - left) > 0.1 || y !== 16) block.moveBy(left - x, 16 - y);
    });
    ws.scroll(0, ws.scrollY, false);
  } finally {
    Blockly.Events.enable();
  }
}
editor.watchCanvas(size);
window.addEventListener('resize', () => requestAnimationFrame(ruler));
window.addEventListener('resize', size);
function showPalette(visible) {
  palette = visible;
  editor.setPalette(ws, palette);
  size();
  requestAnimationFrame(ruler);
}
editor.button.onclick = () => showPalette(!palette);
function persist() {
  if (ws) saved.drafts[level.id] = Blockly.serialization.workspaces.save(ws);
  storage.write(saved);
}
function status(state, label, msg) {
  $('#runStatus').dataset.state = state;
  $('#ptrLabel').textContent = label;
  if (msg !== undefined) {
    record.clear();
    result.textContent = msg;
  }
}
function stop() {
  clearTimeout(timer);
  playing = false;
  $('#ws').inert = step.disabled = reset.disabled = false;
  run.innerHTML = icon('play') + (finished ? ' 重播' : runner ? ' 继续' : ' 运行全部');
}
function light(ids) {
  document.querySelectorAll('#ws .on-beat').forEach((el) => el.classList.remove('on-beat'));
  Array.from(editor.laneLabels.children).forEach((label, i) => {
    label.classList.toggle('needs-block', Boolean(ids && !ids[i]));
  });
  const blocks = (ids || []).map((id) => id && ws.getBlockById(id)).filter(Boolean);
  ws.highlightBlock(blocks[0]?.id || null);
  followRow(blocks[0]);
  document
    .querySelectorAll('#beatRail span')
    .forEach((el, i) =>
      el.classList.toggle(
        'now',
        !!blocks[0] && Math.abs(blocks[0].getRelativeToSurfaceXY().y - 16 - 48 * (i + 1)) < 3,
      ),
    );
  for (const block of blocks) block.getSvgRoot().classList.add('on-beat');
}
// Music is cued by the same beat as the action. The original dance never advances the child’s program.
let demo;
const songKey = () => 'dance' + String(level.number).padStart(2, '0');
function backing(beat) {
  const name = songKey() + 'b' + (level.cadence && beat === level.beats ? level.cadence : beat);
  const parts = [{ name, group: 'music', gain: 0.84 }];
  if (slow) parts.push({ name, group: 'music', gain: 0.57, delay: 0.8 });
  return parts;
}
function stopPreview() {
  if (!demo) return;
  clearTimeout(demo.timer);
  stopActions();
  const { button, label, editing, original, resume } = demo;
  resume?.();
  demo = undefined;
  button.setAttribute('aria-pressed', 'false');
  button.textContent = original || '▶ 看原舞';
  label.hidden = true;
  stage.draw(editing ? scene.frames : [], editing ? viewed : undefined, 0, editing && comparing);
}

function mountDemo(host, editing) {
  if (!level.demo) return;
  // Use the goal line itself so the demonstration never displaces the photos.
  const strip = host.querySelector('.dance-goal');
  const button = Object.assign(document.createElement('button'), {
    textContent: '▶ 看原舞',
    type: 'button',
    className: 'show-demo',
  });
  button.setAttribute('aria-pressed', 'false');
  const label = document.createElement('span');
  label.hidden = true;
  label.setAttribute('aria-live', 'polite');
  strip.classList.add('demo-controls');
  const direction = document.createElement('strong');
  direction.className = 'dance-order';
  direction.dataset.direction = level.id;
  direction.textContent = level.short;
  const order = document.createElement('span');
  order.className = 'dance-order-beats';
  order.textContent = level.id === 'rewind' ? '4 → 3 → 2 → 1' : '1 → 2 → 3 → 4';
  order.setAttribute('aria-label', '按原舞的拍号排，' + order.textContent.replaceAll(' → ', '、'));
  direction.append(order);
  strip.replaceChildren(button, direction, label);
  button.onclick = () => {
    if (demo) return stopPreview();
    pause();
    demo = { button, label, editing };
    button.setAttribute('aria-pressed', 'true');
    button.textContent = '■ 停止示范';
    let index = 0;
    function next() {
      if (index === level.demo.length) return stopPreview();
      const key = level.demo[index++];
      label.hidden = false;
      label.textContent = '原舞第 ' + index + ' 拍 · ' + names[key];
      stage.showDemo(key, index);
      playTogether([
        { name: key, gain: 0.85 },
        { name: songKey() + 'b' + index, group: 'music', gain: 0.75 },
      ]);
      demo.timer = setTimeout(next, 1000);
    }
    next();
  };
}
let rehearsal = false,
  finalBeat = false,
  plan = [];
function readStacks() {
  const rows = Array.from({ length: level.beats }, () => []);
  roots.forEach((root, i) => {
    let b = root.getNextBlock();
    for (const row of rows) {
      row.push(b ? { key: b.type.slice(6), id: b.id } : null);
      b = b?.getNextBlock();
    }
  });
  return rows;
}
// Read the child's stacks up to, but never including, the requested beat.
function previewPlaces(beat) {
  if (playing || runner || rehearsal || !level.swapRule) return;
  const rows = readStacks();
  const draft = initial(level);
  let before = beat, message;
  for (let i = 0; i < beat - 1; i++) {
    const outcome = apply(draft, rows[i].map(b => b?.key), []);
    if (!outcome.ok) {
      before = i + 1;
      message = outcome.message;
      break;
    }
  }
  const pos = draft.frames.at(-1)?.pos || [0, 1, 2];
  const row = rows[before - 1];
  const ids = row.map(b => b?.id);
  light(ids.every(Boolean) ? ids : null);
  document.querySelectorAll('#beatRail span').forEach((el, i) => el.classList.toggle('now', i === before - 1));
  viewed = undefined;
  stage.draw([], { beat: before, before: true, pos, from: pos, actions: pos.map(() => 'rest'),
    caption: '第' + before + '拍前，' + pos.map((_, p) => level.actors[pos.indexOf(p)] + '站' + (p + 1) + '号位').join('，') });
  status('idle', '预览 · 第' + before + '拍前', message || '第' + before + '拍开始前，从左到右是' +
    pos.map((_, p) => level.actors[pos.indexOf(p)]).join('、') + '。');
}
function syncPhotos() {
  if (!stage?.album) return;
  const live = !!runner && !rehearsal && viewed && viewed === scene.frames.at(-1);
  stage.album(scene.frames, scene, live, live ? cueIndex(level, viewed.beat, plan) : -1);
}
function fire() {
  if (!runner || rehearsal || !level.manual || !viewed || viewed !== scene.frames.at(-1)) return;
  const hit = takeShot(scene, viewed);
  actionSound('photo', { gain: 0.55 });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    $('#stage svg').animate([{ filter: 'brightness(1.65)' }, { filter: 'brightness(1)' }], { duration: 240 });
  syncPhotos();
  if (!hit) viewed.missedShot = true;
  record.update(scene);
  if (finalBeat && hit) finish({ ok: true });
}
let practiceRecord;
function endPractice(success, outcome = {ok:true}) {
  rehearsal = false;
  stop();
  runner = null;
  status(success ? 'passed' : 'failed', success ? '排练成功' : '再练一次');
  record.update(practiceRecord.sample,outcome,practiceRecord.segment);
  practiceRecord = null;
  run.innerHTML = icon('play') + ' 运行全部';
}
function practice(j) {
  stopPreview();
  stopActions();
  stop();
  runner = null;
  rehearsal = true;
  finished = finalBeat = false;
  const end = level.parts[j][0],
    start = j ? level.parts[j - 1][0] : 0;
  const rows = readStacks();
  // Rehearse from the required entrance formation, without mutating or awarding the real performance.
  const sample = initial(level);
  sample.frames = exampleFrames(level).slice(0, start);
  practiceRecord = {sample,segment:{start,end}};
  const button = $('#btnRun');
  playing = true;
  button.innerHTML = icon('pause') + ' 停止排练';
  $('#ws').inert = step.disabled = reset.disabled = true;
  stage.album([], {}, false);
  let k = start;
  function tick() {
    if (k === end) return endPractice(true);
    const row = rows[k++],
      ids = row.map((x) => x?.id);
    const outcome = apply(
      sample,
      row.map((x) => x?.key),
      ids,
    );
    light(ids);
    if (!outcome.ok) return endPractice(false,outcome);
    const f = sample.frames.at(-1);
    viewed = f;
    stage.draw([], f, slow ? 700 : 400);
    playTogether([
      ...backing(k),
      { name: 'beat', gain: 0.4 },
      ...(f.photo ? [{ name: 'photo', gain: 0.4 }] : []),
    ]);
    status('running', '排练 · 第 ' + k + ' 拍');
    if (f.problem) return endPractice(false);
    record.update(sample,null,practiceRecord.segment);
    timer = setTimeout(tick, slow ? 1600 : 800);
  }
  tick();
}
function mountShow(host, editing) {
  const s = (level.festival ? mountFestival : level.seeds ? mountDuo : mountStage)(
    host,
    level,
    editing ? review : undefined,
    zoomTarget,
    fire,
    editing && level.swapRule ? previewPlaces : undefined,
  );
  if (level.festival) {
    if (editing && [9, 16].includes(level.number)) {
      const button = Object.assign(document.createElement('button'), {
        className: 'view-list',
        textContent: '分段排练',
      });
      host.querySelector('.show-line').append(button);
      button.onclick = () => {
        pause();
        const d = modal({
          title: '挑一段练练',
          body:
            '<p class="dlg-text">只演所选的几拍，从这一段的起始队形开始。' +
            (level.manual ? '排练时不用按快门。' : '排练时也要给摄影师排好积木。') +
            '完整演出才能过关。</p><div class="part-list"></div>',
          actions: '<button class="button">返回</button>',
        });
        let start = 1;
        level.parts.forEach(([end, text], j) => {
          const btn = Object.assign(document.createElement('button'), {
            type: 'button',
            className: 'button',
            textContent: '▶ 第 ' + start + '–' + end + ' 拍　' + text,
          });
          btn.onclick = () => {
            d.close();
            practice(j);
          };
          d.querySelector('.part-list').append(btn);
          start = end + 1;
        });
      };
    }
  }
  const labels = host.querySelectorAll('[data-badge]');
  if (level.roles.length > 1) labels.forEach((el, i) => makeRename(el, i));
  if (!editing) {
    const box = $('#castButtons');
    level.roles.forEach((role, i) => {
      if (role === 'o') return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rename-star';
      btn.innerHTML = '<img alt="" src="' + portraits[i] + '">' + level.actors[i] + ' ✎';
      makeRename(btn, i);
      box.append(btn);
    });
    if (level.id === 'follow' || level.number === 14) {
      const lead = level.number === 7;
      const demoBtn = Object.assign(document.createElement('button'), {
        type: 'button',
        className: 'view-list',
        textContent: lead ? '▶ 看四拍示例' : '▶ 看一次换位',
      });
      box.append(demoBtn);
      demoBtn.onclick = () => {
        stopPreview();
        stopActions();
        const frames = lead
          ? ['wave', 'kick', 'clap', 'rest'].map((k, i) => ({
              beat: i + 1,
              actions: [k, ['rest', 'wave', 'kick', 'clap'][i]],
              caption: '第 ' + (i + 1) + ' 拍',
            }))
          : exampleFrames(level).slice(1, 2);
        let n = 0;
        const next = () => {
          if (n === frames.length) {
            stopPreview();
            return;
          }
          const frame = frames[n++];
          s.draw(frames.slice(0, n), frame, lead ? 430 : 950);
          playTogether([
            { name: 'beat', gain: 0.35 },
            { name: lead ? (frame.actions[0] === 'rest' ? 'clap' : frame.actions[0]) : 'right', gain: 0.65 },
          ]);
          demo.timer = setTimeout(next, lead ? 1050 : 1800);
        };
        demo = {
          button: demoBtn,
          original: demoBtn.textContent,
          label: document.createElement('span'),
          editing: false,
        };
        demoBtn.textContent = '■ 停止示范';
        demoBtn.onclick = stopPreview;
        demo.resume = () => {
          demoBtn.onclick = showAgain;
        };
        next();
      };
      const showAgain = demoBtn.onclick;
    }
    const badge = Object.assign(document.createElement('span'), {
      className:'challenge-level',
      textContent:'难度 ' + level.difficulty + ' / 5　首通 ' + level.stars + ' 星',
    });
    box.append(badge);
  }
  return s;
}
function makeRename(el, i) {
  if (level.roles[i] === 'o') return;
  el.setAttribute('aria-label', '给' + level.actors[i] + '改名字');
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.classList.add('renameable');
  el.onclick = () => {
    pause();
    stopPreview();
    rename(i);
  };
  el.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      el.onclick();
    }
  };
}
function ruler() {
  const rail = $('#beatRail');
  if (!ws || !rail || !roots.length || !level?.festival) return;
  const rect = $('#ws').getBoundingClientRect(),
    root = roots[0].getSvgRoot().querySelector('.blocklyPath').getBoundingClientRect();
  const pitch = 48 * ws.scale;
  rail.style.left = Math.max(0, root.left - rect.left - 22) + 'px';
  rail.style.top = root.top - rect.top + pitch + 'px';
  rail.style.setProperty('--pitch', pitch + 'px');
}
function followRow(b) {
  if (!b || !level.festival) return;
  const r = b.getSvgRoot().querySelector('.blocklyPath').getBoundingClientRect(),
    v = $('#ws').getBoundingClientRect();
  const delta =
    Math.max(0, r.bottom - v.bottom + $('.program-footer').offsetHeight + 5) + Math.min(0, r.top - v.top - 4);
  if (delta) ws.scroll(0, ws.scrollY - delta, false);
  ruler();
}

function ready() {
  finalBeat = rehearsal = false;
  practiceRecord = null;
  stopPreview();
  runner = null;
  finished = false;
  stopActions();
  stop();
  comparison(false);
  compare.hidden = true;
  light(null);
  scene = initial(level);
  viewed = undefined;
  stage.draw([]);
  syncPhotos();
  ruler();
  status('idle', '准备好啦', level.swapRule ? '点拍号，看看这一拍开始前谁站在哪儿。' : level.coach);
}
function review(frame) {
  if (!frame) return;
  stopPreview();
  pause();
  comparison(false);
  viewed = frame;
  stage.draw(scene.frames, frame);
  syncPhotos();
  light(frame.id);
  record.select(frame.beat);
}
function finish(execution) {
  finalBeat = false;
  const verdict = judge(scene, execution);
  window.paStudy?.attempt(level.id, verdict.ok, verdict.message, () => Blockly.serialization.workspaces.save(ws), ws);
  runner = null;
  finished = true;
  stop();
  syncPhotos();
  const last = scene.frames.at(-1);
  light(verdict.blockId || last?.id || null);
  status(verdict.ok ? 'passed' : 'failed', verdict.ok ? '演出成功' : '再试一次');
  const focus = record.update(scene, execution);
  if (!verdict.ok) {
    errorFeedback(result, execution.ok ? 0.41 : 0);
    const problem = focus?.frame;
    if (problem) {
      viewed = problem;
      light(problem.id);
      stage.draw(scene.frames, problem);
    }
    return;
  }
  actionSound('applause', { delay: 0.32, gain: 0.58 });
  const run = scene;
  const before = stars(level.id);
  settleLessonWin({
    run,
    level,
    next: levels[level.index],
    decorate(dialog) {
      if (before && before < level.stars)
        dialog.querySelector('.win-gain').textContent = '这次补得 ' + (level.stars-before) + ' 颗星，本关共 ' + level.stars + ' 颗星';
    },
    text: verdict.message,
    saved,
    save: persist,
    stars,
    total,
    delay: slow ? 1050 : 700,
    isCurrent: () => scene === run && finished && Boolean(ws),
  });
}
function advance(continuous) {
  if (finalBeat) return finish({ ok: true });
  stopPreview();
  if (!continuous || !runner) stopActions();
  comparison(false);
  if (!runner) {
    if (!roots.some((root) => root.getNextBlock())) {
      errorFeedback(result);
      status('idle', '还没接好');
      record.update(scene, {ok:false, message:'请把动作积木接到「开始」下面。'});
      return;
    }
    record.clear();
    const kept = scene.album;
    scene = initial(level);
    scene.album = kept;
    plan = readStacks().map((row) => row.map((x) => x?.key));
    finished = false;
    stage.draw([]);
    compare.hidden = true;
    // Each runner reads just its actor's stack. Only the course clock renders a beat.
    runner = roots.map((root) => {
      const lane = { action: null };
      lane.engine = createRunner({
        describe,
        audible: false,
        onExec(key, id) {
          lane.action = { key, id };
          return { ok: true };
        },
      });
      lane.engine.load(ws, root);
      return lane;
    });
  }
  playing = continuous;
  $('#ws').inert = step.disabled = reset.disabled = playing;
  run.innerHTML = playing ? icon('pause') + ' 暂停' : icon('play') + ' 继续';
  const row = runner.map((lane) => {
    lane.action = null;
    lane.engine.step();
    return lane.action;
  });
  const ids = row.map((a) => a?.id);
  const outcome = apply(
    scene,
    row.map((a) => a?.key),
    ids,
  );
  if (!outcome.ok) {
    finish(outcome);
    return;
  }
  light(ids);
  const frame = scene.frames.at(-1);
  const voices = [
    ...new Set(
      frame.actions
        .filter((a) => !['rest', 'snap'].includes(a))
        .map((a) => (a === 'swap' ? 'right' : a === 'highfive' ? (frame.contact ? 'clap' : null) : a))
        .filter(Boolean),
    ),
  ];
  const parts = voices.map((name) => ({
    name,
    gain: voices.length === 1 ? 0.95 : voices.length === 3 ? 0.48 : 0.65,
  }));
  parts.push(...backing(frame.beat));
  parts.push({ name: 'beat', gain: 0.37, rate: frame.beat % 2 ? 1 : 1.32 });
  if (frame.photo)
    parts.push({
      name: 'photo',
      delay: frame.crossing ? (slow ? 1.13 : 0.59) : level.seeds ? (slow ? 0.46 : 0.25) : slow ? 0.35 : 0.19,
      gain: 0.42,
    });
  playTogether(parts);
  viewed = frame;
  stage.draw(scene.frames, frame, frame.crossing ? (slow ? 1250 : 650) : slow ? 700 : 375);
  syncPhotos();
  if (frame.photo && !level.seeds) compare.hidden = false;
  status(continuous ? 'running' : 'step', '第 ' + frame.beat + ' / ' + level.beats + ' 拍');
  const done = runner.every(lane => lane.engine.state.done);
  if (!done || level.number === 16) record.update(scene);
  if (done) {
    if (level.number === 16 && frame.beat === 12 && !frame.problem && !scene.album[1]) {
      finalBeat = true;
      if (continuous) timer = setTimeout(() => finish({ ok: true }), slow ? 1600 : 800);
    } else finish({ ok: true });
  } else if (continuous) timer = setTimeout(() => advance(true), slow ? 1600 : 800);
}
function pause() {
  stopActions();
  if (rehearsal) return endPractice(false);
  if (playing) {
    stop();
    $('#runStatus').dataset.state = 'paused';
    $('#ptrLabel').textContent = '已暂停 · 第 ' + scene.frames.length + ' 拍';
  }
}
run.onclick = () => (playing ? pause() : advance(true));
step.onclick = () => advance(false);
function load(initialDraft) {
  Blockly.Events.disable();
  try {
    ws.clear();
    const roles = level.roles;
    roots = [];
    if (initialDraft) {
      try {
        Blockly.serialization.workspaces.load(initialDraft, ws);
        const starts = ws.getTopBlocks(false).filter((b) => b.type === type('start'));
        if (starts.length === roles.length && roles.every((role) => starts.some((b) => b.data === role))) {
          roots = roles.map((role) => starts.find((b) => b.data === role));
        }
      } catch {}
    }
    if (!roots.length) {
      ws.clear();
      roots = roles.map((role, i) => {
        const start = ws.newBlock(type('start'));
        start.data = role;
        start.initSvg();
        start.render();
        let last = start;
        for (const key of level.seeds?.[i] ?? level.seed) {
          const block = ws.newBlock(type(key));
          block.initSvg();
          block.render();
          last.nextConnection.connect(block.previousConnection);
          last = block;
        }
        return start;
      });
    }
    roots.forEach((root, i) => {
      // Blockly may place a new or restored stack above the visible workspace.
      if (roles.length === 1) {
        const { x, y } = root.getRelativeToSurfaceXY();
        root.moveBy(22 - x, 16 - y);
      }
      if (i < level.fixed) {
        for (let part = root.getNextBlock(); part; part = part.getNextBlock()) {
          part.setMovable(false);
          part.setDeletable(false);
          part.contextMenu = false;
          part.getSvgRoot().classList.add('fixed-move');
        }
      }
      root.setMovable(false);
      root.setDeletable(false);
      root.contextMenu = false;
      const el = root.getSvgRoot();
      el.dataset.lane = roles[i];
      el.setAttribute('aria-label', roles.length > 1 ? '大家一起开始' : '开始跳舞');
      el.addEventListener('click', (e) => {
        if (!playing && !root.getNextBlock()?.getSvgRoot().contains(e.target)) {
          ready();
          advance(true);
        }
      });
    });
    size();
    ws.scroll(0, 0, false);
  } finally {
    Blockly.Events.enable();
    ws.clearUndo();
  }
}
reset.onclick = () => {
  stopPreview();
  const current = ws;
  const dialog = modal({
    title: '把积木恢复到这一关刚开始的样子吗？',
    actions:
      '<button class="button" value="cancel" autofocus>取消</button><button class="button primary" value="reset">重置</button>',
  });
  dialog.addEventListener(
    'close',
    () => {
      if (current === ws && dialog.returnValue === 'reset') {
        actionSound('reset', { action: false });
        load();
        persist();
        ready();
      }
    },
    { once: true },
  );
};
function hints() {
  return (
    '<details class="task-section"><summary>想一想</summary><p>' +
    level.help +
    '</p></details><details class="task-section task-reference"><summary>参考解法</summary><p>' +
    level.hint +
    '</p></details>'
  );
}
$('#btnTaskHelp').onclick = () => {
  stopPreview();
  pause();
  const d = modal({
    title: level.title + ' · 任务说明',
    name: 'mission-help',
    body: '<div class="reader-dialog"></div>' + hints(),
    actions: '<button class="button primary" autofocus>回到编程</button>',
  });
  const reader = d.querySelector('.reader-dialog');
  readTask(reader, level.task);
  // Illustrate each segment in place, even in the all-segments view.
  reader.querySelectorAll('.reader-part').forEach((part, index) => {
    const pictures = document.createElement('div');
    pictures.className = 'score-sheet';
    stage.illustrate?.(pictures, index);
    if (pictures.childElementCount) part.append(pictures);
  });
};
function zoomTarget(img) {
  stopPreview();
  pause();
  const dialog = modal({
    title: '舞台示意图',
    body: '<div class="zoom-shot"></div>',
    actions: '<button class="button primary" autofocus>看好啦</button>',
  });
  dialog.querySelector('.zoom-shot').append(img.cloneNode());
}
function mountCode() {
  $('#stageTitle').textContent = level.title;
  stage = mountShow($('#stage'), true);
  mountDemo($('#stage'), true);
  const roles = level.roles;
  editor.resetLaneScroll();
  code.dataset.lanes = String(roles.length);
  code.style.setProperty('--lanes', String(roles.length));
  editor.laneLabels.replaceChildren(
    ...roles.map((role, i) => programLane(level.actors[i], role === 'o' ? photographer : portraits[i], role)),
  );
  Array.from(editor.laneLabels.children).forEach(makeRename);
  document.querySelectorAll('.editor-canvas .lane-divider').forEach((line) => line.remove());
  for (let i = 1; i < roles.length; i++)
    $('.editor-canvas').insertAdjacentHTML(
      'beforeend',
      '<div class="lane-divider" aria-hidden="true"></div>',
    );
  Array.from(editor.laneLabels.children).forEach((el, i) =>
    el.classList.toggle('prearranged', i < level.fixed),
  );
  const toolbox = buildToolbox(level.actions.map(type), describe);
  code.classList.add('palette-visible');
  $('.code-main').classList.remove('palette-closed');
  ws = createProgramWorkspace('ws', toolbox, innerWidth < 460 ? 0.63 : innerWidth < 1100 ? 0.7 : 0.8, {
    withGrid: false,
  });
  editor.categories.mount(ws, toolbox);
  showPalette(true);
  // Lock only the supplied choreography. Loading the saved workspace and resetting still connect normally.
  if (level.fixed) {
    const checker = ws.connectionChecker;
    const compatible = checker.doTypeChecks.bind(checker);
    checker.doTypeChecks = (a, b) => {
      if (
        Blockly.Events.isEnabled() &&
        [a, b].some((c) => {
          const root = c.getSourceBlock().getRootBlock();
          return roots.slice(0, level.fixed).includes(root);
        })
      )
        return false;
      return compatible(a, b);
    };
  }
  load(saved.drafts[level.id]);
  if (level.festival) {
    const rail = document.createElement('div');
    rail.id = 'beatRail';
    for (let i = 1; i <= level.beats; i++) {
      const tick = Object.assign(document.createElement('span'), { textContent: i });
      if (level.swapRule) {
        tick.className = 'preview-tick';
        tick.title = '看第' + i + '拍开始前的站位';
        tick.onclick = () => runner || finished ? review(scene.frames[i-1]) : previewPlaces(i);
      }
      rail.append(tick);
    }
    $('#ws').append(rail);
    ws.addChangeListener((e) => {
      if (e.type === 'viewport_change') ruler();
    });
  }
  ready();
  bindProgramDelete(ws, $('#toast'));
  const current = ws;
  ws.addChangeListener((e) => {
    if (current !== ws || !['create', 'delete', 'move', 'change'].includes(e.type)) return;
    persist();
    ready();
  });
}
const oldLinks = new Map([
  ['spotlight', 'follow'],
  ['shadow', 'follow'],
  ['encore', 'partners'],
  ['greet', 'switch'],
  ['cover', 'portrait'],
  ['mixup', 'snapshots'],
  ['shutter','snapshots'],
  ['missing','together'],
  ['wave','ripple'],
  ['duet', 'portrait'],
  ['spring', 'filling'],
  ['side', 'greeting'],
  ['sandwich', 'echo'],
]);
function route() {
  record.clear();
  finalBeat = rehearsal = false;
  practiceRecord = null;
  $('#beatRail')?.remove();
  stopPreview();
  stop();
  stopActions();
  stage?.dispose();
  stage = null;
  runner = null;
  if (ws) {
    persist();
    roots = [];
    ws.dispose();
    ws = null;
  }
  preview?.dispose();
  preview = null;
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  const [id, view] = location.hash.slice(1).split('/');
  // Preserve old bookmarks. New exercises keep separate drafts and stars.
  const target = oldLinks.get(id) ?? id;
  level = levels.find((l) => l.id === target);
  const page = !level ? 'map' : view === 'code' ? 'code' : 'task';
  document.body.classList.toggle('task-viewport', page === 'task');
  $('#topbar').classList.toggle('topbar-with-mission', !!level);
  for (const p of ['map', 'task', 'code']) $('#' + p + 'Page').hidden = p !== page;
  renderLessonTopbar($('#topbar'), {
    title,
    brandWordmark: logo,
    sound: true,
    mapHref: '#map',
    homeHref: null,
    platformHref: platformHomeHref(__PLATFORM_BUNDLE__),
    linkBrandToMap: true,
    level,
    count: levels.length,
    compactPosition: level ? '第 ' + level.number + ' 关' : null,
    page,
    earned: level ? stars(level.id) : 0,
    total: total(),
    onPage: (v) => go(level, v),
    onPicker: () => {
      stopPreview();
      pause();
      openLessonPicker({
        levels,
        current: level,
        stars,
        mapHref: '#map',
        onSelect: (key) => go(levels.find((l) => l.id === key)),
      });
    },
  });
  if (!level) {
    $('.topbar-end').prepend(
      Object.assign(document.createElement('button'), {
        className: 'quiet',
        id: 'rename',
        type: 'button',
        textContent: '改名字',
        onclick: rename,
      }),
    );
    renderCourseMap($('#mapPage'), {
      title,
      levels,
      stars,
      courseMap: {
        caption: '第 2 课 · 顺序与表示',
        story:
          '森林舞台亮灯啦！小导演，请给小老鼠' +
          actors[0] +
          '、大熊猫' +
          actors[1] +
          '和小狗' +
          actors[2] +
          '编一段舞。让猫头鹰拍下最精彩的瞬间吧！',
        image: castPhoto(actors),
        alt: '森林舞团合照，从左到右是' + actors.join('、') + '。',
      },
    });
    for (const l of levels) {
      const a = $('#mapPage a[href="#' + l.id + '"]');
      if (a && l.index !== l.number) {
        a.querySelector('.route-index').textContent = l.number;
        a.setAttribute(
          'aria-label',
          a.getAttribute('aria-label').replace('第' + l.index + '关', '第' + l.number + '关'),
        );
      }
    }
  } else {
    saved.last = level.id;
    persist();
    if (page === 'task') {
      renderGreenTask($('#taskPage'), {
        ...level,
        codeHref: '#' + level.id + '/code',
        sections:
          '<div id="castButtons" aria-label="给舞伴改名字"></div>' +
          '<div class="stage-example"></div><div id="taskScore"></div>' +
          (level.coach && level.number <= 3 ? '<p class="dance-tip">' + level.coach + '</p>' : '') +
          '<section class="task-section"><h3>本关积木</h3><div class="concept-preview" id="sampleModules"></div></section>' +
          hints(),
      });
      const slot = $('#taskPage .stage-example');
      slot.append($('#taskStage'));
      const goal = document.createElement('div');
      goal.className = 'task-goal';
      $('#taskPage .task-goal').replaceWith(goal);
      stage = mountShow($('#taskStage'), false);
      const illustration = $('#taskScore');
      readTask(goal, level.task, (i) => {
        stopPreview();
        illustration.replaceChildren();
        stage.illustrate?.(illustration, i);
      });
      $('#taskPage .pilot-brief .task-frame-body').scrollTop = 0;
      mountDemo($('#taskStage'), false);
      preview = createProgramPreview(
        $('#sampleModules'),
        level.actions.map((key) => ({ type: type(key) })),
      );
      size();
    } else mountCode();
  }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
window.addEventListener('pagehide', () => {
  stopPreview();
  pause();
  persist();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopPreview();
    pause();
  }
});
route();
if (!validNames(saved.actors)) {
  saved.actors = actors;
  persist();
  rename();
}
