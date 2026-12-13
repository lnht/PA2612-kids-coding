const minIngredients = 2;

import { actionId } from './evidence.js';

export const LEVEL = {
  id: 'l08', index: 8, minIngredients, title: '创意菜', stars: 3,
  art: 'mix',
  scenarios: [{ id: 'creative', kind: 'creative' }],
  blocks: ['kc_start', 'kc_pour_oil', 'kc_add_egg', 'kc_add_tomato', 'kc_add_pork_slices', 'kc_stir_creative', 'kc_serve',
    'kc_add_corn', 'kc_add_mushroom', 'kc_add_pepper', 'kc_add_water', 'kc_simmer_creative',
    'kc_mix_creative', 'kc_add_sugar', 'kc_add_salt', 'kc_repeat_n', 'kc_repeat_until', 'kc_all_food_ready',
    'kc_egg_golden', 'kc_tomato_soft', 'kc_pork_curled', 'kc_if_else', 'kc_order_sweet'],
  brief: {
    require: '鸡蛋、西红柿、熟肉片、玉米、青椒、蘑菇，选至少两样做一道菜。',
    goal: '把选好的食材炒熟或焖熟，装盘后给它起个名字。',
  },
  design: {
    question: '今天你想做一道什么菜？',
    recipePlanner: true,
    concept: {
      title: '两种加热方法 · 翻炒或焖',
      explanation: '「翻炒一次」直接加热锅里的食材。「焖一轮」也能让食材变熟，需要先加一勺水。用状态卡看哪样还没熟。',
      example: ['kc_add_water', { type: 'kc_repeat_until', condition: 'kc_all_food_ready', body: ['kc_simmer_creative'] }, 'kc_serve'],
      caption: '想焖菜，在循环前加水，循环内反复焖，全部熟了再装盘。',
    },
    reference: [
      '玉米炒蛋。倒油，放玉米和鸡蛋。用「重复到 锅里食材都熟了」包住「翻炒一次」，看玉米炒透、鸡蛋金黄后装盘。',
      '青椒焖蘑菇。倒油，放青椒和蘑菇，然后接「加一勺水」。用「重复到 锅里食材都熟了」包住「焖一轮」。',
      '你可以加糖或盐，再用「拌匀」改变成品。选中的至少两种食材都要熟。最后装盘并起菜名。',
    ],
  },
  conditionStatus: {
    all_food_ready: ['锅里的食材还没都熟', '锅里食材都熟了'],
    egg_golden: ['鸡蛋还没金黄', '鸡蛋变金黄了'],
    tomato_soft: ['西红柿还没变软', '西红柿变软了'],
    pork_curled: ['肉片还没卷起', '肉片卷起来了'],
    order_sweet: ['客人点的是咸口', '客人点的是甜口'],
  },
  judge({ facts, trace, dishName }) {
    const chosen = facts.ingredients.filter(({ present }) => present);
    if (chosen.length < minIngredients) {
      return { ok: false, title: '再选一样食材', symptom: chosen.length ? `你选了${chosen[0].label}。再选一种不同的食材一起做。`
        : '从台面上的六种食材里，挑至少两样下锅。' };
    }
    const unready = chosen.filter(({ ready }) => !ready).map(({ label }) => label);
    if (unready.length) {
      return { ok: false, title: '还有食材没熟', symptom: `${unready.join('、')}还没熟，看看锅边的食材状态。`,
        where: '看看何时装盘', blameId: actionId(trace, 'serve') };
    }
    if (!facts.served) return { ok: false, title: '还差最后一步', symptom: '食材都熟了，还在锅里。最后把菜装盘。' };
    if (facts.order) {
      const sweet = facts.order === 'sweet';
      const seasoning = sweet ? 'add_sugar' : 'add_salt';
      if (facts.seasonings.length !== 1 || facts.seasonings[0] !== seasoning) {
        return { ok: false, title: '再看看这张订单', symptom: sweet ? '甜口订单只加一次糖。' : '咸口订单只加一次盐。' };
      }
    }
    if (!dishName) return { needsName: true, title: '菜做好了，给它起个名字吧' };
    return { ok: true, dishName, title: '创意菜可以上桌了', text: '这道菜由你选食材、写程序，还起了一个自己的名字。' };
  },
};
