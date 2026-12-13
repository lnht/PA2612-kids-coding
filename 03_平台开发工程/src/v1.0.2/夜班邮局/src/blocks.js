import { moduleIcon, programControls } from '../../../index.js';

const pick = moduleIcon('<rect x="5" y="12" width="17" height="13" rx="2" fill="#fff" stroke="#1d1d1b" stroke-width="2"/>' +
  '<path d="m5 13 8 6 8-6" stroke="#1d1d1b" stroke-width="1.6"/>' +
  '<path d="M22 18h6m-3-3 3 3-3 3" stroke="#e9f5f1" stroke-width="2.6" fill="none"/>');
const stepIcon = moduleIcon('<path d="M4 15h20m-8-8 8 8-8 8" fill="none" stroke="#e9f5f1" stroke-linecap="round" stroke-width="4"/>' +
  '<rect x="3" y="23" width="7" height="5" rx="1" fill="#fff" stroke="#1d1d1b" stroke-width="1.4"/>');
const drop = moduleIcon('<rect x="6" y="7" width="14" height="10" rx="1.5" fill="#fff" stroke="#1d1d1b" stroke-width="2"/>' +
  '<path d="m6 8 7 5 7-5" stroke="#1d1d1b" stroke-width="1.5"/>' +
  '<path d="M13 20v6m-4 0h8" stroke="#e9f5f1" stroke-width="2.6" fill="none"/>');
const look = moduleIcon('<path d="M4 16c5-7 19-7 24 0-5 7-19 7-24 0Z" fill="#fff" stroke="#1d1d1b" stroke-width="2"/>' +
  '<circle cx="16" cy="16" r="3.4" fill="#1d1d1b"/>');

export function definitionsOf() {
  return [
    ...programControls('post', ['start', 'repeat']),
    { type: 'post_pick', key: 'pick', kind: 'action', cat: 'act', text: '取信', icon: pick },
    { type: 'post_move', key: 'move', kind: 'action', cat: 'act', text: '向右一格', icon: stepIcon },
    { type: 'post_deliver', key: 'deliver', kind: 'action', cat: 'act', text: '放信', icon: drop },
    { type: 'post_look', key: 'look', kind: 'action', cat: 'act', text: '看一眼', icon: look },
  ];
}

