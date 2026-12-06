import { bindProgramFilters, selectProgramCategory } from './editor.js';

export function createResponsiveCategories(filters) {
  filters.id = 'moduleFilters';
  const element = Object.assign(document.createElement('div'), {
    className: 'module-categories', id: 'moduleCategories',
  });
  element.append(filters);
  let editor;
  let selected = 0;

  function revealSelected() {
    const button = filters.querySelector('[aria-pressed="true"]');
    if (!button || !filters.clientWidth) return;
    const row = filters.getBoundingClientRect();
    const item = button.getBoundingClientRect();
    if (item.left < row.left) filters.scrollLeft += item.left - row.left;
    else if (item.right > row.right) filters.scrollLeft += item.right - row.right;
  }

  function select(index = selected) {
    selected = index;
    selectProgramCategory(editor, filters, index);
    revealSelected();
  }

  filters.addEventListener('wheel', (event) => {
    if (event.deltaX || event.ctrlKey || event.shiftKey) return;
    const before = filters.scrollLeft;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? filters.clientWidth : 1;
    filters.scrollLeft += event.deltaY * unit;
    if (filters.scrollLeft !== before) event.preventDefault();
  }, { passive: false });

  return {
    element, select,
    mount(workspace, toolbox) {
      editor = workspace;
      selected = 0;
      bindProgramFilters(filters, toolbox, select);
      filters.style.setProperty('--category-count', toolbox.contents.length);
    },
    resize: revealSelected,
  };
}
