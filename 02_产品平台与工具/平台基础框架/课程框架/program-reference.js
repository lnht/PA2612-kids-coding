import { flowchart } from './task-page.js';

// A program is an ordered list of action, event, branch and loop nodes.
// Courses translate their own block IDs and fields before handing them to the renderer.
function textLines(label, length = 16) {
  return Array.from(label).reduce((lines, char) => {
    if (!lines.length || lines.at(-1).length >= length) lines.push('');
    lines[lines.length - 1] += char;
    return lines;
  }, []);
}

const quote = (label) => '「' + label + '」';
const blockList = (steps) => '<ol>' + steps.map((step, index) => {
  const { label, kind, yes, no, body } = step;
  if (kind === 'branch') {
    return '<li>接' + quote(no ? '如果／否则' : '如果') + '，条件选' + quote(label) +
      '。<div><strong>是</strong>' + blockList(yes) + '</div>' +
      (no?.length ? '<div><strong>否</strong>' + blockList(no) + '</div>' :
        '<p>否：跳过。' + (index + 1 < steps.length ? '继续执行这个判断下面的积木。' : '这段程序结束。') + '</p>') + '</li>';
  }
  if (body?.length) return '<li>接' + quote(step.instruction) + '，把以下积木放在循环里面。' + blockList(body) + '</li>';
  return '<li>' + quote(label) + '</li>';
}).join('') + '</ol>';

const gap = 22;
const minWidth = 260;
const depth = (items) => items.reduce((sum, item) => sum + item.height, 0) + Math.max(0, items.length - 1) * gap;
const breadth = (items) => Math.max(minWidth, ...items.map((item) => item.width));

function measure(step) {
  const label = step.kind === 'repeat' ? step.instruction + '做满了吗？' : step.label + (step.body || step.kind === 'branch' ? '？' : '');
  const lines = textLines(label, step.body || step.kind === 'branch' ? 11 : 14);
  if (step.kind === 'branch') {
    const yes = step.yes.map(measure);
    const no = (step.no ?? []).map(measure);
    const split = no.length > 0;
    return { ...step, lines, yes, no, split,
      width: split ? 2 * Math.max(breadth(yes), breadth(no)) + 28 : breadth(yes) + 72,
      height: 124 + Math.max(depth(yes), depth(no)) };
  }
  if (step.body) {
    const body = step.body.map(measure);
    return { ...step, lines, body, width: breadth(body) + 90, height: 122 + depth(body) };
  }
  return { ...step, lines, width: minWidth, height: 35 + (lines.length - 1) * 18 };
}

