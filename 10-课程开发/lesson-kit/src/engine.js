/* The editor supplies block definitions. The engine only knows control flow and callbacks. */
export function topBlockOf(workspace, describe) {
  return workspace.getTopBlocks(false).find((block) =>
    block.isEnabled() && describe(block.type)?.kind === 'start') ?? null;
}

export function blockKey(block, definition) {
  if (definition?.kind === 'receiveAll') return [block.getFieldValue('MESSAGE'), block.getFieldValue('MESSAGE2')];
  return definition?.messages ? block.getFieldValue('MESSAGE') : definition?.key;
}

function targetOf(block, { targets }) {
  return targets.length === 1 ? targets[0][1] : block.getFieldValue('TARGET');
}

function readChain(root, describe) {
  const chain = [];
  for (let block = root; block; block = block.getNextBlock()) {
    if (!block.isEnabled()) continue;
    const definition = describe(block.type);
    const kind = definition?.kind;
    const item = { id: block.id, type: block.type, kind, key: blockKey(block, definition) };
    if (definition?.coordinates) item.target = block.getFieldValue('COORD_ROW') + block.getFieldValue('COORD_COLUMN');
    else if (definition?.targets) item.target = targetOf(block, definition);
    if (definition?.amount) item.amount = block.getFieldValue('AMOUNT');
    if (kind === 'repeat') item.count = block.getFieldValue('N');
    if (kind === 'until' || kind === 'if') {
      const condition = block.getInputTargetBlock('COND');
      const conditionDefinition = condition && describe(condition.type);
      if (conditionDefinition?.kind === 'condition') {
        item.condition = { type: condition.type, key: conditionDefinition.key };
        if (conditionDefinition.targets) item.condition.target = targetOf(condition, conditionDefinition);
        if (conditionDefinition.values) item.condition.value = condition.getFieldValue('VALUE');
      }
    }
    if (kind === 'repeat' || kind === 'until' || kind === 'if') {
      item.body = readChain(block.getInputTargetBlock('DO'), describe);
    }
    if (kind === 'if') {
      item.singleBranch = Boolean(definition.singleBranch);
      item.otherwise = item.singleBranch ? [] : readChain(block.getInputTargetBlock('ELSE'), describe);
    }
    chain.push(item);
  }
  return chain;
}

function readProgram(workspace, describe, root = topBlockOf(workspace, describe)) {
  return readChain(root?.getNextBlock(), describe);
}

export function fingerprintOf(workspace, describe, root) {
  return JSON.stringify(readProgram(workspace, describe, root));
}

export function compile(workspace, describe, root) {
  const code = [];
  function emit(chain, parents) {
    for (const item of chain) {
      const { kind, body, otherwise, ...fields } = item;
      const instruction = { ...fields, op: kind, parents };
      const index = code.push(instruction) - 1;
      if (kind === 'repeat' || kind === 'until') {
        instruction.hasBody = body.length > 0;
        emit(body, [...parents, { id: item.id }]);
        code.push({ op: 'jump', target: index });
        instruction.end = code.length;
      } else if (kind === 'if') {
        instruction.hasBody = body.length > 0 && (item.singleBranch || otherwise.length > 0);
        emit(body, [...parents, { id: item.id, branch: true }]);
        const jump = { op: 'jump' };
        code.push(jump);
        instruction.otherwise = code.length;
        emit(otherwise, [...parents, { id: item.id, branch: false }]);
        jump.target = code.length;
      }
    }
  }
  emit(readProgram(workspace, describe, root), []);
  return code;
}

