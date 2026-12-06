(() => {
  const originalRender = renderProg;
  let pressed, timer, menu, selected, drag, insertion, undoMove, swallowClick = false;
  const tokens = () => Array.from(slots.querySelectorAll('.tok'));
  const editable = () => !L.live && !running;
  const releasePress = () => { clearTimeout(timer); pressed = undefined; };

  function closeMenu() {
    menu?.remove();
    menu = undefined;
  }

  function clearMove() {
    selected?.classList.remove('car-move-selected');
    if (drag && slots.hasPointerCapture(drag.id)) slots.releasePointerCapture(drag.id);
    for (const token of tokens()) token.classList.remove('car-before', 'car-after');
    selected = drag = insertion = undefined;
  }

  function move(from, destination, keepFocus = false) {
    if (!editable() || !program[from] || destination === from || destination === from + 1) return;
    const previous = program.slice();
    const [instruction] = program.splice(from, 1);
    const index = destination - Number(destination > from);
    program.splice(index, 0, instruction);
    undoMove = { before: previous, after: program.slice() };
    badIdx = -1;
    renderProg(-1);
    if (keepFocus) selectToken(tokens()[index]);
    showTip('已移动一条指令', '', 1200);
  }

  function selectToken(token) {
    selected = token;
    token.classList.add('car-move-selected');
    token.focus({ preventScroll: true });
  }

  function offerMove(token) {
    if (!editable()) return;
    closeMenu();
    clearMove();
    swallowClick = true;
    menu = document.createElement('button');
    menu.type = 'button';
    menu.className = 'car-move-menu';
    menu.textContent = '只移动这一条';
    const bounds = token.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(bounds.left, innerWidth - 148)) + 'px';
    menu.style.top = (bounds.bottom + 4 < innerHeight - 48 ? bounds.bottom + 4 : Math.max(8, bounds.top - 48)) + 'px';
    menu.onclick = () => {
      closeMenu();
      if (!token.isConnected || !editable()) return;
      selectToken(token);
      showTip('把这条指令拖到新位置', '', 2000);
    };
    document.body.append(menu);
    menu.focus({ preventScroll: true });
  }

  renderProg = function (activeIdx) {
    if (selected) clearMove();
    closeMenu();
    if (undoMove && (program.length !== undoMove.after.length ||
        program.some((instruction, i) => instruction !== undoMove.after[i]))) undoMove = undefined;
    originalRender(activeIdx);
    if (editable()) {
      tokens().forEach((token, index) => {
        token.dataset.instruction = index;
        token.tabIndex = 0;
        token.setAttribute('aria-label', '第 ' + (index + 1) + ' 条指令。长按或右键可以单独移动。');
      });
    }
  };

  slots.addEventListener('contextmenu', (event) => {
    const token = event.target.closest('[data-instruction]');
    if (!token || !editable()) return;
    event.preventDefault();
    releasePress();
    offerMove(token);
  });

  slots.addEventListener('pointerdown', (event) => {
    const token = event.target.closest('[data-instruction]');
    if (!token || !editable() || event.button !== 0) return;
    releasePress();
    if (selected === token) {
      event.preventDefault();
      drag = { id: event.pointerId, from: Number(token.dataset.instruction) };
      slots.setPointerCapture(event.pointerId);
      return;
    }
    if (selected) {
      swallowClick = true;
      clearMove();
      return;
    }
    swallowClick = false;
    if (event.pointerType !== 'mouse') {
      pressed = { x: event.clientX, y: event.clientY };
      timer = setTimeout(() => offerMove(token), 520);
    }
  });

  slots.addEventListener('pointermove', (event) => {
    if (pressed && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 9) releasePress();
    if (drag?.id !== event.pointerId) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-instruction]');
    for (const token of tokens()) token.classList.remove('car-before', 'car-after');
    insertion = undefined;
    if (!target || !slots.contains(target) || target === selected) return;
    const box = target.getBoundingClientRect();
    const after = event.clientX > box.left + box.width / 2;
    insertion = Number(target.dataset.instruction) + Number(after);
    target.classList.add(after ? 'car-after' : 'car-before');
  });

  slots.addEventListener('pointerup', (event) => {
    releasePress();
    if (drag?.id !== event.pointerId) return;
    const from = drag.from;
    const to = insertion;
    swallowClick = true;
    clearMove();
    if (to !== undefined) move(from, to);
  });
  slots.addEventListener('pointercancel', () => { releasePress(); clearMove(); });
  slots.addEventListener('lostpointercapture', () => { if (drag) clearMove(); });
  slots.addEventListener('click', (event) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  slots.addEventListener('keydown', (event) => {
    const token = event.target.closest('[data-instruction]');
    if (!token) return;
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      offerMove(token);
    }
    if (selected === token && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      const from = Number(token.dataset.instruction);
      const destination = Math.max(0, Math.min(program.length, from + (event.key === 'ArrowLeft' ? -1 : 2)));
      move(from, destination, true);
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (menu && !menu.contains(event.target)) closeMenu();
    if (selected && !slots.contains(event.target)) clearMove();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && (menu || selected)) {
      closeMenu();
      clearMove();
    }
  });
  undoBtn.addEventListener('click', (event) => {
    if (!undoMove || !editable()) return;
    event.stopImmediatePropagation();
    program = undoMove.before;
    undoMove = undefined;
    badIdx = -1;
    renderProg(-1);
    showTip('已撤销移动', '', 1200);
  }, true);

  function keepDialogFocus(event, dialog) {
    if (event.key !== 'Tab') return;
    const elements = [...dialog.querySelectorAll('button:not([disabled]), a[href], [tabindex="0"]')];
    const edge = event.shiftKey ? elements[0] : elements.at(-1);
    if (elements.includes(document.activeElement) && document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? elements.at(-1) : elements[0])?.focus();
  }

  const originalOverlay = showOverlay;
  showOverlay = function (kind, title, sub) {
    const opener = document.activeElement;
    originalOverlay(kind, title, sub);
    const heading = document.createElement('header');
    heading.className = 'car-dialog-header';
    const titleNode = popEl.querySelector('.t1');
    titleNode.id = 'car-dialog-title';
    heading.append(titleNode);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'car-dialog-close';
    close.textContent = '×';
    close.setAttribute('aria-label', '关闭弹窗');
    close.onclick = (event) => {
      event.stopPropagation();
      winSeq++;
      holdTrophy = -1;
      buildHud();
      hideOverlay();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
    heading.append(close);
    const body = document.createElement('div');
    body.className = 'car-dialog-content';
    body.append(...popEl.childNodes);
    popEl.replaceChildren(heading, body);
    popEl.setAttribute('role', 'dialog');
    popEl.setAttribute('aria-modal', 'true');
    popEl.setAttribute('aria-labelledby', titleNode.id);
    close.focus({ preventScroll: true });
  };

  const originalReport = showReport;
  showReport = function (index, delay) {
    originalReport(index, delay);
    const report = popEl.querySelector(':scope > .report');
    if (report) popEl.querySelector('.car-dialog-content')?.append(report);
  };
  document.addEventListener('keydown', (event) => {
    if (!veil.classList.contains('on')) return;
    if (event.key === 'Escape') popEl.querySelector('.car-dialog-close')?.click();
    keepDialogFocus(event, popEl);
  });

  const levelBox = document.querySelector('.lvbox');
  const levelTitle = levelBox.querySelector('.lvttl');
  const levelClose = document.querySelector('#lvclose');
  const levelHeader = document.createElement('header');
  levelHeader.className = 'car-dialog-header';
  levelTitle.id = 'car-level-title';
  levelClose.className = 'car-dialog-close';
  levelClose.textContent = '×';
  levelClose.setAttribute('aria-label', '关闭弹窗');
  levelHeader.append(levelTitle, levelClose);
  levelBox.prepend(levelHeader);
  levelBox.setAttribute('role', 'dialog');
  levelBox.setAttribute('aria-modal', 'true');
  levelBox.setAttribute('aria-labelledby', levelTitle.id);
  const levelPicker = document.querySelector('#lvpick');
  levelPicker.addEventListener('click', () => levelClose.focus({ preventScroll: true }));
  levelClose.addEventListener('click', () => levelPicker.focus({ preventScroll: true }));
  document.addEventListener('keydown', (event) => {
    if (!levelBox.parentElement.classList.contains('on')) return;
    if (event.key === 'Escape') levelClose.click();
    keepDialogFocus(event, levelBox);
  });
  renderProg(-1);
})();
