import { moduleIcon } from '../../../../../02_产品平台与工具/平台基础框架/公共素材/积木图标/common-icons.js';

const pot = '<defs><linearGradient id="pot" x2="0" y2="1"><stop stop-color="#8eacbf"/><stop offset="1" stop-color="#35506a"/></linearGradient></defs>' +
  '<path d="M2 17h28" stroke="#284358" stroke-width="4"/>' +
  '<path d="M6 14h20l-2 12q-2 3-8 3t-8-3z" fill="url(#pot)" stroke="#294658" stroke-width="2"/>' +
  '<path d="M10 19l1 6" stroke="#c8e3ed" stroke-width="2"/>';

export const simmerIcon = moduleIcon(pot +
  '<path d="M7 14q2-6 9-6t9 6z" fill="#dfedf1" stroke="#3d6074" stroke-width="2"/>' +
  '<path d="M13 8h6" stroke="#34546b" stroke-width="3"/><path d="M4 9q3-3 0-6m24 6q3-3 0-6" stroke="#d9eef6" stroke-width="2"/>');

export const boilIcon = moduleIcon(pot +
  '<ellipse cx="16" cy="14" rx="10" ry="3.8" fill="#b6e1ee" stroke="#3d6074" stroke-width="2"/>' +
  '<g fill="#f2fbff" stroke="#4a789c" stroke-width="1.4"><circle cx="11" cy="8" r="2.6"/>' +
  '<circle cx="20" cy="7" r="3"/><circle cx="15" cy="4" r="1.7"/></g>');

export const foodReadyIcon = moduleIcon(pot +
  '<circle cx="21" cy="10" r="8" fill="#78ae58" stroke="#315825" stroke-width="2"/>' +
  '<path d="m17 10 3 3 4-5" stroke="#f8ffe3" stroke-width="2.5"/>');

export const cookedPorkIcon = moduleIcon(
  '<path d="M5 17q3-5 10-5 5 0 7 2l5 4q6 6-2 9-13 5-21-1-3-4 1-9z" fill="#9a512c" stroke="#65321d" stroke-width="2"/>' +
  '<path d="M5 18q3-6 10-6 5 0 7 2l5 4q4 4-2 6-13 4-20-1-3-2 0-5z" fill="#db965d" stroke="#8b4c2d" stroke-width="1.6"/>' +
  '<path d="m10 18 3-2m2 5 4-3m2 5 3-2" stroke="#a65b34" stroke-width="1.8"/>' +
  '<path d="M12 9q-3-2 0-4m7 3q-3-2 0-5" stroke="#ffe5b4" stroke-width="2.4"/>',
);
