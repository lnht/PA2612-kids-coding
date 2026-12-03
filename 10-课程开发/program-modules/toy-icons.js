import { moduleIcon } from './common-icons.js';

export { default as bridgeIcon } from './assets/toy/bridge.webp';
export { default as tankIcon } from './assets/toy/tank-v2.webp';
export { default as launcherIcon } from './assets/toy/launcher.webp';
export { default as flagIcon } from './assets/toy/red-flag.webp';

const radio = '<defs><linearGradient id="radio" x2="0" y2="1"><stop stop-color="#82b1c9"/><stop offset="1" stop-color="#34566c"/></linearGradient></defs>' +
  '<path d="M10 15 8 7" stroke="#19364b" stroke-width="3"/><circle cx="8" cy="6" r="2" fill="#ebba54" stroke="#68431e"/>' +
  '<rect x="3" y="15" width="19" height="14" rx="4" fill="#1d3749" stroke="#173449"/>' +
  '<rect x="3" y="13" width="19" height="14" rx="4" fill="url(#radio)" stroke="#25485e" stroke-width="2"/>' +
  '<path d="M7 19h8" stroke="#e8f4f4" stroke-width="2.5"/><circle cx="17" cy="23" r="1.6" fill="#f9c85d"/>';

export const broadcastIcon = moduleIcon(radio + '<path d="M19 7q4 0 6 5m-4-10q7 1 9 8" stroke="#225064" stroke-width="2.6"/>');
export const receiveIcon = moduleIcon(radio + '<path d="M24 3v9m-4-4 4 4 4-4" stroke="#225064" stroke-width="3"/>');
export const lastReportIcon = moduleIcon(radio + '<path d="m19 8 3 3 6-7" stroke="#305826" stroke-width="5"/><path d="m19 8 3 3 6-7" stroke="#dcf5a1" stroke-width="2.5"/>');
export const enemyIcon = moduleIcon(
  '<defs><linearGradient id="red" x2="0" y2="1"><stop stop-color="#ff9576"/><stop offset="1" stop-color="#b93c3a"/></linearGradient></defs>' +
  '<path d="M5 21v-3a11 11 0 0 1 22 0v3Z" fill="url(#red)" stroke="#6f2f34" stroke-width="2"/>' +
  '<path d="M10 14q2-5 7-5" stroke="#ffbf9f" stroke-width="2"/>' +
  '<rect x="3" y="19" width="26" height="7" rx="3" fill="#a9373a" stroke="#692d33" stroke-width="2"/>' +
  '<path d="M7 21h18" stroke="#ef715f" stroke-width="1.6"/>',
);

const arrowShape = 'M4 12h12V6l12 10-12 10v-6H4z';
const arrow = '<path d="' + arrowShape + '" fill="#183f66" stroke="#183f66" stroke-width="2.5" transform="translate(0 1)"/>' +
  '<path d="' + arrowShape + '" fill="#ddf1ff" stroke="#234a72" stroke-width="2"/>' +
  '<path d="M7 14h11V10l6 5" stroke="#fff" stroke-width="1.8"/>';
export const directionIcons = {
  north: moduleIcon('<g transform="rotate(-90 16 16)">' + arrow + '</g>'),
  south: moduleIcon('<g transform="rotate(90 16 16)">' + arrow + '</g>'),
  west: moduleIcon('<g transform="rotate(180 16 16)">' + arrow + '</g>'),
  east: moduleIcon(arrow),
};
