import { blockKey, createRunner } from './engine.js';

/** Route messages to script roots by event key. Canvas coordinates belong to the editor. */
export function createEventRunner({ describe, onExec, onCond, onMessage, onReceiveAll, onDecision, onHighlight, onError, onScriptEnd }) {
  let queue = [];
  let receivers = new Map();
  let workspace;

  function activate(script, event) {
    const { actor, root } = script;
    const runner = createRunner({
      describe,
      onExec: (key, id, amount, target) => onExec(actor, key, amount, id, target, event),
      onCond: onCond && ((key, target, id, value) => onCond(actor, key, target, id, value, event)),
      onDecision: onDecision && ((decision) => onDecision(actor, decision)),
      onHighlight: (id) => { if (id) onHighlight?.(id); },
      onBroadcast: (message, id) => {
        const targets = (receivers.get(message) ?? []).filter((entry) => !entry.active);
        const dispatch = onMessage?.(actor, message, targets.filter((entry) => !entry.pending).map((entry) => entry.actor), id);
        if (dispatch === false) return;
        for (const target of targets) {
          if (!target.pending) {
            activate(target, dispatch);
          } else if (dispatch?.ok !== false && target.pending.delete(message)) {
            onReceiveAll?.(target.actor, message, [...target.pending]);
            if (!target.pending.size) activate(target, dispatch);
          }
        }
      },
      onEnd(result, trace) {
        if (result.ok) onScriptEnd?.(actor, trace, root);
        else onError?.(actor, result.message, result.blockId);
      },
    });
    runner.load(workspace, root);
    script.active = true;
    queue.push({ script, runner });
  }

  function load(editorWorkspace, scripts) {
    workspace = editorWorkspace;
    queue = [];
    receivers = new Map();
    for (const entry of scripts) {
      if (!entry.root.isEnabled()) continue;
      const definition = describe(entry.root.type);
      const kind = definition?.kind;
      const script = { ...entry, active: false };
      if (kind === 'start') activate(script);
      if (kind !== 'receive' && kind !== 'receiveAll') continue;
      const keys = kind === 'receiveAll' ? blockKey(entry.root, definition) : [blockKey(entry.root, definition)];
      if (kind === 'receiveAll') {
        if (!keys[0] || !keys[1] || keys[0] === keys[1] || !entry.root.getNextBlock()) continue;
        script.pending = new Set(keys);
      }
      for (const key of keys) {
        if (!receivers.has(key)) receivers.set(key, []);
        receivers.get(key).push(script);
      }
    }
  }

  function step() {
    const job = queue.shift();
    if (!job) return 'end';
    const status = job.runner.step();
    if (status === 'continue') queue.push(job);
    else job.script.active = false;
    return queue.length ? 'continue' : 'end';
  }

  return { load, step };
}
