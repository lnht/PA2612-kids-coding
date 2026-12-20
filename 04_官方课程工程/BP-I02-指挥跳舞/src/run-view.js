import { report } from './run-report.mjs';

const labels = {missed:'漏拍', ok:'✓ 正确', error:'要修改', linked:'受影响', blocked:'未完成', pending:'未执行', extra:'多余'};
function element(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

export function createRunView(host, { modal, pause, inspect }) {
  const expand = element('button', 'expand-record', '全部记录');
  expand.type = 'button';
  expand.hidden = true;
  host.closest('.result-panel').querySelector('.result-header').insertBefore(expand, document.querySelector('#tempo'));
  const summary = element('div','beat-summary');
  const list = element('div','beat-log');
  list.setAttribute('role','group');
  list.setAttribute('aria-label','本次运行，点一拍回看');
  let current;

  function row(entry, dialog) {
    const btn = element('button','beat-entry');
    btn.type = 'button';
    btn.dataset.beat = entry.beat;
    btn.dataset.kind = entry.state;
    const tag = element('span','beat-tag');
    tag.append(element('b','',entry.state === 'extra' ? '积木' : '第' + entry.beat + '拍'), element('small','',labels[entry.state]));
    const text = element('span','beat-detail',entry.text);
    if (entry.camera) text.append(element('strong','photo-note',entry.camera));
    btn.append(tag,text);
    btn.disabled = !entry.frame && !entry.ids;
    btn.onclick = () => {
      dialog?.close();
      inspect(entry,current.segment);
      select(entry.beat);
    };
    return btn;
  }
  function select(beat, top = false) {
    for (const el of list.children) {
      const selected = Number(el.dataset.beat) === beat;
      el.setAttribute('aria-current', String(selected));
      if (!selected) continue;
      const start = el.offsetTop, end = start + el.offsetHeight;
      if (top || start < list.scrollTop || el.offsetHeight >= list.clientHeight) list.scrollTop = start;
      else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
    }
  }
  function update(scene, execution = null, segment = null) {
    current = report(scene,execution,segment);
    const {entries,ended} = current;
    expand.hidden = false;
    if (list.parentElement !== host) host.replaceChildren(summary,list);
    summary.classList.toggle('missed-photo', !!current.missed);
    summary.textContent = current.summary;
    if (!ended && !segment) summary.textContent = '已跳 ' + entries.length + ' / ' + scene.level.beats + ' 拍';
    list.replaceChildren(...entries.map(e=>row(e)));
    if (ended) list.scrollTop = 0;
    const problem = ended && entries.find(e => e.state === 'error' || e.state === 'blocked' || e.state === 'extra');
    const missed = ended && entries.find(e=>e.state === 'missed');
    const focus = problem || missed || entries.at(-1);
    if (focus) select(focus.beat, !!(problem || missed));
    return focus;
  }
  expand.onclick = () => {
    pause();
    if (!current) return;
    const d = modal({
      name: 'mission-help',
      title: '本次运行记录',
      body: '<div class="full-record"></div>',
      actions: '<button class="button primary" autofocus>回到编程</button>',
    });
    const body = d.querySelector('.full-record');
    body.append(element('div',summary.className,current.summary), ...current.entries.map(e => row(e,d)));
  };
  function clear() {
    expand.hidden = true;
    current = null;
    list.replaceChildren();
    list.scrollTop = 0;
  }
  return {update, select, clear};
}
