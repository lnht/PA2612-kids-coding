import * as Blockly from 'blockly/core';
import {
  applyGreenCourseTheme, applyProgramDisplay, blockScale, buildToolbox, createGreenEditor,
  createProgramWorkspace, errorFeedback, icon, modal, openLessonWin, playSound, programControls,
  programDisplay, registerBlocks, renderLessonTopbar, stepFeedback,
} from '../index.js';
import previewStyles from './design-system-preview.css';
import { programLane, renderStageStatus } from '../课程框架/green-course.js';
import { moduleIcon } from '../公共素材/积木图标/common-icons.js';

const sampleRoleArt = moduleIcon('<rect x="5" y="9" width="22" height="18" rx="3" fill="#85bb78" stroke="#345b33" stroke-width="2"/><path d="M16 9V4m-3 0h6" stroke="#345b33" stroke-width="2"/><circle cx="11" cy="17" r="2" fill="#244731"/><circle cx="21" cy="17" r="2" fill="#244731"/>');

const $ = (selector) => document.querySelector(selector);
applyGreenCourseTheme({ feedback: true });
document.body.classList.add('design-preview');
const style = document.createElement('style');
style.textContent = previewStyles;
document.head.append(style);
renderLessonTopbar($('#topbar'), {
  title: '组件样板', total: 0, sound: true, platformHref: 'index.html',
});
$('.topbar-start').insertAdjacentHTML('beforeend', '<strong>组件样板</strong>');
$('main').insertAdjacentHTML('afterbegin', `
  <section class="preview-options" aria-label="样板设置">
    <label>编程布局 <select id="previewLayout">
      <option value="balanced">均衡</option><option value="code-first">编程优先</option>
      <option value="stage-first">舞台优先</option></select></label>
    <label>页面密度 <select id="previewDensity">
      <option value="comfort">舒适</option><option value="compact">紧凑</option></select></label>
    <label>积木尺寸 <select id="previewBlocks">
      <option value="large">大</option><option value="medium">中</option>
      <option value="small">小</option></select></label>
    <label>结算星数 <select id="previewStars">
      <option value="1">1 星</option><option value="2">2 星</option>
      <option value="3" selected>3 星</option></select></label>
  </section>`);
$('main').insertAdjacentHTML('beforeend', `
  <section class="preview-comparison" aria-labelledby="comparisonTitle">
    <h2 id="comparisonTitle">按压和控件外观对照</h2>
    <div class="preview-comparison-grid">
      <section class="preview-current"><h3>当前共享外观</h3>
        <button type="button" class="button primary">${icon('play')} 运行</button>
        <button type="button" class="button feedback-demo-card" aria-pressed="false">可选卡片</button>
        <button type="button" class="button" data-preview-dialog="current">${icon('book')} 查看任务</button>
      </section>
      <section class="preview-reference"><h3>参考附件外观试样</h3>
        <button type="button" class="button primary"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4a2 2 0 0 0-3 1.7v12.6A2 2 0 0 0 7 20l12-6.3a2 2 0 0 0 0-3.4z"/></svg> 运行</button>
        <button type="button" class="button feedback-demo-card" aria-pressed="false">可选卡片</button>
        <button type="button" class="button" data-preview-dialog="reference">${icon('book')} 查看任务</button>
      </section>
    </div>
  </section>`);
$('#codePage').hidden = false;
$('#codePage').dataset.lanes = '1';
$('#codePage').style.setProperty('--lanes', '1');
$('#stageTitle').textContent = '舞台与组件';
$('#stage').innerHTML = `
  <button type="button" class="button feedback-demo-card" aria-pressed="false">可选卡片</button>
  <p>比较默认、按下、选中和聚焦状态。各档位可分别调整。</p>
  <div class="preview-buttons"><button class="button primary" type="button" id="previewGoal">完成目标</button>
  <button class="button danger" type="button" id="previewError">演示错误</button>
  <button class="button" type="button" disabled>不可用</button></div>
  <label>试听音效 <select id="previewSound">
    <option value="btn-press">按键</option><option value="block-snap">吸附</option>
    <option value="block-delete">删除</option><option value="step-tick">单步</option>
    <option value="goal-check">目标</option><option value="error-bump">错误</option>
    <option value="star-pop">奖励星</option><option value="level-win">整关通过</option>
  </select></label>
  <button class="button" type="button" id="previewPlaySound" data-sound-preview>试听</button>
  <div id="previewStageStatus"></div>`;
