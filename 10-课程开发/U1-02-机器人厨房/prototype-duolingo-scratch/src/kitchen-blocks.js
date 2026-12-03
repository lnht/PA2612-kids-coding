import { startIcon, repeatIcon, choiceIcon, orderIcon } from '../../../program-modules/common-icons.js';
import { simmerIcon, boilIcon, foodReadyIcon, cookedPorkIcon } from '../../../program-modules/kitchen-icons.js';
import oilIcon from '../../../program-modules/assets/kitchen/oil.webp';
import eggIcon from '../../../program-modules/assets/kitchen/egg.webp';
import stirIcon from '../../../program-modules/assets/kitchen/stir.webp';
import plateIcon from '../../../program-modules/assets/kitchen/plate.webp';
import tomatoIcon from '../../../program-modules/assets/kitchen/tomato.webp';
import tomatoStirIcon from '../../../program-modules/assets/kitchen/tomato-stir.webp';
import backIcon from '../../../program-modules/assets/kitchen/back.webp';
import mixIcon from '../../../program-modules/assets/kitchen/mix.webp';
import serveIcon from '../../../program-modules/assets/kitchen/serve.webp';
import goldenIcon from '../../../program-modules/assets/kitchen/golden.webp';
import softIcon from '../../../program-modules/assets/kitchen/soft.webp';
import burntIcon from '../../../program-modules/assets/kitchen/burnt.webp';


import bread from '../../../program-modules/assets/kitchen/bread.webp';
import patty from '../../../program-modules/assets/kitchen/patty.webp';
import lettuce from '../../../program-modules/assets/kitchen/lettuce.webp';
import cheese from '../../../program-modules/assets/kitchen/cheese.webp';
import burger from '../../../program-modules/assets/kitchen/burger.webp';
import rice from '../../../program-modules/assets/kitchen/rice.webp';
import pork from '../../../program-modules/assets/kitchen/pork.webp';
import board from '../../../program-modules/assets/kitchen/board.webp';
import sweet from '../../../program-modules/assets/kitchen/sweet.webp';
import salt from '../../../program-modules/assets/kitchen/salt.webp';
import corn from '../../../program-modules/assets/kitchen/corn.webp';
import mushroom from '../../../program-modules/assets/kitchen/mushroom.webp';
import pepper from '../../../program-modules/assets/kitchen/pepper.webp';
import water from '../../../program-modules/assets/kitchen/water.webp';
import lunchbox from '../../../program-modules/assets/kitchen/lunchbox.webp';
import rawPork from '../../../program-modules/assets/kitchen/raw-pork.webp';

export const kitchenArt = {
  bread, patty, lettuce, cheese, burger, rice, pork, board, sweet, salt,
  corn, mushroom, pepper, water, lunchbox, rawPork,
  order: orderIcon,
  choice: choiceIcon,
  simmer: simmerIcon,
  boil: boilIcon,
  foodReady: foodReadyIcon,
  cookedPork: cookedPorkIcon,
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
  { type: 'kc_stir_egg', text: '炒鸡蛋', cat: 'act', icon: 'stir' },
  { type: 'kc_plate_egg', text: '盛出鸡蛋', cat: 'act', icon: 'plate' },
  { type: 'kc_add_tomato', text: '放西红柿', cat: 'act', icon: 'tomato' },
  { type: 'kc_stir_tomato', text: '炒西红柿', cat: 'act', icon: 'tomatoStir' },
  { type: 'kc_pour_back', text: '倒回鸡蛋', cat: 'act', icon: 'back' },
  { type: 'kc_mix', text: '混匀', cat: 'act', icon: 'mix' },
  { type: 'kc_serve', text: '装盘', cat: 'act', icon: 'serve' },
  { type: 'kc_add_bottom_bun', text: '放底面包', cat: 'act', icon: 'bread' },
  { type: 'kc_add_patty', text: '放肉饼', cat: 'act', icon: 'patty' },
  { type: 'kc_add_lettuce', text: '放生菜', cat: 'act', icon: 'lettuce' },
  { type: 'kc_add_cheese', text: '放芝士', cat: 'act', icon: 'cheese' },
  { type: 'kc_add_top_bun', text: '放顶面包', cat: 'act', icon: 'bread' },
  { type: 'kc_add_rice', text: '放米饭', cat: 'act', icon: 'rice' },
  { type: 'kc_stir_rice', text: '炒一下', cat: 'act', icon: 'stir' },
  { type: 'kc_add_corn', text: '放玉米', cat: 'act', icon: 'corn' },
  { type: 'kc_add_mushroom', text: '放蘑菇', cat: 'act', icon: 'mushroom' },
  { type: 'kc_add_pepper', text: '放青椒', cat: 'act', icon: 'pepper' },
  { type: 'kc_add_water', text: '加一勺水', cat: 'act', icon: 'water' },
  { type: 'kc_simmer_creative', text: '焖一下', cat: 'act', icon: 'simmer' },
  { type: 'kc_mix_creative', text: '拌匀', cat: 'act', icon: 'mix' },
  { type: 'kc_pack_box', text: '装进餐盒', cat: 'act', icon: 'lunchbox' },
  { type: 'kc_stir_creative', text: '炒一下', cat: 'act', icon: 'stir' },
  { type: 'kc_add_pork', text: '放猪肉', cat: 'act', icon: 'rawPork' },
  { type: 'kc_boil_pork', text: '煮一下', cat: 'act', icon: 'boil' },
  { type: 'kc_pork_to_board', text: '捞到砧板', cat: 'act', icon: 'board' },
  { type: 'kc_slice_pork', text: '切肉片', cat: 'act', icon: 'board' },
  { type: 'kc_add_pork_slices', text: '放肉片', cat: 'act', icon: 'pork' },
  { type: 'kc_stir_pork', text: '炒肉片', cat: 'act', icon: 'stir' },
  { type: 'kc_add_sugar', text: '加糖', cat: 'act', icon: 'sweet' },
  { type: 'kc_add_salt', text: '加盐', cat: 'act', icon: 'salt' },
];

const conditions = [
  { type: 'kc_egg_golden', text: '蛋变金黄色', cat: 'cond', icon: 'golden' },
  { type: 'kc_egg_burnt', text: '蛋炒焦了', cat: 'cond', icon: 'burnt' },
  { type: 'kc_tomato_soft', text: '西红柿变软', cat: 'cond', icon: 'soft' },
  { type: 'kc_pork_boiled', text: '肉煮好了', cat: 'cond', icon: 'cookedPork' },
  { type: 'kc_pork_curled', text: '肉片卷起', cat: 'cond', icon: 'pork' },
  { type: 'kc_order_sweet', text: '客人选甜口', cat: 'cond', icon: 'order' },
  { type: 'kc_all_food_ready', text: '锅里食材都熟了', cat: 'cond', icon: 'foodReady' },
];

const controls = [
  { type: 'kc_repeat_until', kind: 'until', text: '重复到', cat: 'ctrl', icon: 'repeat' },
  { type: 'kc_repeat_n', kind: 'repeat', text: '重复', cat: 'ctrl', icon: 'repeat' },
  { type: 'kc_if_else', kind: 'if', text: '如果', cat: 'ctrl', icon: 'choice' },
];

export const kitchenBlocks = [
  ...actions.map((block) => ({ ...block, kind: block.cat === 'start' ? 'start' : 'action' })),
  ...conditions.map((block) => ({ ...block, kind: 'condition' })),
  ...controls,
].map((block) => ({ ...block, key: block.type.slice(3), icon: kitchenArt[block.icon] }));
