import startIcon from '../../../02_产品平台与工具/平台基础框架/公共素材/积木图标/assets/common/start.webp';
import oilIcon from './assets/block-icons/oil.webp';
import eggIcon from './assets/block-icons/egg.webp';
import stirIcon from './assets/block-icons/stir.webp';
import plateIcon from './assets/block-icons/plate.webp';
import tomatoIcon from './assets/block-icons/tomato.webp';
import tomatoStirIcon from './assets/block-icons/tomato-stir.webp';
import backIcon from './assets/block-icons/back.webp';
import mixIcon from './assets/block-icons/mix.webp';
import serveIcon from './assets/block-icons/serve.webp';
import goldenIcon from './assets/block-icons/golden.webp';
import softIcon from './assets/block-icons/soft.webp';
import repeatIcon from '../../../02_产品平台与工具/平台基础框架/公共素材/积木图标/assets/common/repeat.webp';
import burntIcon from './assets/block-icons/burnt.webp';


import bread from './assets/block-icons/bread.webp';
import patty from './assets/block-icons/patty.webp';
import lettuce from './assets/block-icons/lettuce.webp';
import cheese from './assets/block-icons/cheese.webp';
import burger from './assets/block-icons/burger.webp';
import rice from './assets/block-icons/rice.webp';
import pork from './assets/block-icons/pork.webp';
import board from './assets/block-icons/board.webp';
import sweet from './assets/block-icons/sweet.webp';
import salt from './assets/block-icons/salt.webp';
import order from '../../../02_产品平台与工具/平台基础框架/公共素材/积木图标/assets/common/order.webp';

export const kitchenArt = {
  bread, patty, lettuce, cheese, burger, rice, pork, board, sweet, salt, order,
  start: startIcon,
  oil: oilIcon,
  egg: eggIcon,
  stir: stirIcon,
  plate: plateIcon,
  tomato: tomatoIcon,
  tomatoStir: tomatoStirIcon,
  back: backIcon,
  mix: mixIcon,
  serve: serveIcon,
  golden: goldenIcon,
  soft: softIcon,
  repeat: repeatIcon,
  burnt: burntIcon,
};

const actions = [
  { type: 'kc_start', text: '开始', cat: 'start', icon: 'start' },
  { type: 'kc_pour_oil', text: '倒油', cat: 'act', icon: 'oil' },
  { type: 'kc_add_egg', text: '打鸡蛋', cat: 'act', icon: 'egg' },
  { type: 'kc_stir_egg', text: '翻炒鸡蛋一次', cat: 'act', icon: 'stir' },
  { type: 'kc_plate_egg', text: '盛出鸡蛋', cat: 'act', icon: 'plate' },
  { type: 'kc_add_tomato', text: '放西红柿', cat: 'act', icon: 'tomato' },
  { type: 'kc_stir_tomato', text: '翻炒西红柿一次', cat: 'act', icon: 'tomatoStir' },
  { type: 'kc_pour_back', text: '倒回鸡蛋', cat: 'act', icon: 'back' },
  { type: 'kc_mix', text: '混匀', cat: 'act', icon: 'mix' },
  { type: 'kc_serve', text: '装盘', cat: 'act', icon: 'serve' },
  { type: 'kc_add_bottom_bun', text: '放底面包', cat: 'act', icon: 'bread' },
  { type: 'kc_add_patty', text: '放肉饼', cat: 'act', icon: 'patty' },
  { type: 'kc_add_lettuce', text: '放生菜', cat: 'act', icon: 'lettuce' },
  { type: 'kc_add_cheese', text: '放芝士', cat: 'act', icon: 'cheese' },
  { type: 'kc_add_top_bun', text: '放顶面包', cat: 'act', icon: 'bread' },
  { type: 'kc_add_rice', text: '放米饭', cat: 'act', icon: 'rice' },
  { type: 'kc_stir_rice', text: '翻炒一次', cat: 'act', icon: 'stir' },
  { type: 'kc_add_corn', text: '放玉米', cat: 'act', icon: 'rice' },
  { type: 'kc_add_mushroom', text: '放蘑菇', cat: 'act', icon: 'mix' },
  { type: 'kc_add_pepper', text: '放青椒', cat: 'act', icon: 'lettuce' },
  { type: 'kc_add_water', text: '加一勺水', cat: 'act', icon: 'back' },
  { type: 'kc_simmer_creative', text: '焖一轮', cat: 'act', icon: 'stir' },
  { type: 'kc_mix_creative', text: '拌匀', cat: 'act', icon: 'mix' },
  { type: 'kc_pack_box', text: '装进餐盒', cat: 'act', icon: 'plate' },
  { type: 'kc_stir_creative', text: '翻炒一次', cat: 'act', icon: 'stir' },
  { type: 'kc_add_pork', text: '放猪肉', cat: 'act', icon: 'patty' },
  { type: 'kc_boil_pork', text: '煮一轮', cat: 'act', icon: 'stir' },
  { type: 'kc_pork_to_board', text: '捞到砧板', cat: 'act', icon: 'plate' },
  { type: 'kc_slice_pork', text: '切肉片', cat: 'act', icon: 'board' },
  { type: 'kc_add_pork_slices', text: '放肉片', cat: 'act', icon: 'pork' },
  { type: 'kc_stir_pork', text: '翻炒肉片一次', cat: 'act', icon: 'stir' },
  { type: 'kc_add_sugar', text: '加糖', cat: 'act', icon: 'sweet' },
  { type: 'kc_add_salt', text: '加盐', cat: 'act', icon: 'salt' },
];

const conditions = [
  { type: 'kc_egg_golden', text: '蛋变金黄色', cat: 'cond', icon: 'golden' },
  { type: 'kc_egg_burnt', text: '蛋炒焦了', cat: 'cond', icon: 'burnt' },
  { type: 'kc_tomato_soft', text: '西红柿变软', cat: 'cond', icon: 'soft' },
  { type: 'kc_pork_boiled', text: '肉煮好了', cat: 'cond', icon: 'patty' },
  { type: 'kc_pork_curled', text: '肉片卷起', cat: 'cond', icon: 'pork' },
  { type: 'kc_order_sweet', text: '客人选甜口', cat: 'cond', icon: 'order' },
  { type: 'kc_all_food_ready', text: '锅里食材都熟了', cat: 'cond', icon: 'mix' },
];

const controls = [
  { type: 'kc_repeat_until', kind: 'until', text: '重复到', cat: 'ctrl', icon: 'repeat' },
  { type: 'kc_repeat_n', kind: 'repeat', text: '重复', cat: 'ctrl', icon: 'repeat' },
  { type: 'kc_if_else', kind: 'if', text: '如果', cat: 'ctrl', icon: 'order' },
];

export const kitchenBlocks = [
  ...actions.map((block) => ({ ...block, kind: block.cat === 'start' ? 'start' : 'action' })),
  ...conditions.map((block) => ({ ...block, kind: 'condition' })),
  ...controls,
].map((block) => ({ ...block, key: block.type.slice(3), icon: kitchenArt[block.icon] }));
