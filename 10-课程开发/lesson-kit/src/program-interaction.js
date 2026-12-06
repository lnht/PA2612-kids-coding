const STANDARD_BLOCK_HEIGHT = 56;
const EDGE_ZONE = 54;

export function programInteraction(Blockly, startInset) {
  const workspaces = new WeakMap();

  class ProgramMetrics extends Blockly.MetricsManager {
    getScrollMetrics(inWorkspaceUnits, view = this.getViewMetrics(), content = this.getContentMetrics()) {
      const scale = inWorkspaceUnits ? this.workspace_.scale : 1;
      const bottom = content.top + content.height;
      const longProgram = bottom + startInset > view.height;
      const reserve = startInset + (longProgram ? 4 * STANDARD_BLOCK_HEIGHT * this.workspace_.scale : 0);
      return { left: 0, top: 0, width: Math.max(0, view.width) / scale,
        height: Math.max(view.height, bottom + reserve) / scale };
    }
  }

  class EdgeDragger extends Blockly.dragging.Dragger {
    onDragStart(event) {
      const block = super.onDragStart(event);
      this.workspace = block.workspace;
      this.singleMove = workspaces.get(this.workspace)?.isArmed(block);
      this.singleMoveReverted = false;
      this.initialScrollY = this.workspace?.scrollY ?? 0;
      return block;
    }

    onDrag(event, delta) {
      this.pointer = event instanceof PointerEvent ? event : null;
      this.delta = delta;
      this.updatePosition(event);
      if (this.pointer && this.workspace && this.frame === undefined) this.scheduleScroll();
    }

    updatePosition(event) {
      const scrollShift = this.initialScrollY - (this.workspace?.scrollY ?? this.initialScrollY);
      super.onDrag(event, new Blockly.utils.Coordinate(this.delta.x, this.delta.y + scrollShift));
    }

    scheduleScroll() {
      this.frame = requestAnimationFrame(() => {
        this.frame = undefined;
        const workspace = this.workspace;
        if (!this.pointer || !workspace?.isDragging()) return;
        const { clientX, clientY } = this.pointer;
        const bounds = workspace.getParentSvg().getBoundingClientRect();
        const left = bounds.left + (workspace.getToolbox()?.getFlyout()?.getWidth() ?? 0);
        if (clientX < left || clientX > bounds.right || clientY < bounds.top || clientY > bounds.bottom) return;
        const upper = Math.max(0, (bounds.top + EDGE_ZONE - clientY) / EDGE_ZONE);
        const lower = Math.max(0, (clientY - bounds.bottom + EDGE_ZONE) / EDGE_ZONE);
        const metrics = workspace.getMetricsManager();
        const limit = Math.min(0, metrics.getViewMetrics().height - metrics.getScrollMetrics().height);
        const next = Math.max(limit, Math.min(0, workspace.scrollY + (upper - lower) * 11));
        if (next === workspace.scrollY) return;
        workspace.scroll(0, next, false);
        this.updatePosition(this.pointer);
        this.scheduleScroll();
      });
    }

    stopScroll() {
      if (this.frame !== undefined) cancelAnimationFrame(this.frame);
      this.frame = undefined;
      this.pointer = null;
    }

    wouldDeleteDraggable(coordinate, block) {
      return !this.singleMove && super.wouldDeleteDraggable(coordinate, block);
    }

    shouldReturnToStart(coordinate, block) {
      if (this.singleMove) {
        const bounds = this.workspace.getParentSvg().getBoundingClientRect();
        const flyout = this.workspace.getToolbox()?.getFlyout();
        const left = bounds.left + (flyout?.getWidth() ?? 0);
        const outside = coordinate.x < left || coordinate.x > bounds.right ||
          coordinate.y < bounds.top || coordinate.y > bounds.bottom;
        this.singleMoveReverted = outside || super.shouldReturnToStart(coordinate, block);
        return this.singleMoveReverted;
      }
      return super.shouldReturnToStart(coordinate, block);
    }

    onDragEnd(event) {
      this.stopScroll();
      const group = Blockly.Events.getGroup();
      try {
        super.onDragEnd(event);
        if (this.singleMove && !this.singleMoveReverted && group) workspaces.get(this.workspace)?.offerUndo(group);
      } finally { this.finishSingleMove(); }
    }

    onDragRevert(event) {
      this.stopScroll();
      try { super.onDragRevert(event); }
      finally { this.finishSingleMove(); }
    }

    finishSingleMove() {
      if (this.singleMove) workspaces.get(this.workspace)?.cancel();
    }
  }

  class MoveOne extends Blockly.dragging.BlockDragStrategy {
    shouldHealStack() { return true; }
  }

  Blockly.ContextMenuRegistry.registry.register({
    id: 'lesson-move-one',
    scopeType: Blockly.ContextMenuRegistry.ScopeType.BLOCK,
    weight: 2,
    displayText: '只移动这一块',
    preconditionFn({ block }) {
      return block?.previousConnection && !block.isInFlyout && block.isMovable()
        && workspaces.has(block.workspace) ? 'enabled' : 'hidden';
    },
    callback({ block }) { workspaces.get(block.workspace).arm(block); },
  });

  return {
    plugins: { metricsManager: ProgramMetrics, blockDragger: EdgeDragger },
    bind(workspace, toast) {
      let selected, original, timer, selectionEvents, removeUndo;
      const document = workspace.getParentSvg().ownerDocument;
      const cancel = () => {
        if (!selected) return;
        selectionEvents.abort();
        selected.getSvgRoot()?.classList.remove('single-move-armed');
        if (!selected.isDisposed()) selected.setDragStrategy(original);
        selected = undefined;
      };
      workspaces.set(workspace, {
        cancel,
        isArmed: (block) => selected === block,
        offerUndo(group) {
          removeUndo?.();
          clearTimeout(timer);
          toast?.classList.remove('on');
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'lesson-undo-move';
          button.textContent = '撤销移动';
          const events = new AbortController();
          removeUndo = () => {
            events.abort();
            button.remove();
            removeUndo = undefined;
          };
          button.onclick = () => {
            if (workspace.getUndoStack().at(-1)?.group === group) workspace.undo(false);
            removeUndo();
          };
          const { signal } = events;
          document.addEventListener('pointerdown', (event) => {
            if (!button.contains(event.target)) removeUndo();
          }, { capture: true, signal });
          document.defaultView.addEventListener('hashchange', removeUndo, { signal });
          document.body.append(button);
        },
        arm(block) {
          cancel();
          selected = block;
          selectionEvents = new AbortController();
          const { signal } = selectionEvents;
          document.addEventListener('pointerdown', (event) => {
            if (!block.getSvgRoot()?.contains(event.target)) cancel();
          }, { capture: true, signal });
          document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !workspace.isDragging()) cancel();
          }, { signal });
          document.defaultView.addEventListener('hashchange', cancel, { signal });
          original = block.getDragStrategy();
          block.setDragStrategy(new MoveOne(block));
          block.getSvgRoot()?.classList.add('single-move-armed');
          if (!toast) return;
          toast.textContent = '已选中一块，拖到新位置。';
          toast.classList.add('on');
          clearTimeout(timer);
          timer = setTimeout(() => toast.classList.remove('on'), 2400);
        },
      });
    },
  };
}
