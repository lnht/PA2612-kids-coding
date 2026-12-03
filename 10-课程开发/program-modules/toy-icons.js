export { default as bridgeIcon } from './assets/toy/bridge.webp';
export { default as tankIcon } from './assets/toy/tank-v2.webp';
export { default as launcherIcon } from './assets/toy/launcher.webp';
export { default as flagIcon } from './assets/toy/red-flag.webp';

const image = (drawing) => 'data:image/svg+xml;base64,' + btoa(
  '<svg viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">' + drawing + '</svg>',
);

const radio = '<path d="M13 13V5m-6 9h13a2 2 0 0 1 2 2v12H5V16a2 2 0 0 1 2-2Z" fill="#475569" stroke="#1e293b" stroke-width="2"/><path d="M9 18h8m-8 4h8" stroke="#e6f4fa" stroke-width="2"/>';

export const broadcastIcon = image(radio + '<path d="M21 7a7 7 0 0 1 6 6m-5-11a12 12 0 0 1 9 9" stroke="#16364a" stroke-width="2"/>');
export const receiveIcon = image(radio + '<path d="M26 3v8m-4-4 4 4 4-4" stroke="#16364a" stroke-width="2.5"/>');
const arrow = '<path d="M4 12h13V6l11 10-11 10v-6H4z" fill="#edf7ff" stroke="#183f66" stroke-width="2"/>';
export const directionIcons = {
  north: image('<g transform="rotate(-90 16 16)">' + arrow + '</g>'),
  south: image('<g transform="rotate(90 16 16)">' + arrow + '</g>'),
  west: image('<g transform="rotate(180 16 16)">' + arrow + '</g>'),
  east: image(arrow),
};
