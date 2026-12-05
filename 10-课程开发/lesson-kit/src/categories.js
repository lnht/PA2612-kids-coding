import { bindProgramFilters, selectProgramCategory } from './editor.js';

export function createResponsiveCategories(filters) {
  filters.id = 'moduleFilters';
  const element = Object.assign(document.createElement('div'), {
    className: 'module-categories', id: 'moduleCategories',
  });
  const dropdown = Object.assign(document.createElement('select'), { id: 'moduleCategorySelect', hidden: true });
  dropdown.setAttribute('aria-label', '程序模块分类');
  element.append(filters, dropdown);
  let editor;
  let selected = 0;

  function select(index = selected) {
    selected = index;
    dropdown.value = String(index);
    selectProgramCategory(editor, filters, index);
  }

  dropdown.onchange = () => select(Number(dropdown.value));

  return {
    element, select,
    mount(workspace, toolbox) {
      editor = workspace;
      selected = 0;
      bindProgramFilters(filters, toolbox, select);
      dropdown.replaceChildren(...toolbox.contents.map(({ name }, index) => new Option(name, String(index))));
      filters.style.setProperty('--category-count', toolbox.contents.length);
    },
    resize() {
      const styles = getComputedStyle(element);
      const count = dropdown.options.length;
      const buttonWidth = Number.parseFloat(styles.getPropertyValue('--category-button-width'));
      const gap = Number.parseFloat(styles.getPropertyValue('--category-gap'));
      const compact = element.getBoundingClientRect().width < count * buttonWidth + (count - 1) * gap;
      if (compact === filters.hidden) return;
      const focused = element.contains(document.activeElement);
      filters.hidden = compact;
      dropdown.hidden = !compact;
      if (focused) {
        const next = compact ? dropdown : filters.querySelector('[aria-pressed="true"]');
        next?.focus({ preventScroll: true });
      }
    },
  };
}
