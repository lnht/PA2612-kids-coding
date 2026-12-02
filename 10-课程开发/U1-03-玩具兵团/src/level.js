import startIcon from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/assets/block-icons/start.webp';
import { broadcastIcon, receiveIcon, directionIcons } from './block-icons.js';
import bridgeArt from './assets/bridge.webp';
import tankArt from './assets/tank-v2.webp';
import launcherArt from './assets/launcher.webp';
import flagArt from './assets/red-flag.webp';
import { directions } from './world.js';
import { harbor } from './levels/harbor.js';
import { hill } from './levels/hill.js';
import { firstRadio, wrongRadio } from './levels/first-radio.js';
import { twoReceivers, twoRoutes } from './levels/split.js';
import { stairHill } from './levels/stair-hill.js';
import { summit } from './levels/summit.js';

const messages = {
  bridge: ['桥已修好', 'bridge'],
  clear: ['可以夺旗', 'clear'],
  support: ['C8 需要导弹', 'support'],
  ready: ['准备出发', 'ready'],
  depart: ['分头出发', 'depart'],
  northReady: ['北路畅通', 'northReady'],
  southReady: ['南路畅通', 'southReady'],
};

const targets = (...cells) => cells.map((cell) => [cell, cell]);
const action = (name, text, icon, key) => ({ type: 'toy_' + name, text, icon, key, kind: 'action', cat: 'act' });

function definitionsFor(level) {
  const signals = level.signals.map((key) => messages[key]);
  const choices = (name, fallback) => targets(...(level.targets?.[name] ?? fallback));
  return [
    { type: 'toy_start', text: '开始', icon: startIcon, kind: 'start', cat: 'start' },
    ...Object.entries(directions).map(([heading, { label }]) => ({
      ...action('go_' + heading, '向' + label, directionIcons[heading], heading),
      amount: { value: 1, min: 1, max: 7, unit: '格' },
    })),
    action('build', '架桥', bridgeArt, 'build'),
    action('shell', '发射炮弹', tankArt, 'shell'),
    { ...action('missile', '发射导弹', launcherArt, 'missile'), targets: choices('missile', ['C4', 'C8']) },
    action('flag', '夺旗', flagArt, 'flag'),
    { type: 'toy_broadcast', text: '广播', icon: broadcastIcon, kind: 'broadcast', cat: 'start', messages: signals },
    { type: 'toy_receive', text: '当收到', icon: receiveIcon, kind: 'receive', cat: 'start', messages: signals },
    { type: 'toy_if', text: '如果', compact: true, kind: 'if', cat: 'ctrl', singleBranch: true },
    { type: 'toy_if_else', text: '如果', compact: true, kind: 'if', cat: 'ctrl' },
    { type: 'toy_repeat', text: '重复', kind: 'repeat', cat: 'ctrl' },
    { type: 'toy_is_tank', text: '有敌坦', kind: 'condition', cat: 'cond', key: 'isTank', targets: choices('is_tank', ['C4']) },
    { type: 'toy_has_enemy', text: '有敌人', kind: 'condition', cat: 'cond', key: 'hasEnemy', targets: choices('has_enemy', ['C8']) },
    { type: 'toy_last_report', text: '最后报到', kind: 'condition', cat: 'cond', key: 'lastReport',
      targets: [['北路', 'northReady'], ['南路', 'southReady']] },
  ];
}

const tutorials = [firstRadio, wrongRadio, twoReceivers];
const missions = [harbor, twoRoutes, hill, stairHill, summit];
const chapter = (name, items) => items.map((level, index) => ({
  ...level, chapter: name, chapterIndex: index + 1, positionLabel: name + ' ' + (index + 1) + '/' + items.length,
}));
export const levels = [...chapter('教学', tutorials), ...chapter('正式', missions)].map((level, index) => ({ ...level, index: index + 1 }));
export const messageName = Object.fromEntries(Object.values(messages).map(([name, key]) => [key, name]));
export const roleNames = { foot: '士兵', tank: '坦克', tank2: '南坦克', launcher: '导弹车' };

const scoped = new Set(['toy_broadcast', 'toy_receive']);
export const typeFor = (level, type) => scoped.has(type) || Object.hasOwn(level.targets ?? {}, type.slice(4))
  ? type + '_' + level.id : type;
export const definitions = Array.from(new Map(levels.flatMap((level) => definitionsFor(level).map((item) => {
  const type = typeFor(level, item.type);
  return [type, { ...item, type }];
}))).values());
