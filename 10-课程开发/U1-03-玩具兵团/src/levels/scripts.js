export const step = (name, fields) => ({ type: 'toy_' + name, fields });
export const go = (direction, count) => step('go_' + direction, { AMOUNT: count });
export const start = () => step('start');
export const receive = (message) => step('receive', { MESSAGE: message });
export const broadcast = (message) => step('broadcast', { MESSAGE: message });
export const coordinateFields = (cell) => ({ COORD_ROW: cell[0], COORD_COLUMN: cell.slice(1) });
export const target = (name, cell) => step(name, name === 'missile' ? coordinateFields(cell) : { TARGET: cell });

export function upgradeCoordinates(block) {
  if (!block) return;
  if (/^toy_missile(?:_|$)/.test(block.type) && /^[A-Z][1-9]\d*$/.test(block.fields?.TARGET ?? '')) {
    const { TARGET, ...fields } = block.fields;
    block.fields = { ...fields, ...coordinateFields(TARGET) };
  }
  upgradeCoordinates(block.next?.block);
  for (const input of Object.values(block.inputs ?? {})) {
    upgradeCoordinates(input.block);
    upgradeCoordinates(input.shadow);
  }
}
export const result = (cell, value) => step('radar_result', { TARGET: cell, VALUE: value });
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

const scoped = new Set(['toy_broadcast', 'toy_receive', 'toy_radar', 'toy_radar_result']);
export const typeFor = (level, type) => {
  const largerMapMissile = type === 'toy_missile' && (level.board?.rows > 4 || level.board?.columns > 8);
  return scoped.has(type) || largerMapMissile ? type + '_' + level.id : type;
};

export function scopedBlock(level, block) {
  const copy = { ...block, type: typeFor(level, block.type) };
  if (block.next) copy.next = { block: scopedBlock(level, block.next.block) };
  if (block.inputs) copy.inputs = Object.fromEntries(Object.entries(block.inputs).map(([key, input]) =>
    [key, { block: scopedBlock(level, input.block) }]));
  return copy;
}