function drawProgram(title, steps, instance, endLabel) {
  const program = [...steps, { kind: 'terminal', label: endLabel }].map(measure);
  const nodes = [], edges = [];
  function edge(path, label, x, y) { edges.push([path, label, x, y]); }
  function drawSequence(items, x, top) {
    let cursor = top;
    items.forEach((item, index) => {
      if (index) edge(`M${x} ${cursor - gap}V${cursor}`);
      draw(item, x, cursor);
      cursor += item.height + gap;
    });
  }
  function draw(item, x, y) {
    const { kind, lines, height } = item;
    if (kind !== 'branch' && !item.body) {
      nodes.push([lines, x, y + height / 2, 221, kind === 'terminal' ? 'terminal' : 'action', height]);
      return;
    }
    const mid = y + 42;
    const out = y + height;
    const bottom = y + 84;
    const arm = 123;
    nodes.push([lines, x, mid, arm * 2, 'decision', 84]);
    if (kind === 'branch' && !item.split) {
      const top = y + 98;
      const side = x - item.width / 2 + 13;
      edge(`M${x} ${bottom}V${top}`, '是', x + 15, bottom + 11);
      drawSequence(item.yes, x, top);
      const merge = out - 10;
      edge(`M${x - arm} ${mid}H${side}V${merge}H${x}`, '否', side + 12, mid - 8);
      edge(`M${x} ${top + depth(item.yes)}V${out}`);
      return;
    }
    if (kind === 'branch') {
      const left = x - breadth(item.yes) / 2 - 14;
      const right = x + breadth(item.no) / 2 + 14;
      const top = y + 98;
      for (const [steps, col, side, name] of [[item.yes, left, -1, '是'], [item.no, right, 1, '否']]) {
        const merge = out - 10;
        const path = `M${x + side * arm} ${mid}H${col}V`;
        if (steps.length) {
          edge(path + top, name, col + side * 16, mid - 7);
          drawSequence(steps, col, top);
          edge(`M${col} ${top + depth(steps)}V${merge}H${x}V${out}`);
        } else {
          edge(path + `${merge}H${x}V${out}`, name, col + side * 16, mid - 7);
        }
      }
      return;
    }
    const top = y + 96;
    const side = item.width / 2 - 18;
    const again = '否';
    const finish = '是';
    edge(`M${x} ${bottom}V${top}`, again, x - 15, bottom + 10);
    drawSequence(item.body, x, top);
    edge(`M${x} ${top + depth(item.body)}v12H${x + side}V${mid}H${x + arm}`);
    edge(`M${x - arm} ${mid}H${x - side}V${out - 9}H${x}V${out}`, finish, x - side - 1, mid - 8);
  }
  const width = breadth(program) + 24;
  drawSequence(program, width / 2, 10);
  return flowchart({ title, width, height: depth(program) + 20, nodes, edges,
    wide: width > 360 }, instance);
}

function messageReference(connections, instance) {
  const nodes = [], edges = [];
  let height = 16;
  for (const { role, channels } of connections) {
    const targetY = height + (channels.length - 1) * 29 + 26;
    nodes.push([channels.length > 1 ? [role, '两条都到才开始'] : role, 423, targetY, 172, 'terminal', 42]);
    channels.forEach(({ name, senders }, index) => {
      const sourceY = height + index * 58 + 26;
      nodes.push([textLines(senders, 11), 101, sourceY, 178, 'action', 42]);
      edges.push([`M190 ${sourceY}H308V${targetY}H337`, name, 250, sourceY - 7, true]);
    });
    height += channels.length * 58 + 10;
  }
  const diagram = flowchart({ title: '广播怎样交接', width: 529, height, nodes, edges, wide: true }, instance + '-messages');
  return '<section class="reference-messages"><h4>消息怎样交接</h4><ul>' +
    connections.map(({ title, channels }) => '<li>' +
      channels.map(({ name, senders }) => quote(name) + '（' + senders + '发出）').join('、') + ' → ' + title +
      (channels.length > 1 ? '，两条都到才开始。' : '。') + '</li>').join('') +
    '</ul>' + diagram + '</section>';
}

export function programReference(scripts) {
  const senders = new Map();
  function collect(steps, name) {
    for (const step of steps) {
      if (step.send) {
        const names = senders.get(step.send) ?? new Set();
        names.add(name);
        senders.set(step.send, names);
      }
      for (const branch of [step.yes, step.no, step.body]) if (branch) collect(branch, name);
    }
  }
  scripts.forEach(({ title, role, steps }) => collect(steps, role ?? title));
  const connections = scripts.flatMap(({ title, role, steps }) => {
    const channels = steps[0]?.listen;
    if (!channels?.length) return [];
    return [{ title, role: role ?? title, channels: channels.map((name) => ({
      name, senders: [...(senders.get(name) ?? [])].join('／'),
    })) }];
  });
  return (instance) => (connections.length ? messageReference(connections, instance) : '') +
    scripts.map(({ title, steps }, index) => '<section class="reference-script"><h4>' + title + '</h4>' +
      blockList(steps) + drawProgram(title + '流程图', steps, instance + '-' + index, scripts.length > 1 ? '本段结束' : '结束') + '</section>').join('');
}
