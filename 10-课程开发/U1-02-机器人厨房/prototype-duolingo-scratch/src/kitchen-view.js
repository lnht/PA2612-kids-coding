import { kitchenArt } from './kitchen-blocks.js';
import { ingredientNames } from './world/kitchen.js';

export function burgerStack(layers, recipe = false) {
  return `<ol class="burger-stack${recipe ? ' recipe' : ''}" aria-label="${recipe ? '汉堡从下到上的食材' : '台面上的汉堡'}">${layers.map((item) =>
    `<li><span class="burger-piece ${item}" aria-hidden="true"></span><span>${ingredientNames[item]}</span></li>`).join('')}</ol>`;
}

function prepFood(key, alt) {
  return `<img class="prep-food" src="${kitchenArt[key]}" alt="${alt}">`;
}

function scene(view) {
  if (view.lunchboxes?.length === 2) {
    return '<div class="lunchbox-tray" aria-hidden="true"><span></span><span></span></div>';
  }
  if (view.kind === 'burger') {
    return `<div class="burger-table${view.served ? ' has-plate' : ''}">${burgerStack(view.stack)}</div>`;
  }
  if (view.kind !== 'creative' && (view.pork === 'tray_raw' || view.pork === 'tray_sliced' || view.pork?.startsWith('board_'))) {
    const cut = view.pork === 'board_sliced' || view.pork === 'tray_sliced';
    return `<div class="prep-board">${prepFood(cut ? 'pork' : 'patty', cut ? '切好的肉片' : '整块猪肉')}</div>`;
  }
  const meatInPan = view.pork?.startsWith('pan_');
  return `<div class="pan-wrap${view.served ? ' has-plate' : ''}">
    <div class="pan ${view.eggClass} ${view.tomatoClass} ${view.mixed ? 'v-mixed' : ''}">
      <div class="pan-inner">
        ${view.eggInPan ? `<span class="food egg ${view.portion ?? ''}"></span>` : ''}
        ${view.tomatoInPan ? '<span class="food tomato"></span>' : ''}
        ${view.rice ? '<span class="food rice"></span>' : ''}
        ${(view.ingredients ?? []).filter(({ key, present }) => key && present).map(({ key }) => `<span class="food veg ${key}"></span>`).join('')}
        ${meatInPan ? `<span class="food meat ${view.meatCurled ? 'curled' : ''} ${view.meatBurnt ? 'burnt' : ''}"></span>` : ''}
        ${view.oil && !view.served ? '<span class="oil"></span>' : ''}
      </div>
    </div>
    ${view.eggOnSidePlate ? '<div class="side-plate"></div>' : ''}
  </div>`;
}

export function renderWorld(root, view) {
  root.innerHTML = `
    <div class="stage-figures ${view.kind}">
      <div class="robot ${view.mood}" aria-hidden="true">
        <svg viewBox="0 0 112 123">
          <g stroke="#225544" stroke-width="3" stroke-linejoin="round">
            <path d="M31 35c-17-2-20-16-12-23 5-5 14-6 19-3 4-9 21-9 26-1 8-5 19-1 22 6 4 8-2 14-12 17l-1 13H33Z" fill="#fff" stroke="#875bb7"/>
            <path d="M36 89q-15-1-20 13l2 11h69l1-13q-4-10-17-11" fill="#85e3b7"/>
            <path d="m38 89 2 24h31l1-24" fill="#fff" stroke="#875bb7"/>
            <path d="M49 101h12v11H49Z" fill="#c6a1ed" stroke="none"/>
            <g class="arm-right">
              <path d="m78 91 17-9 10 5-18 13" fill="#85e3b7"/>
              <path d="m95 84 2-20" stroke="#7049a7" stroke-width="4"/>
              <rect x="91" y="54" width="13" height="15" rx="4" fill="#bf9fea" stroke="#7049a7"/>
            </g>
            <ellipse cx="19" cy="64" rx="9" ry="15" fill="#bf9fea" stroke="#7049a7"/>
            <ellipse cx="94" cy="64" rx="9" ry="15" fill="#bf9fea" stroke="#7049a7"/>
            <rect x="20" y="37" width="73" height="53" rx="24" fill="#9cecc4"/>
            <rect x="29" y="46" width="55" height="36" rx="17" fill="#263a3b" stroke="none"/>
            <path d="M40 62q4-7 9 0m14 0q5-7 9 0" fill="none" stroke="#fff" stroke-linecap="round"/>
            <path d="M50 69h14q-7 13-14 0Z" fill="#fa92a2" stroke="none"/>
          </g>
        </svg>
      </div>
      ${scene(view)}
    </div>
    <p class="food-status">${view.status}</p>
    ${view.lunchboxes ? `<ul class="food-progress boxes" aria-label="餐盒进度">${['小份', '大份'].map((label, index) =>
      `<li class="${view.lunchboxes[index] ? 'ready' : ''}"><strong>${label}餐盒</strong><span>${view.lunchboxes[index] ? `炒了 ${view.lunchboxes[index].stirs} 下 · 已装盒` : '待完成'}</span></li>`).join('')}</ul>` : ''}
    ${view.ingredients ? `<ul class="food-progress" aria-label="食材状态">${view.ingredients.map(({ label, present, ready, waiting, done }) =>
      `<li class="${ready ? 'ready' : ''}"><strong>${label}</strong><span>${present ? (ready ? done : waiting) : '待用'}</span></li>`).join('')}</ul>` : ''}
  `;
}
