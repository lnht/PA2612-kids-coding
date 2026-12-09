import { programInteraction } from './program-interaction.js';
import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as ZhHans from 'blockly/msg/zh-hans';
import { THEME } from '../../program-modules/blocks.js';
import { modal } from './lesson-shell.js';

export const START_INSET = 24;

Blockly.setLocale(ZhHans);
Object.assign(Blockly.Msg, {
  DELETE_BLOCK: '删除这个积木', DUPLICATE_BLOCK: '复制这个积木', DELETE_X_BLOCKS: '删除 %1 个积木',
  DELETE_ALL_BLOCKS: '删除所有 %1 个积木吗？', CLEAN_UP: '整理程序', WORKSPACE_LABEL_FLYOUT_WORKSPACE: '%1 积木',
  WORKSPACE_LABEL_1_STACK: '一组程序', WORKSPACE_LABEL_MANY_STACKS: '%1 组程序', WORKSPACE_LABEL_PLAIN: '程序编辑区',
});

const dialogOkay = '<button class="button primary" value="ok">确定</button>';
const dialogCancel = '<button class="button" value="cancel" autofocus>取消</button>';

function openEditorDialog(title, actions, onClose, defaultValue) {
  let restoreFocus;
  const card = modal({
    title, actions, name: 'small editor-dialog',
    beforeOpen(dialog) {
      const focus = Blockly.getFocusManager();
      if (!focus.ephemeralFocusTaken()) restoreFocus = focus.takeEphemeralFocus(dialog);
      const input = dialog.querySelector('input');
      if (input) {
        input.value = defaultValue ?? '';
        dialog.querySelector('[value="cancel"]').onclick = () => dialog.close('cancel');
      }
    },
  });
  card.addEventListener('close', () => {
    restoreFocus?.();
    onClose(card);
  }, { once: true });
}

Blockly.dialog.setAlert((message, callback) => openEditorDialog(message, dialogOkay, () => callback?.()));
Blockly.dialog.setConfirm((message, callback) => openEditorDialog(message,
  dialogCancel + '<button class="button danger" value="ok">确定</button>',
  (dialog) => callback(dialog.returnValue === 'ok')));
Blockly.dialog.setPrompt((message, defaultValue, callback) => openEditorDialog(message,
  '<input class="dlg-input" type="text" aria-label="输入内容" autofocus>' +
    '<button class="button" value="cancel" type="button">取消</button>' + dialogOkay,
  (dialog) => callback(dialog.returnValue === 'ok' ? dialog.querySelector('input').value : null), defaultValue));

class FixedPalette extends Blockly.VerticalFlyout {
  constructor(options) {
    super(options);
    this.autoClose = false;
    this.MARGIN = 11;
  }

  getWidth() {
    return this.isVisible() ? super.getWidth() : 0;
  }

  position() {
    this.targetWorkspace?.getMetricsManager().withPaletteHeight(() => super.position());
  }

  reflowInternal_() {
    const host = this.targetWorkspace.getInjectionDiv();
    const header = host.closest('.code-main')?.querySelector('.editor-head');
    const palette = header?.querySelector('.palette-head');
    const declared = Number.parseFloat(getComputedStyle(host).getPropertyValue('--palette'));
    // A CSS clamp remains an expression when read as a custom property.
    if (Number.isFinite(declared)) this.width_ = declared;
    else if (palette) this.width_ = Math.round(
      palette.getBoundingClientRect().width + (parseFloat(getComputedStyle(header).columnGap) || 0),
    );
    this.position();
    this.targetWorkspace.resizeContents();
    this.targetWorkspace.recordDragTargets();
  }
}

const interaction = programInteraction(Blockly, START_INSET);

export function createProgramWorkspace(host, toolbox, scale, { minScale = 0.5, withGrid = true, theme = THEME } = {}) {
  return Blockly.inject(host, {
    toolbox,
    theme,
    renderer: __RENDERER__,
    media: __MEDIA_BASE__,
    sounds: false,
    trashcan: false,
    plugins: { flyoutsVerticalToolbox: FixedPalette, ...interaction.plugins },
    zoom: { controls: false, wheel: false, startScale: scale, maxScale: 1.4, minScale },
    move: { scrollbars: { horizontal: false, vertical: true }, drag: true, wheel: true },
    grid: withGrid ? { spacing: 19, length: 2, colour: '#cbd9e4', snap: false } : undefined,
  });
}

export function selectProgramCategory(workspace, filters, index) {
  const toolbox = workspace.getToolbox();
  if (toolbox.getSelectedItem() !== toolbox.getToolboxItems()[index]) toolbox.selectItemByPosition(index);
  toolbox.getFlyout().scrollToStart();
  filters.querySelectorAll('.filter').forEach((button, i) => {
    button.setAttribute('aria-pressed', i === index);
  });
  workspace.scroll(0, workspace.scrollY, false);
}

export function bindProgramFilters(filters, toolboxConfig, onSelect) {
  filters.innerHTML = toolboxConfig.contents.map(({ name, colour, selectedInk = '#fff' }, index) => `
    <button class="filter" type="button" data-category="${index}" aria-pressed="false" style="--category: ${colour}; --category-selected-ink: ${selectedInk}">${name}</button>`
  ).join('');
  filters.onclick = (event) => {
    const button = event.target.closest('[data-category]');
    if (button) onSelect(Number(button.dataset.category));
  };
}

export function bindProgramDelete(workspace, toast) {
  interaction.bind(workspace, toast);
  let toastTimer;
  workspace.getParentSvg().addEventListener('dblclick', (event) => {
    const node = event.target.closest('g.blocklyDraggable');
    const block = workspace.getBlockById(node?.getAttribute('data-id'));
    if (!block?.isDeletable()) return;
    event.preventDefault();
    event.stopPropagation();
    Blockly.Events.setGroup(true);
    try { block.dispose(true); } finally { Blockly.Events.setGroup(false); }
    toast.textContent = '已删除积木，后续步骤已接上。';
    toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('on'), 1800);
  }, true);
}


export function createProgramPreview(host, blocks) {
  const workspace = Blockly.inject(host, {
    readOnly: true, theme: THEME, renderer: __RENDERER__, media: __MEDIA_BASE__, sounds: false,
    move: { scrollbars: false, drag: false, wheel: false },
  });
  Blockly.Events.disable();
  try {
    Blockly.serialization.workspaces.load({ blocks: {
      languageVersion: 0,
      blocks: blocks.map((block) => ({ ...block, x: 0, y: 0 })),
    } }, workspace);
    let y = 14;
    for (const root of workspace.getTopBlocks(false)) {
      root.moveBy(14, y);
      y += root.getHeightWidth().height + 12;
    }
  } finally {
    Blockly.Events.enable();
  }
  return workspace;
}

export function sizeProgramPreview(host, workspace, maxScale = 0.8) {
  if (!host.clientWidth) return;
  const bounds = workspace.getBlocksBoundingBox();
  const scale = Math.min(maxScale, (host.clientWidth - 12) / (bounds.right + 12));
  workspace.setScale(scale);
  host.style.height = Math.ceil(bounds.bottom * scale + 16) + 'px';
  Blockly.svgResize(workspace);
}
