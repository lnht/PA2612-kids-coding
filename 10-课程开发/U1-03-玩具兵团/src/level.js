import startIcon from '../../U1-02-机器人厨房/prototype-duolingo-scratch/src/assets/block-icons/start.webp';
import { broadcastIcon, receiveIcon, forwardIcon, turnLeftIcon } from './block-icons.js';
import bridgeArt from './assets/bridge.webp';
import tankArt from './assets/tank-v2.webp';

export const roles = [
  { id: 'foot', name: '士兵' },
  { id: 'tank', name: '坦克' },
  { id: 'heli', name: '直升机' },
];

const board = {
  rows: 4,
  columns: 8,
  river: 3,
  build: { row: 2, col: 2 },
  bridge: { row: 2, col: 3 },
  starts: {
    foot: { row: 2, col: 0, heading: 'east' },
    tank: { row: 1, col: 2, heading: 'south' },
    heli: { row: 0, col: 0, heading: 'east' },
  },
  goals: {
    tank: { row: 2, col: 6, label: '坦克终点' },
    heli: { row: 0, col: 6, label: '观察点' },
  },
  tankCrossing: [
    { row: 2, col: 3 },
    { row: 2, col: 4 },
  ],
};

const bridgeSignal = 'bridge-ready';
const messages = [['桥已修好', bridgeSignal]];

export const definitions = [
  { type: 'toy_start', text: '开始', icon: startIcon, kind: 'start', cat: 'start' },
  { type: 'toy_move', text: '前进', icon: forwardIcon, kind: 'action', cat: 'act', key: 'move',
    amount: { value: 1, min: 1, max: Math.max(board.columns, board.rows) - 1, unit: '格' } },
  { type: 'toy_left', text: '左转', icon: turnLeftIcon, kind: 'action', cat: 'act', key: 'left' },
  { type: 'toy_build', text: '架桥', icon: bridgeArt, kind: 'action', cat: 'act', key: 'build' },
  { type: 'toy_broadcast', text: '广播', icon: broadcastIcon, kind: 'broadcast', cat: 'start', messages },
  { type: 'toy_receive', text: '当收到', icon: receiveIcon, kind: 'receive', cat: 'start', messages },
  { type: 'toy_cross', text: '过桥', icon: tankArt, kind: 'action', cat: 'act', key: 'cross' },
];

const at = (actor, cell) => actor.row === cell.row && actor.col === cell.col;
const step = (type, fields) => ({ type, fields });
const move = (count) => step('toy_move', { AMOUNT: count });
const receive = () => step('toy_receive', { MESSAGE: bridgeSignal });
const broadcast = () => step('toy_broadcast', { MESSAGE: bridgeSignal });
const chain = (...blocks) => blocks.reduceRight((next, block) => next ? { ...block, next: { block: next } } : block, null);

export const level = {
  title: '一条广播，两路出发',
  board,
  blocks: ['toy_move', 'toy_left', 'toy_build', 'toy_broadcast', 'toy_cross'],
  messageName: Object.fromEntries(messages.map(([name, key]) => [key, name])),
  example: {
    foot: chain(step('toy_start'), move(2), step('toy_build'), move(3), broadcast()),
    tank: chain(receive(), move(1), step('toy_left'), step('toy_cross'), move(2)),
    heli: chain(receive(), move(2), move(4)),
  },
  task: [
    '士兵前进 2 格到架桥区。架桥后沿原方向前进 3 格，让开桥头，再广播「桥已修好」。',
    '坦克收到消息后，朝下前进 1 格到桥头。左转面向对岸，过桥后再前进 2 格到终点。',
    '直升机收到同一条消息后，飞到观察点。',
    '一次移动可以经过已有角色的格子，落点要空着。',
    '点前进模块里的数字可改格数。拖住脚本最上面的一块，可以在自己的泳道内上下移动整段。',
  ],
  judge(world) {
    if (world.error) return { ok: false, text: world.error };
    if (!world.bridge) return { ok: false, text: '桥还没架好。看看士兵有没有先走到架桥区。' };
    const tankReady = at(world.actors.tank, board.goals.tank);
    const heliReady = at(world.actors.heli, board.goals.heli);
    if (tankReady && heliReady) return { ok: true, text: '坦克到达对岸，直升机到达观察点。' };
    if (!tankReady && !heliReady) return { ok: false, text: '两路都还没到。检查士兵有没有广播、接收模块下面有没有接上动作。' };
    const waiting = tankReady ? '直升机还没到观察点。' : '坦克还没到对岸终点。';
    return { ok: false, text: waiting };
  },
};
