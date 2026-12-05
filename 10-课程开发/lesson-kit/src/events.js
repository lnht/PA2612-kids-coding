import { blockKey, createRunner } from './engine.js';

/** Route messages to script roots by event key. Canvas coordinates belong to the editor. */
export function createEventRunner({ describe, onExec, onCond, onMessage, onDecision, onHighlight, onError, onScriptEnd }) {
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
        const dispatch = onMessage?.(actor, message, targets.map((entry) => entry.actor), id);
        if (dispatch !== false) targets.forEach((target) => activate(target, dispatch));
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
      if (kind === 'receive') {
        const key = blockKey(entry.root, definition);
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
