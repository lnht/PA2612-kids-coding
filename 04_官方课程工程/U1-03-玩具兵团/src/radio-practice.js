import * as Blockly from 'blockly/core';
import {
  createEventRunner,
} from '../../../02_产品平台与工具/平台基础框架/index.js';
import { messageName } from './level.js';
import { broadcast, chain, go, receive, receiveAll, scopedBlock, start } from './levels/scripts.js';
import { applyAction, createWorld, directions, noteReport } from './world.js';

export function renderRadioPractice(level, { nameOf, artOf }) {
  if (!level.radioPractice) return '';
  const { message } = level.radioPractice;
  const roles = level.roles.map((actor) => `<div class="radio-practice-role" data-practice-role="${actor}">
    <img src="${artOf(actor)}" alt="">
    <strong>${nameOf(actor)}</strong>
    <span data-radio-status></span>
  </div>`).join('');
  return `<section class="task-section radio-practice" data-radio-practice>
    <h3>先猜，再单步看</h3>
    <p>士兵准备广播「${messageName(level, message)}」。先看谁出发，再看士兵什么时候动。</p>
    <div class="radio-practice-roles">${roles}</div>
    <fieldset data-radio-prediction>
      <legend>你猜谁会动？</legend>
      <label><input type="radio" name="radio-prediction" value="tank"> 只有坦克1</label>
      <label><input type="radio" name="radio-prediction" value="tank2"> 只有坦克2</label>
      <label><input type="radio" name="radio-prediction" value="both"> 两辆坦克</label>
      <label><input type="radio" name="radio-prediction" value="none"> 都不动</label>
    </fieldset>
    <div class="radio-practice-controls">
      <button type="button" class="button primary" data-radio-step disabled>执行一步</button>
      <button type="button" class="button" data-radio-reset hidden>再猜一次</button>
    </div>
    <div aria-live="polite">
      <p data-radio-feedback hidden></p>
      <ol data-radio-log aria-label="演练记录" hidden></ol>
    </div>
  </section>`;
}

export function mountRadioPractice(host, level, describe, nameOf) {
  const { message, actions } = level.radioPractice;
  const sender = level.starterActor;
  const signal = '「' + messageName(level, message) + '」';
  const fieldset = host.querySelector('[data-radio-prediction]');
  const step = host.querySelector('[data-radio-step]');
  const replay = host.querySelector('[data-radio-reset]');
  const feedback = host.querySelector('[data-radio-feedback]');
  const log = host.querySelector('[data-radio-log]');
  const cards = new Map([...host.querySelectorAll('[data-practice-role]')].map((card) =>
    [card.dataset.practiceRole, card]));
  const workspace = new Blockly.Workspace();
  const scripts = [
    { id: 'send', actor: sender, body: chain(start(), broadcast(message)) },
    ...actions.map(({ actor, commands, report }) =>
      ({ id: actor, actor, body: chain(receive(message), ...commands, broadcast(report)) })),
    { id: 'join', actor: sender, body: chain(receiveAll(...actions.map(({ report }) => report)), go('south', 1)) },
  ];
  let world;
  Blockly.serialization.workspaces.load({ blocks: {
    languageVersion: 0,
    blocks: scripts.map(({ id, body }) => ({ ...scopedBlock(level, body), id: 'radio-practice-' + id })),
  } }, workspace);
  const program = scripts.map(({ actor, id }) => ({ actor, root: workspace.getBlockById('radio-practice-' + id) }));

  function setStatus(actor, state, text) {
    const card = cards.get(actor);
    card.dataset.state = state;
    card.querySelector('[data-radio-status]').textContent = text;
  }

  function record(kind, text) {
    const entry = document.createElement('li');
    entry.dataset.event = kind;
    entry.textContent = text;
    log.append(entry);
  }

  const runner = createEventRunner({
    describe,
    onMessage(actor, key, receivers) {
      const sent = '「' + messageName(level, key) + '」';
      setStatus(actor, 'sent', '已广播' + sent);
      record('send', nameOf(actor) + '广播' + sent + '。');
      if (key !== message) return noteReport(world, actor, key);
      for (const receiver of receivers) {
        setStatus(receiver, 'received', '已收到，准备行动');
        record('receive', nameOf(receiver) + '收到' + signal + '。');
      }
      const guess = fieldset.querySelector('input:checked').value;
      feedback.textContent = (guess === 'both' ? '猜对了。' : '看看两条接收记录。') +
        '士兵只发了一次，两辆坦克都收到了。再单步看看它们各做什么。';
      feedback.hidden = false;
      log.hidden = false;
    },
    onReceiveAll(actor, key, pending) {
      const text = pending.length
        ? '还在等「' + messageName(level, pending[0]) + '」'
        : '两条消息齐了，准备出发';
      setStatus(actor, pending.length ? 'waiting' : 'received', text);
      record('receive-all', nameOf(actor) + '收到「' + messageName(level, key) + '」，' + text + '。');
    },
    onExec(actor, key, amount, _id, target) {
      const result = applyAction(world, actor, key, amount, target);
      const action = key === 'shell' ? '清除守卫' : '向' + directions[key].label + '移动 ' + amount + ' 格';
      setStatus(actor, result.ok ? 'acted' : 'blocked', result.ok ? action : result.message);
      record('action', nameOf(actor) + (result.ok ? action : result.message) + '。');
      return result;
    },
  });

  function reset() {
    world = createWorld(level.board, level.scenarios[0]);
    runner.load(workspace, program);
    fieldset.disabled = false;
    for (const choice of fieldset.querySelectorAll('input')) choice.checked = false;
    step.disabled = true;
    replay.hidden = true;
    feedback.hidden = log.hidden = true;
    log.replaceChildren();
    setStatus(sender, 'waiting', '准备广播');
    for (const { actor } of actions) setStatus(actor, 'waiting', '等「当收到」' + signal);
  }

  fieldset.onchange = () => { step.disabled = false; };
  step.onclick = () => {
    fieldset.disabled = true;
    if (runner.step() === 'end') {
      step.disabled = true;
      replay.hidden = false;
      feedback.textContent = '同一条广播叫来两辆坦克。两辆坦克各自回报，士兵收到两条后才出发。';
      replay.focus({ preventScroll: true });
    }
  };
  replay.onclick = () => {
    reset();
    fieldset.querySelector('input').focus({ preventScroll: true });
  };
  reset();
  return () => workspace.dispose();
}