renderStageStatus($('#previewStageStatus'), {
  items: [
    { id: 'ammo', symbol: 'ammo', label: '导弹', value: [{ current: 1 }, ' 枚'] },
    { id: 'route-blocks', symbol: 'blocks', label: '行进积木', value: [{ current: 2 }, ' / 3 个'] },
    { id: 'temperature', symbol: 'heat', label: '锅温', value: '正好' },
    { id: 'reports', symbol: 'process', label: '任务回报', value: [{ current: 1 }, ' 已收到 · ', { current: 2 }, ' 待收到'] },
    { id: 'servings', symbol: 'servings', label: '已出餐', value: [{ current: 1 }, ' / 2 份'] },
  ],
  instruction: { id: 'target', symbol: 'target', label: '坐标选择', value: '点击棋盘选择格子' },
});
const editor = createGreenEditor();
editor.watchCanvas(resize);
editor.laneLabels.replaceChildren(programLane('示例角色', sampleRoleArt));
const definitions = programControls('preview', ['start', 'repeat', 'if']);
const describe = (type) => definitions.find((item) => item.type === type);
registerBlocks(definitions);
const toolbox = buildToolbox(definitions.map(({ type }) => type), describe);
const workspace = createProgramWorkspace('ws', toolbox, .78);
editor.categories.mount(workspace, toolbox);
let paletteOpen = true;
editor.setPalette(workspace, paletteOpen);
function resize() {
  Blockly.svgResize(workspace);
  editor.alignPalette(paletteOpen, paletteOpen ? workspace.getToolbox().getFlyout().getWidth() : 0);
}
function applyOptions() {
  const display = programDisplay({ programDisplay: {
    layout: $('#previewLayout').value, density: $('#previewDensity').value, blocks: $('#previewBlocks').value,
  } });
  applyProgramDisplay(display);
  workspace.setScale(blockScale(.78, display));
  resize();
}
function setProgram() {
  Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [{
    type: 'preview_start', id: 'preview-start', x: 25, y: 25,
    next: { block: { type: 'preview_repeat', id: 'preview-repeat' } },
  }] } }, workspace);
  resize();
}
function result(message, state = '') {
  const content = document.createElement('div');
  content.className = 'feedback' + (state ? ' ' + state : '');
  const title = Object.assign(document.createElement('p'), {
    className: 'res-head' + (state ? ' ' + state : ''),
    textContent: state === 'bad' ? '看看当前积木' : '运行记录',
  });
  const description = Object.assign(document.createElement('p'), { className: 'res-text', textContent: message });
  content.append(title, description);
  $('#resultBody').replaceChildren(content);
}
$('.preview-options').addEventListener('change', applyOptions);
window.addEventListener('resize', resize);
editor.button.onclick = () => {
  paletteOpen = !paletteOpen;
  editor.setPalette(workspace, paletteOpen);
  resize();
};
for (const card of document.querySelectorAll('.feedback-demo-card')) {
  card.onclick = () => card.setAttribute('aria-pressed', String(card.getAttribute('aria-pressed') === 'false'));
}
for (const trigger of document.querySelectorAll('[data-preview-dialog]')) {
  trigger.onclick = () => modal({
    title: '任务说明', name: 'preview-dialog-' + trigger.dataset.previewDialog,
    body: '<p>先读目标，再开始编程。</p>',
    actions: '<button class="button primary" autofocus>回到样板</button>',
  });
}
$('#btnTaskHelp').onclick = () => modal({
  title: '任务说明样板', body: '<p>切换布局、密度和积木尺寸，对照编程区和舞台显示。</p>',
  actions: '<button type="submit" class="button primary" autofocus>回到样板</button>',
});
$('#btnStep').onclick = () => {
  workspace.highlightBlock('preview-repeat');
  stepFeedback(workspace, 'preview-repeat');
  result('正在执行「重复」。');
};
$('#btnRun').innerHTML = icon('play') + ' 运行全部';
$('#btnRun').onclick = () => openLessonWin({
  stars: Number($('#previewStars').value), firstWin: true, hasNext: false,
  text: '组件样板已呈现结算反馈。', isCurrent: () => true, onNext: () => {},
});
$('#btnClear').onclick = () => {
  setProgram();
  result('示例程序已恢复。');
  playSound('block-delete');
};
$('#previewGoal').onclick = () => {
  result('已完成一个目标。');
  playSound('goal-check');
};
$('#previewError').onclick = () => {
  result('程序停住了，看看当前积木。', 'bad');
  errorFeedback($('#resultBody .feedback'));
};
$('#previewPlaySound').onclick = () => playSound($('#previewSound').value);
applyOptions();
setProgram();
result('选择一个操作看看反馈。');
