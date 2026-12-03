export { default as startIcon } from './assets/common/start.webp';
export { default as repeatIcon } from './assets/common/repeat.webp';
export { default as orderIcon } from './assets/common/order.webp';

export const moduleIcon = (drawing) => 'data:image/svg+xml;base64,' + btoa(
  '<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">' + drawing + '</svg>',
);

const fork = 'M16 26v-9c0-5-7-5-7-10m7 10c0-5 7-5 7-10M6 9l3-4 4 3m6 0 4-3 3 4';
export const choiceIcon = moduleIcon(
  '<path d="' + fork + '" stroke="#633411" stroke-width="7" transform="translate(0 1)"/>' +
  '<path d="' + fork + '" stroke="#b77123" stroke-width="6"/>' +
  '<path d="' + fork + '" stroke="#ffdf83" stroke-width="3"/>',
);
