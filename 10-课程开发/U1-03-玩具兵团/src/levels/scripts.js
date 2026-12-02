export const step = (name, fields) => ({ type: 'toy_' + name, fields });
export const go = (direction, count) => step('go_' + direction, { AMOUNT: count });
export const start = () => step('start');
export const receive = (message) => step('receive', { MESSAGE: message });
export const broadcast = (message) => step('broadcast', { MESSAGE: message });
export const target = (name, cell) => step(name, { TARGET: cell });
export const chain = (...blocks) => blocks.filter(Boolean).reduceRight(
  (next, block) => next ? { ...block, next: { block: next } } : block, null,
);

export function branch(withElse, condition, yes, no) {
  const inputs = { COND: { block: condition } };
  if (yes) inputs.DO = { block: yes };
  if (no) inputs.ELSE = { block: no };
  return { ...step(withElse ? 'if_else' : 'if'), inputs };
}

export const repeat = (count, body) => ({ ...step('repeat', { N: count }), inputs: { DO: { block: body } } });
