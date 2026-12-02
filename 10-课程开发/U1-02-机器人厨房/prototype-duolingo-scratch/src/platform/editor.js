import * as Blockly from 'blockly/core';
import 'blockly/blocks';
import * as ZhHans from 'blockly/msg/zh-hans';
import { THEME } from './blocks.js';

export const START_INSET = 24;

Blockly.setLocale(ZhHans);
Object.assign(Blockly.Msg, {
  DELETE_BLOCK: '删除这个模块', DUPLICATE_BLOCK: '复制这个模块', DELETE_X_BLOCKS: '删除 %1 个模块',
  DELETE_ALL_BLOCKS: '删除所有 %1 个模块吗？', CLEAN_UP: '整理程序', WORKSPACE_LABEL_FLYOUT_WORKSPACE: '%1 模块',
  WORKSPACE_LABEL_1_STACK: '一组程序', WORKSPACE_LABEL_MANY_STACKS: '%1 组程序', WORKSPACE_LABEL_PLAIN: '程序编辑区',
});

class FixedPalette extends Blockly.VerticalFlyout {
  constructor(options) {
    super(options);
    this.autoClose = false;
    this.MARGIN = 11;
  }

  getWidth() {
    return this.isVisible() ? super.getWidth() : 0;
  }

  reflowInternal_() {
    this.width_ = Number.parseFloat(getComputedStyle(this.targetWorkspace.getInjectionDiv()).getPropertyValue('--palette'));
    this.position();
    this.targetWorkspace.resizeContents();
    this.targetWorkspace.recordDragTargets();
  }
}

class ProgramMetrics extends Blockly.MetricsManager {
  getScrollMetrics(inWorkspaceUnits, view = this.getViewMetrics(), content = this.getContentMetrics()) {
    // 固定左上原点，只向下扩展到程序末尾。
    const scale = inWorkspaceUnits ? this.workspace_.scale : 1;
    return {
      left: 0,
      top: 0,
      width: Math.max(0, view.width) / scale,
      height: Math.max(view.height, content.top + content.height + START_INSET) / scale,
    };
  }
}

export function createProgramWorkspace(host, toolbox, scale, { minScale = 0.5 } = {}) {
  return Blockly.inject(host, {
    toolbox,
    theme: THEME,
    renderer: __RENDERER__,
    media: __MEDIA_BASE__,
    sounds: false,
    trashcan: false,
    plugins: { flyoutsVerticalToolbox: FixedPalette, metricsManager: ProgramMetrics },
    zoom: { controls: false, wheel: false, startScale: scale, maxScale: 1.4, minScale },
    move: { scrollbars: { horizontal: false, vertical: true }, drag: true, wheel: true },
    grid: { spacing: 19, length: 2, colour: '#cbd9e4', snap: false },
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
  filters.innerHTML = toolboxConfig.contents.map(({ name, colour }, index) => `
    <button class="filter" type="button" data-category="${index}" aria-pressed="false" style="--category: ${colour}">${name}</button>`
  ).join('');
  filters.onclick = (event) => {
    const button = event.target.closest('[data-category]');
    if (button) onSelect(Number(button.dataset.category));
  };
}

export function bindProgramDelete(workspace, toast) {
  let toastTimer;
  workspace.getParentSvg().addEventListener('dblclick', (event) => {
    const node = event.target.closest('g.blocklyDraggable');
    const block = workspace.getBlockById(node?.getAttribute('data-id'));
    if (!block?.isDeletable()) return;
    event.preventDefault();
    event.stopPropagation();
    Blockly.Events.setGroup(true);
    try { block.dispose(true); } finally { Blockly.Events.setGroup(false); }
    toast.textContent = '已删除模块，后续步骤已接上。';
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

export function sizeProgramPreview(host, workspace) {
  if (!host.clientWidth) return;
  const bounds = workspace.getBlocksBoundingBox();
  const scale = Math.min(0.8, (host.clientWidth - 12) / (bounds.right + 12));
  workspace.setScale(scale);
  host.style.height = Math.ceil(bounds.bottom * scale + 16) + 'px';
  Blockly.svgResize(workspace);
}
