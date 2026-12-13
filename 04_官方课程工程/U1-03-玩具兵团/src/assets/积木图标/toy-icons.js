import { moduleIcon } from '../../../../../02_产品平台与工具/平台基础框架/公共素材/积木图标/common-icons.js';

export { default as bridgeIcon } from './assets/toy/bridge.webp';
export { default as tankIcon } from './assets/toy/tank-v2.webp';
export { default as launcherIcon } from './assets/toy/launcher.webp';
export { default as flagIcon } from './assets/toy/red-flag.webp';
export const soldierIcon = moduleIcon(
  '<defs><linearGradient id="helmet" x2="0" y2="1"><stop stop-color="#c5d677"/><stop offset="1" stop-color="#598338"/></linearGradient></defs>' +
  '<path d="M7 27q0-6 9-7 9 1 9 7v3H7z" fill="#618843" stroke="#304121" stroke-width="2"/>' +
  '<rect x="9" y="11" width="14" height="13" rx="6" fill="#edbc76" stroke="#725038" stroke-width="1.5"/>' +
  '<path d="M5 14v-2a11 11 0 0 1 22 0v2z" fill="url(#helmet)" stroke="#364f29" stroke-width="2"/>' +
  '<path d="M9 9q2-4 7-4" stroke="#f0e9ae" stroke-width="2"/>',
);

export { broadcastIcon, receiveIcon, lastReportIcon } from '../../../../../02_产品平台与工具/平台基础框架/公共素材/积木图标/common-icons.js';
export const radarIcon = moduleIcon(
  '<defs><linearGradient id="dish" x2="0" y2="1"><stop stop-color="#e4f6ff"/><stop offset="1" stop-color="#649bc3"/></linearGradient></defs>' +
  '<path d="M6 27h20v3H6z M14 19h4v9h-4z" fill="#487188" stroke="#233e56" stroke-width="1.5"/>' +
  '<path d="M5 9q4 15 16 13l7-7z" fill="url(#dish)" stroke="#234a72" stroke-width="2"/>' +
  '<path d="m15 15 6-8" stroke="#234a72" stroke-width="2"/><circle cx="21" cy="7" r="2" fill="#ffcf62"/>' +
  '<path d="M24 3q4 0 5 5" fill="none" stroke="#377ba4" stroke-width="2"/>',
);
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
