import { mountSingleRoleCourse, programControls, moduleIcon } from '../../lesson-kit/index.js';
import { levels } from './levels.js';
import { world } from './world.js';
import styles from './stage.css';

const parcel = moduleIcon('<rect x="5" y="8" width="20" height="17" rx="3" fill="#e5ac58" stroke="#7d4b20" stroke-width="2"/><path d="M15 8v7" stroke="#7d4b20" stroke-width="2"/>');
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
mountSingleRoleCourse({ id: 'pa2612-parcel-sample', title: '机器人快递站', mapIcon: parcel, definitions, levels, world });
