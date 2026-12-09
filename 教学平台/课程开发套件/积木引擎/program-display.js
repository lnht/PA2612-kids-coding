export const programLayouts = Object.freeze(['balanced', 'code-first', 'stage-first']);
export const pageDensities = Object.freeze(['comfort', 'compact']);
export const blockSizes = Object.freeze({ large: 1, medium: 0.88, small: 0.80 });
const previousBlockSizes = Object.freeze({ standard: 'large', compact: 'medium' });

function choose(value, values, fallback) {
  return values.includes(value) ? value : fallback;
}

function resolveBlockSize(value) {
  if (Object.hasOwn(blockSizes, value)) return value;
  return Object.hasOwn(previousBlockSizes, value) ? previousBlockSizes[value] : 'large';
}

export function programDisplay(level, defaults = {}) {
  const { layout, density, blocks } = { ...defaults, ...level?.programDisplay };
  const resolvedLayout = choose(layout, programLayouts, defaults.layout === 'compatible' ? 'compatible' : 'balanced');
  return {
    layout: resolvedLayout,
    density: choose(density, pageDensities, 'comfort'),
    useDensity: resolvedLayout !== 'compatible' || pageDensities.includes(density),
    blocks: resolveBlockSize(blocks),
  };
}

export function applyProgramDisplay(display, page = document.querySelector('#codePage')) {
  page.dataset.programLayout = display.layout;
  page.dataset.pageDensity = display.density;
  page.toggleAttribute('data-density-applied', display.useDensity);
  page.dataset.blockSize = display.blocks;
}

export function blockScale(base, display) {
  return base * blockSizes[resolveBlockSize(display.blocks)];
}
