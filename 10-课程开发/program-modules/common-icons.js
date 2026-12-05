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

const radio = '<defs><linearGradient id="radio" x2="0" y2="1"><stop stop-color="#82b1c9"/><stop offset="1" stop-color="#34566c"/></linearGradient></defs>' +
  '<path d="M10 15 8 7" stroke="#19364b" stroke-width="3"/><circle cx="8" cy="6" r="2" fill="#ebba54" stroke="#68431e"/>' +
  '<rect x="3" y="15" width="19" height="14" rx="4" fill="#1d3749" stroke="#173449"/>' +
  '<rect x="3" y="13" width="19" height="14" rx="4" fill="url(#radio)" stroke="#25485e" stroke-width="2"/>' +
  '<path d="M7 19h8" stroke="#e8f4f4" stroke-width="2.5"/><circle cx="17" cy="23" r="1.6" fill="#f9c85d"/>';

export const broadcastIcon = moduleIcon(radio + '<path d="M19 7q4 0 6 5m-4-10q7 1 9 8" stroke="#225064" stroke-width="2.6"/>');
export const receiveIcon = moduleIcon(radio + '<path d="M24 3v9m-4-4 4 4 4-4" stroke="#225064" stroke-width="3"/>');
export const lastReportIcon = moduleIcon(radio + '<path d="m19 8 3 3 6-7" stroke="#305826" stroke-width="5"/><path d="m19 8 3 3 6-7" stroke="#dcf5a1" stroke-width="2.5"/>');
