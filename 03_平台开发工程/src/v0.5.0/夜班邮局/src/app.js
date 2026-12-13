import * as Blockly from 'blockly/core';
import { bindProgramDelete, modal, mountSingleRoleCourse } from '../../../index.js';
import { course } from './course.js';
import { firstLetter } from './levels/first-letter.js';
import { moonDesk } from './levels/moon-desk.js';
import { definitionsOf } from './blocks.js';
import { world } from './world/lane.js';
import { renderLane, mapArt, robotArt } from './lane-view.js';
import { installNightPost, taskBody } from './pages.js';
import css from './stage.css';

const style = document.createElement('style');
style.textContent = css;
document.head.append(style);
document.body.classList.add('night-post');
const levels = [firstLetter, moonDesk].map(level => ({
  ...level, story:level.task.scene, goal:level.task.goal,
  hint:level.task.help.solution.steps.join(' '),
  blocks:level.blocks.filter(type => type !== level.start),
}));
installNightPost({ course, levels });
mountSingleRoleCourse({
  id:course.id, title:course.title, storageKey:course.storageKey, mapIcon:mapArt,
  role:{label:'阿邮',icon:robotArt}, definitions:definitionsOf(), levels,
  world:{ ...world, render:renderLane },
});

// 规则只约束这门课的重复块；草稿中已经设好的次数由 Blockly 按原值恢复。
const repeat = Blockly.Blocks.post_repeat;
const initialize = repeat.init;
repeat.init = function() {
  initialize.call(this);
  this.setFieldValue('2','N');
};

function currentLevel() {
  return levels.find(level => level.id === location.hash.slice(1).split('/')[0]);
}
function showTaskSections() {
  const level = currentLevel();
  if (!level || document.querySelector('#taskPage').hidden) return;
  const reference = document.querySelector('#taskPage details.task-reference');
  if (reference) reference.outerHTML = level.taskSections;
  if (level.id === 'moon-desk') {
    const note = document.createElement('p');
    note.textContent = '重复次数填 1–20；框内放 1–20 个动作，暂不把重复框套在一起。';
    document.querySelector('#taskPage .np-reference').before(note);
  }
}
showTaskSections();
window.addEventListener('hashchange', showTaskSections);
document.querySelector('#btnTaskHelp').onclick = () => {
  const level = currentLevel();
  if (!level) return;
  if (document.querySelector('#runStatus').dataset.state === 'running') document.querySelector('#btnRun').click();
  const body = taskBody(course,level);
  modal({title:level.title, body:body.scene + body.goal + level.dialogHelp,
    actions:'<button class="button primary" autofocus>回到编程</button>'});
};

function editorWorkspace() {
  const host = document.querySelector('#ws');
  return Blockly.Workspace.getAll().find(ws =>
    !ws.isFlyout && ws.getParentSvg && host.contains(ws.getParentSvg()));
}
const bound = new WeakSet();
function bindEditing() {
  const ws = editorWorkspace();
  if (ws && !bound.has(ws)) {
    bindProgramDelete(ws, document.querySelector('#toast'));
    bound.add(ws);
  }
}
bindEditing();
window.addEventListener('hashchange',bindEditing);

// 在执行第一块前指出空框或未开放的结构，仅检查从“开始”实际连上的程序。
function checkLoops(event) {
  const ws = editorWorkspace();
  const start = ws?.getTopBlocks(false).find(b => b.type === 'post_start');
  for (let block = start?.getNextBlock(); block; block = block.getNextBlock()) {
    if (block.type !== 'post_repeat') continue;
    let count = 0, issue = '';
    for (let item = block.getInputTargetBlock('DO'); item; item = item.getNextBlock()) {
      count++;
      if (item.type === 'post_repeat') issue = '这关先把两个重复框分开放。';
    }
    if (!count) issue = '重复框里还没有动作。';
    if (count > 20) issue = '一只重复框最多放 20 个动作。';
    if (issue) {
      event.stopImmediatePropagation();
      ws.highlightBlock(block.id);
      document.querySelector('#ptrLabel').textContent = '试跑未通过';
      document.querySelector('#runStatus').dataset.state = 'failed';
      document.querySelector('#resultBody').textContent = issue;
      return;
    }
  }
}
for (const id of ['btnRun','btnStep']) document.getElementById(id).addEventListener('click',checkLoops,true);