export function createRunner({ describe, onExec, onBroadcast, onCond, onInput, onDecision, stateKey, onHighlight, onEnd }) {
  const state = { code: [], ptr: 0, steps: 0, trace: [], done: false, waiting: null };
  const visits = new Map();
  const counts = new Map();

  function load(workspace, root) {
    Object.assign(state, { code: compile(workspace, describe, root), ptr: 0, steps: 0, trace: [], done: false, waiting: null });
    visits.clear();
    counts.clear();
    onHighlight?.(null);
  }

  function stop(result) {
    state.done = true;
    state.waiting = null;
    onHighlight?.(null);
    onEnd?.(result, state.trace);
    return 'end';
  }

  function seek() {
    for (;;) {
      const instruction = state.code[state.ptr];
      if (instruction?.op === 'jump') {
        state.ptr = instruction.target;
      } else if (instruction?.op === 'repeat' && counts.has(instruction.id) && counts.get(instruction.id) === instruction.count) {
        state.trace.push({ kind: 'repeatEnd', id: instruction.id, count: instruction.count });
        counts.delete(instruction.id);
        state.ptr = instruction.end;
      } else {
        return instruction;
      }
    }
  }

  function fail(instruction, message, guide) {
    return stop({ ok: false, blockId: instruction.id, message, guide });
  }

  function step() {
    if (state.done) return 'end';
    if (state.waiting) return 'input';
    const instruction = seek();
    if (!instruction) return stop({ ok: true });
    const { id, key, op, condition, parents } = instruction;
    if (state.steps >= 400) {
      return fail(instruction, '已经跑了很多步，机器人还停不下来。', '看看循环里的动作，能让停止条件成立吗？');
    }
    onHighlight?.(id);
    if (op === 'action') {
      const result = onExec(key, id, instruction.amount, instruction.target);
      state.steps++;
      const target = result.target ?? instruction.target;
      state.trace.push({ kind: 'action', id, key, parents, ok: result.ok, ...(target === undefined ? {} : { target }) });
      if (!result.ok) return stop({ ...result, blockId: id });
      state.ptr++;
    } else if (op === 'broadcast' && onBroadcast) {
      onBroadcast(key, id);
      state.steps++;
      state.trace.push({ kind: op, id, key, parents });
      state.ptr++;
    } else if (op === 'repeat') {
      if (!Number.isInteger(instruction.count) || instruction.count < 1 || instruction.count > 20) {
        return fail(instruction, '重复次数要填 1 到 20 之间的整数。');
      }
      if (!instruction.hasBody) return fail(instruction, '循环里面还没有可以执行的动作。');
      state.steps++;
      const count = (counts.get(id) ?? 0) + 1;
      counts.set(id, count);
      state.trace.push({ kind: 'repeatIteration', id, count, parents });
      onDecision?.({ op, count, target: instruction.count });
      state.ptr++;
    } else if ((op === 'until' || op === 'if') && onCond) {
      if (!condition) {
        return fail(instruction, op === 'until' ? '「重复到」还没有说什么时候停。' : '「如果」还没有填判断条件。',
          '看看右边空着的六边形，把条件放进去。');
      }
      if (!instruction.hasBody) {
        const message = op === 'until' ? '循环里面还没有可以执行的动作。'
          : instruction.singleBranch ? '「如果」里面还没有可以执行的动作。'
            : '「如果」和「否则」里都要放上要做的动作。';
        return fail(instruction, message);
      }
      const pass = onCond(condition.key, condition.target, id, condition.value);
      if (pass?.ok === false) return fail(instruction, pass.message, pass.guide);
      if (typeof pass !== 'boolean') {
        if (!pass?.input) return fail(instruction, '这一格的条件还无法判断。');
        state.waiting = pass.input;
        return 'input';
      }
      state.steps++;
      if (op === 'until') {
        if (pass) {
          visits.delete(id);
        } else if (stateKey) {
          const signature = stateKey();
          const seen = visits.get(id) ?? new Set();
          if (seen.has(signature)) {
            return fail(instruction, '这个循环重复做，锅里的状态还是一样。', '看看循环里的动作，能让右边的条件成立吗？');
          }
          seen.add(signature);
          visits.set(id, seen);
        }
        state.ptr = pass ? instruction.end : state.ptr + 1;
      } else {
        state.ptr = pass ? state.ptr + 1 : instruction.otherwise;
      }
      state.trace.push({ kind: op, id, key: condition.key, pass, parents,
        ...(condition.target === undefined ? {} : { target: condition.target }) });
      onDecision?.({ op, key: condition.key, pass });
    } else {
      return fail(instruction, '这个模块在这一关不能用。');
    }
    return seek() ? 'continue' : stop({ ok: true });
  }

  function answer(value) {
    const prompt = state.waiting;
    if (!prompt?.options.some((option) => option.value === value)) return 'input';
    onInput(prompt.id, value);
    state.waiting = null;
    return step();
  }

  return { state, load, step, answer };
}
