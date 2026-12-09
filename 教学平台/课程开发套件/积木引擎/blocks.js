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

const targetField = (options, alwaysChoose) => options.length === 1 && !alwaysChoose
  ? { type: 'field_label', name: 'TARGET', text: options[0][0] }
  : { type: 'field_dropdown', name: 'TARGET', options };

export function registerBlocks(definitions) {
  Blockly.fieldRegistry.register('wide_block_label', WideLabel);
  const shapes = definitions.map(({ type, text, icon, kind, cat, messages, amount, targets, coordinates, values, alwaysChooseTarget, singleBranch, compact, conditionOnNextLine }) => {
    if (!icon) throw new Error('Missing program module icon: ' + type);
    const textField = messages || amount || targets || coordinates || compact ? { type: 'field_label', text } : label(text);
    const args0 = [];
    const fields = [];
    const addField = (field) => {
      args0.push(field);
      return '%' + args0.length;
    };
    fields.push(addField(picture(icon)));
    if (kind === 'condition' && targets && !values) fields.push(addField(targetField(targets, alwaysChooseTarget)));
    fields.push(addField(textField));
    if (messages) fields.push(addField({ type: 'field_dropdown', name: 'MESSAGE', options: messages }));
    if (kind === 'receiveAll') return {
      type, style: cat, nextStatement: null, hat: 'cap', inputsInline: false,
      message0: fields.join(' '), args0,
      message1: '和 %1', args1: [{
        type: 'field_dropdown', name: 'MESSAGE2', options: [...messages.slice(1), messages[0]],
      }],
    };
    if (amount) {
      const { unit, ...bounds } = amount;
      fields.push(addField({ type: 'field_number', name: 'AMOUNT', ...bounds, precision: 1 }), unit);
    }
    if (kind !== 'condition' && targets) fields.push(addField(targetField(targets, alwaysChooseTarget)));
    if (coordinates) {
      fields.push(addField({ type: 'field_dropdown', name: 'COORD_ROW', options: coordinates.rows }));
      fields.push(addField({ type: 'field_dropdown', name: 'COORD_COLUMN', options: coordinates.columns }));
    }
    const shape = { type, message0: fields.join(' '), args0, style: cat };
    if (kind === 'start' || kind === 'receive') return { ...shape, nextStatement: null, hat: 'cap' };
    if (kind === 'condition') return values ? {
      ...shape, output: 'Boolean', inputsInline: false,
      message1: '%1 是 %2',
      args1: [targetField(targets, alwaysChooseTarget), { type: 'field_dropdown', name: 'VALUE', options: values }],
    } : { ...shape, output: 'Boolean' };
    Object.assign(shape, { previousStatement: null, nextStatement: null });
    if (kind === 'action' || kind === 'broadcast') return shape;
    if (kind === 'if' && conditionOnNextLine) {
      Object.assign(shape, {
        inputsInline: false, message1: '%1', args1: [condition], message2: '%1', args2: [slot('DO')],
      });
      if (!singleBranch) Object.assign(shape, { message3: '否则', message4: '%1', args4: [slot('ELSE')] });
      return shape;
    }
    if (kind === 'repeat') {
      shape.message0 += ' ' + addField({ type: 'field_number', name: 'N', value: 3, min: 1, max: 20, precision: 1 }) + ' 次';
    } else {
      shape.message0 += ' ' + addField(condition);
    }
    Object.assign(shape, { message1: '%1', args1: [slot('DO')] });
    if (kind === 'if' && !singleBranch) Object.assign(shape, { message2: '否则', message3: '%1', args3: [slot('ELSE')] });
    return shape;
  });
  Blockly.common.defineBlocksWithJsonArray(shapes);
  const byType = new Map(definitions.map((item) => [item.type, item]));
  return (type) => byType.get(type);
}

export function buildToolbox(allowedTypes, describe, { eventRoots = false } = {}) {
  const blocks = allowedTypes.map(describe);
  const items = (list) => list.map(({ type }) => ({ kind: 'block', type, gap: 8 }));
  const cats = [{ kind: 'category', name: '全部', colour: '#4c8331', contents: items(blocks) }];
  const groups = [
    ['start', '事件', (block) => block.kind === 'broadcast' || (eventRoots && block.cat === 'start')],
    ['act', '动作', (block) => block.kind === 'action' && block.cat !== 'start'],
    ['ctrl', '循环', (block) => block.kind === 'repeat' || block.kind === 'until'],
    ['ctrl', '分支', (block) => block.kind === 'if'],
    ['cond', '条件', (block) => block.kind === 'condition'],
  ];
  for (const [style, name, accepts] of groups) {
    const group = blocks.filter(accepts);
    if (group.length) cats.push({
      kind: 'category', name, colour: THEME.blockStyles[style].colourPrimary,
      selectedInk: ['start', 'ctrl'].includes(style) ? '#26190f' : '#fff',
      contents: items(group),
    });
  }
  cats[0].contents = cats.slice(1).flatMap(({ contents }) => contents);
  return { kind: 'categoryToolbox', contents: cats };
}
