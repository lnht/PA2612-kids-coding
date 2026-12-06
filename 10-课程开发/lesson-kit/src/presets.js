import { startIcon, repeatIcon, choiceIcon } from '../../program-modules/common-icons.js';

const controls = {
  start: { text: '开始', icon: startIcon, kind: 'start', cat: 'start' },
  repeat: { text: '重复', icon: repeatIcon, kind: 'repeat', cat: 'ctrl' },
  if: { text: '如果', icon: choiceIcon, kind: 'if', cat: 'ctrl' },
};

/** Assign course-owned identifiers so existing Blockly drafts keep their meaning. */
export function programControls(prefix, kinds) {
  return kinds.map((kind) => {
    if (!Object.hasOwn(controls, kind)) throw new Error('未知的通用程序模块：' + kind);
    return { ...controls[kind], type: prefix + '_' + kind, key: kind };
  });
}
