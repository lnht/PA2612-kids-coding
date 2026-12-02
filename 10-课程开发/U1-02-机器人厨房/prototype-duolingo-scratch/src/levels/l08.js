import { actionId } from './evidence.js';

export const LEVEL = {
  id: 'l08', index: 8, title: '创意菜', stars: 3,
  art: 'mix',
  scenarios: [{ id: 'creative', kind: 'creative' }],
  blocks: ['kc_start', 'kc_pour_oil', 'kc_add_egg', 'kc_add_tomato', 'kc_add_pork_slices', 'kc_stir_creative', 'kc_serve',
    'kc_add_corn', 'kc_add_mushroom', 'kc_add_pepper', 'kc_add_water', 'kc_simmer_creative',
    'kc_mix_creative', 'kc_add_sugar', 'kc_add_salt', 'kc_repeat_n', 'kc_repeat_until', 'kc_all_food_ready'],
  brief: {
    require: '鸡蛋、西红柿、熟肉片、玉米、青椒、蘑菇，选至少两样做一道菜。',
    goal: '把选好的食材炒熟或焖熟，装盘后给它起个名字。',
  },
  design: {
    question: '今天你想做一道什么菜？',
    concept: {
      title: '两种加热方法 · 翻炒或焖',
      explanation: '「炒一下」直接加热锅里的食材。「焖一下」也能让食材变熟，需要先加一勺水。用状态卡看哪样还没熟。',
      example: ['kc_add_water', { type: 'kc_repeat_until', condition: 'kc_all_food_ready', body: ['kc_simmer_creative'] }, 'kc_serve'],
      caption: '想焖菜，在循环前加水，循环内反复焖，全部熟了再装盘。',
    },
    reference: [
      '玉米炒蛋。倒油，放玉米和鸡蛋。用「重复到 锅里食材都熟了」包住「炒一下」，看玉米炒透、鸡蛋金黄后装盘。',
      '蘑菇焖肉片。倒油，放蘑菇和肉片，然后接「加一勺水」。用「重复到 锅里食材都熟了」包住「焖一下」。',
      '你可以加糖或盐，再用「拌匀」改变成品。选中的至少两种食材都要熟。最后装盘并起菜名。',
    ],
  },
  conditionStatus: { all_food_ready: ['锅里的食材还没全部炒好', '锅里食材都熟了'] },
  judge({ facts, trace, dishName }) {
    const chosen = facts.ingredients.filter(({ present }) => present);
    if (chosen.length < 2) {
      return { ok: false, title: '再选一样食材', symptom: chosen.length ? `你选了${chosen[0].label}。再选一种不同的食材一起做。`
        : '从台面上的六种食材里，挑至少两样下锅。' };
    }
    const unready = chosen.filter(({ ready }) => !ready).map(({ label }) => label);
    if (unready.length) {
      return { ok: false, title: '还有食材没熟', symptom: `${unready.join('、')}还没熟，看看锅边的食材状态。`,
        where: '看看何时装盘', blameId: actionId(trace, 'serve') };
    }
    if (!facts.served) return { ok: false, title: '还差最后一步', symptom: '食材都熟了，还在锅里。最后把菜装盘。' };
    if (!dishName) return { needsName: true, title: '菜做好了，给它起个名字吧' };
    return { ok: true, dishName, title: '创意菜可以上桌了', text: '这道菜由你选食材、写程序，还起了一个自己的名字。' };
  },
};
