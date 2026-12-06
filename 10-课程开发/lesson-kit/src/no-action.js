import { moduleIcon } from '../../program-modules/common-icons.js';

export const NO_ACTION = 'no_action';
export const NO_ACTION_LABEL = '什么也不做';
export const NO_ACTION_MESSAGE = '什么也不做，继续下一步。';

const icon = moduleIcon('<path d="M8 16h16" stroke="#28475a" stroke-width="6"/><path d="M8 15h16" stroke="#f5f9fb" stroke-width="3"/>');

export function noActionBlock(type) {
  return { type, key: NO_ACTION, text: NO_ACTION_LABEL, kind: 'action', cat: 'act', icon };
}
