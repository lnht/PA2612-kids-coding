import * as Blockly from 'blockly/core';

const BLOCK_FONT_SIZE = 16;
const BLOCK_ICON_SIZE = 30;
const MIN_LABEL_WIDTH = 5 * BLOCK_FONT_SIZE;

class WideLabel extends Blockly.FieldLabel {
  updateSize_(margin) {
    super.updateSize_(margin);
    this.size_.width = Math.max(this.size_.width, MIN_LABEL_WIDTH);
  }
}

export const THEME = Blockly.Theme.defineTheme('scratch', {
  base: Blockly.Themes.Classic,
  /* 色值取自 Scratch 3.0 官方定义，三级色阶按官方 brightness 逻辑计算：
     主色 = 官方原色；二级 = 去饱和 30% 后提亮 42%；三级 = 去饱和 30% 后压暗 30%。 */
  blockStyles: {
    start: { colourPrimary: '#FFBF00', colourSecondary: '#ECD385', colourTertiary: '#9C7D1F' },
    act: { colourPrimary: '#206fd0', colourSecondary: '#5aa0ee', colourTertiary: '#174f95' },
    ctrl: { colourPrimary: '#ce7013', colourSecondary: '#f4b156', colourTertiary: '#9e5007' },
    cond: { colourPrimary: '#8152c4', colourSecondary: '#b092e2', colourTertiary: '#61399e' },
  },
  componentStyles: {
    workspaceBackgroundColour: '#F8FAFC',
    toolboxBackgroundColour: '#FFFCF7',
    toolboxForegroundColour: '#6B5B45',
    flyoutBackgroundColour: '#F0F4F7',
    flyoutForegroundColour: '#575E75',
    flyoutOpacity: 1,
    scrollbarColour: '#E2D6C4',
    scrollbarOpacity: 1,
    insertionMarkerColour: '#000000',
    insertionMarkerOpacity: 0.25,
    cursorColour: '#000000',
  },
  fontStyle: { family: '"Helvetica Neue", Helvetica, Arial, "PingFang SC", sans-serif', size: BLOCK_FONT_SIZE, weight: '700' },
  startHats: false,
});

const label = (text) => ({ type: 'wide_block_label', name: 'TXT', text });
const picture = (src) => ({ type: 'field_image', name: 'IC', src, width: BLOCK_ICON_SIZE, height: BLOCK_ICON_SIZE, alt: '' });
const slot = (name) => ({ type: 'input_statement', name });
const condition = { type: 'input_value', name: 'COND', check: 'Boolean' };

export function registerBlocks(definitions) {
  Blockly.fieldRegistry.register('wide_block_label', WideLabel);
  const shapes = definitions.map(({ type, text, icon, kind, cat, messages, amount }) => {
    const textField = messages || amount ? { type: 'field_label', text } : label(text);
    const shape = { type, message0: '%1 %2', args0: [picture(icon), textField], style: cat };
    if (messages) {
      shape.message0 += ' %3';
      shape.args0.push({ type: 'field_dropdown', name: 'MESSAGE', options: messages });
    }
    if (amount) {
      const { unit, ...bounds } = amount;
      shape.message0 += ' %3 ' + unit;
      shape.args0.push({ type: 'field_number', name: 'AMOUNT', ...bounds, precision: 1 });
    }
    if (kind === 'start' || kind === 'receive') return { ...shape, nextStatement: null, hat: 'cap' };
    if (kind === 'condition') return { ...shape, output: 'Boolean' };
    Object.assign(shape, { previousStatement: null, nextStatement: null });
    if (kind === 'action' || kind === 'broadcast') return shape;
    if (kind === 'repeat') {
      shape.message0 += ' %3 次';
      shape.args0.push({ type: 'field_number', name: 'N', value: 3, min: 1, max: 20, precision: 1 });
    } else {
      shape.message0 += ' %3';
      shape.args0.push(condition);
    }
    Object.assign(shape, { message1: '%1', args1: [slot('DO')] });
    if (kind === 'if') Object.assign(shape, { message2: '否则', message3: '%1', args3: [slot('ELSE')] });
    return shape;
  });
  Blockly.common.defineBlocksWithJsonArray(shapes);
  const byType = new Map(definitions.map((item) => [item.type, item]));
  return (type) => byType.get(type);
}

export function buildToolbox(allowedTypes, describe) {
  const blocks = allowedTypes.map(describe).filter((block) => block.kind !== 'start');
  const items = (list) => list.map(({ type }) => ({ kind: 'block', type, gap: 8 }));
  const cats = [{ kind: 'category', name: '全部', colour: '#148447', contents: items(blocks) }];
  const groups = [
    ['start', '事件', (block) => block.kind === 'broadcast'],
    ['act', '动作', (block) => block.kind === 'action'],
    ['ctrl', '循环', (block) => block.kind === 'repeat' || block.kind === 'until'],
    ['ctrl', '分支', (block) => block.kind === 'if'],
    ['cond', '条件', (block) => block.kind === 'condition'],
  ];
  for (const [style, name, accepts] of groups) {
    const group = blocks.filter(accepts);
    if (group.length) cats.push({ kind: 'category', name, colour: THEME.blockStyles[style].colourPrimary, contents: items(group) });
  }
  cats[0].contents = cats.slice(1).flatMap(({ contents }) => contents);
  return { kind: 'categoryToolbox', contents: cats };
}
