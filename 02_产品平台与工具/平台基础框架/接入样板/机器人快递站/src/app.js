import { mountMappedCourse, programControls, moduleIcon } from '../../../index.js';
import { levels } from './levels.js';
import { world } from './world.js';
import styles from './stage.css';

const parcel = moduleIcon('<rect x="5" y="8" width="20" height="17" rx="3" fill="#e5ac58" stroke="#7d4b20" stroke-width="2"/><path d="M15 8v7" stroke="#7d4b20" stroke-width="2"/>');
const robot = moduleIcon('<rect x="5" y="9" width="22" height="18" rx="5" fill="#85bb78" stroke="#345b33" stroke-width="2"/><path d="M16 9V4m-3 0h6" stroke="#345b33" stroke-width="2"/><circle cx="11" cy="17" r="2" fill="#244731"/><circle cx="21" cy="17" r="2" fill="#244731"/><path d="M13 22h6" stroke="#fff" stroke-width="2"/>');
const next = moduleIcon('<path d="M4 15h20m-8-8 8 8-8 8" fill="none" stroke="#e9f5f1" stroke-linecap="round" stroke-width="4"/>');
const definitions = [
  ...programControls('parcel', ['start', 'repeat']),
  { type: 'parcel_pick', key: 'pick', kind: 'action', cat: 'act', text: '取件', icon: parcel },
  { type: 'parcel_move', key: 'move', kind: 'action', cat: 'act', text: '向右走一格', icon: next },
  { type: 'parcel_deliver', key: 'deliver', kind: 'action', cat: 'act', text: '放下包裹', icon: parcel },
];
const sheet = document.createElement('style');
sheet.textContent = styles;
document.head.append(sheet);
// Keep the parcel artwork in the left square when the shared header crops the wordmark.
const brandWordmark = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="44">' +
  '<path fill="#edb862" stroke="#84552b" stroke-width="2" d="M4 11 22 4l18 7v22l-18 7-18-7Z"/>' +
  '<path fill="none" stroke="#84552b" stroke-width="2" d="m4 11 18 7 18-7M22 18v22M13 8l18 7v10"/>' +
  '<text x="49" y="30" font-family="sans-serif" font-size="24" font-weight="bold" fill="#443225">机器人快递站</text></svg>');
const courseMap = { story: '站长收到了两件包裹。请帮机器人把它们送到走廊里的两个签收台。', image: robot, alt: '准备送件的快递机器人' };
mountMappedCourse({ brandWordmark, courseMap, id: 'pa2612-parcel-sample', title: '机器人快递站', mapIcon: parcel, role: { label: '快递机器人', icon: robot }, definitions, levels, world: {
  ...world, render: (host, state, level) => world.render(host, state, level, { robot, parcel }),
} });
