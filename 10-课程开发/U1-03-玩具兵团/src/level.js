import { noActionBlock } from '../../lesson-kit/src/no-action.js';
import { startIcon, repeatIcon, choiceIcon } from '../../program-modules/common-icons.js';
import { broadcastIcon, receiveIcon, directionIcons, bridgeIcon, tankIcon, launcherIcon, flagIcon,
  soldierIcon, radarIcon, lastReportIcon } from '../../program-modules/toy-icons.js';
import { cellAt, directions, questionNumber } from './world.js';
import { hill } from './levels/hill.js';
import { firstRadio, parallelRadio } from './levels/first-radio.js';
import { radarRelay, twoRoutes } from './levels/split.js';
import { stairHill } from './levels/stair-hill.js';
import { summit } from './levels/summit.js';
import { twoOrders, ridgePass, switchedTargets, finalFlag } from './levels/extensions.js';
import { typeFor } from './levels/scripts.js';
import { campaign } from './campaign.js';

const messages = {
  bridge: ['桥已修好', 'bridge'],
  clear: ['可以夺旗', 'clear'],
  support: ['请求支援', 'support'],
  engage: ['坦克出发', 'engage'],
  depart: ['分头出发', 'depart'],
  northReady: ['北路畅通', 'northReady'],
  southReady: ['南路畅通', 'southReady'],
  northGo: ['北路出发', 'northGo'],
  southGo: ['南路出发', 'southGo'],
  advance: ['前进一段', 'advance'],
  atPosition: ['已到位', 'atPosition'],
  northTank: ['坦克去北路', 'northTank'],
  southTank: ['坦克去南路', 'southTank'],
  supportNorth: ['支援北路', 'supportNorth'],
  supportSouth: ['支援南路', 'supportSouth'],
  supportMystery1: ['支援 ?-1', 'supportMystery1'],
  supportMystery2: ['支援 ?-2', 'supportMystery2'],
  southClear: ['南路目标已清除', 'southClear'],
  tankReady: ['坦克任务完成', 'tankReady'],
  launcherReady: ['导弹车任务完成', 'launcherReady'],
};

const options = (count, label) => Array.from({ length: count }, (_, index) => {
  const value = label(index);
  return [value, value];
});
const action = (name, text, icon, key) => ({ type: 'toy_' + name, text, icon, key, kind: 'action', cat: 'act' });
const hitDirections = ['east', 'north', 'south', 'west'].map((key) => ['向' + directions[key].label, key]);
export const messageName = (level, key) => level.messageLabels?.[key] ?? messages[key]?.[0] ?? key;

function definitionsFor(level) {
  const signals = level.signals.map((key) => [messageName(level, key), key]);
  const checkpoints = level.board.checkpoints ?? {};
  const questions = (level.board.hides ?? []).map((cell) => ['?-' + questionNumber(level.board, cell), cell]);
  return [
    { type: 'toy_start', text: '开始', icon: startIcon, kind: 'start', cat: 'start' },
    ...Object.entries(directions).map(([heading, { label }]) => ({
      ...action('go_' + heading, '向' + label, directionIcons[heading], heading),
      amount: { value: 1, min: 1, max: 7, unit: '格' },
    })),
    action('build', '架桥', bridgeIcon, 'build'),
    { ...action('shell', '发射炮弹', tankIcon, 'shell'), targets: hitDirections },
    { ...action('strike', '士兵打击', soldierIcon, 'strike'), targets: hitDirections },
    { ...action('missile', '发射导弹', launcherIcon, 'missile'), coordinates: {
      rows: options(level.board.rows, (index) => cellAt(index, 0)[0]),
      columns: options(level.board.columns, (index) => String(index + 1)),
    } },
    ...(questions.length ? [
      { ...action('radar', '呼叫雷达探测', radarIcon, 'radar'), targets: questions, alwaysChooseTarget: true },
      { type: 'toy_radar_result', text: '雷达探测结果', icon: radarIcon, kind: 'condition', cat: 'cond', key: 'radarResult',
        targets: questions, values: [['敌坦', 'tank'], ['敌机', 'plane']], alwaysChooseTarget: true },
    ] : []),
    action('flag', '夺旗', flagIcon, 'flag'),
    { type: 'toy_broadcast', text: '广播', icon: broadcastIcon, kind: 'broadcast', cat: 'start', messages: signals },
    { type: 'toy_receive', text: '当收到', icon: receiveIcon, kind: 'receive', cat: 'start', messages: signals },
    ...(level.blocks.includes('receive_all') ? [{
      type: 'toy_receive_all', text: '当收到', icon: receiveIcon, kind: 'receiveAll', cat: 'start',
      messages: [...signals].sort(([, a], [, b]) =>
        Number(Object.hasOwn(checkpoints, b)) - Number(Object.hasOwn(checkpoints, a))),
    }] : []),
    { type: 'toy_if', text: '如果', icon: choiceIcon, compact: true, kind: 'if', cat: 'ctrl', singleBranch: true },
    { type: 'toy_if_else', text: '如果', icon: choiceIcon, compact: true, kind: 'if', cat: 'ctrl', conditionOnNextLine: true },
    noActionBlock('toy_no_action'),
    { type: 'toy_repeat', text: '重复', icon: repeatIcon, kind: 'repeat', cat: 'ctrl' },
    { type: 'toy_last_report', text: '最后报到', icon: lastReportIcon, kind: 'condition', cat: 'cond', key: 'lastReport',
      targets: [['坦克1', 'northReady'], ['坦克2', 'southReady']] },
    { type: 'toy_repeat_until', text: '重复到', icon: repeatIcon, kind: 'until', cat: 'ctrl' },
    { type: 'toy_foot_at_exit', text: '士兵已出峡谷', icon: soldierIcon, kind: 'condition', cat: 'cond', key: 'footAtExit' },
    ...(level.blocks.includes('report_received') ? [{
      type: 'toy_report_received', text: '本轮已收到「安全」', icon: receiveIcon, kind: 'condition', cat: 'cond', key: 'reportReceived',
    }] : []),
  ];
}

const tutorials = [firstRadio, parallelRadio, radarRelay];
const missions = [twoRoutes, twoOrders, hill, stairHill, ridgePass, switchedTargets, summit, finalFlag];
const movementBlocks = Object.keys(directions).map((direction) => 'go_' + direction);
const chapter = (name, items) => items.map((level, index) => ({
  ...level, ...campaign[level.id], blocks: [...movementBlocks, ...level.blocks, ...(level.blocks.some((key) => key === 'if' || key === 'if_else') ? ['no_action'] : [])], chapter: name, chapterIndex: index + 1,
  positionLabel: '第 ' + (index + 1) + '/' + items.length + (name === '正式' ? ' 关' : ' 训练关'),
}));
export const levels = [...chapter('训练', tutorials), ...chapter('正式', missions)].map((level, index) => ({ ...level, index: index + 1 }));
export const roleNames = { foot: '士兵', tank: '坦克', tank2: '坦克2', launcher: '导弹车' };

export const definitions = Array.from(new Map(levels.flatMap((level) => definitionsFor(level).flatMap((item) => {
  const type = typeFor(level, item.type);
  const entries = [[type, { ...item, type }]];
  if (item.messages && level.retiredSignals?.length) {
    const legacyType = typeFor(level, item.type, true);
    const legacySignals = level.retiredSignals.map((key) => [messageName(level, key), key]);
    entries.push([legacyType, { ...item, type: legacyType, messages: [...item.messages, ...legacySignals] }]);
  }
  return entries;
}))).values());
