import { actionIndex, actionId, effectiveUntil } from './evidence.js';

export const LEVEL = {
  id: 'l05', index: 5, title: '回锅肉', stars: 3,
  art: 'pork',
  requiredBlocks: '两段「重复到」',
  scenarios: [{ id: 'pork-recipe', kind: 'pork-recipe' }],
  blocks: ['kc_start', 'kc_add_pork', 'kc_boil_pork', 'kc_pork_to_board', 'kc_slice_pork', 'kc_pour_oil',
    'kc_add_pork_slices', 'kc_stir_pork', 'kc_repeat_until', 'kc_pork_boiled', 'kc_pork_curled', 'kc_serve'],
  brief: { require: '从一块生肉做成一盘回锅肉。', goal: '煮好后捞出切片，再回锅炒到卷起并装盘。' },
  design: {
    question: '同一份食材要去哪几个地方？',
    concept: {
      title: '工序顺序 · 从锅到砧板',
      explanation: '煮是一轮轮做的，捞和切各做一次。把「捞到砧板」和「切肉片」接在循环外，煮好后才换地方。',
      example: ['kc_add_pork', { type: 'kc_repeat_until', condition: 'kc_pork_boiled', body: ['kc_boil_pork'] }, 'kc_pork_to_board', 'kc_slice_pork'],
      caption: '循环内只煮。循环结束后，按顺序捞出和切片。',
    },
    reference: ['在「开始」后接「放猪肉」。放入第一组「重复到」，条件槽放「肉煮好了」，里面只放「煮一轮」。',
      '在第一组循环的外面依次接「捞到砧板」「切肉片」「倒油」「放肉片」。肉片要回到锅里，才开始第二段。',
      '放第二组「重复到」。条件放「肉片卷起」，里面放「翻炒肉片一次」。在第二组循环外接「装盘」。',
      '试跑时观察整块肉的去向。如果提示不能切，就往前看肉有没有煮好、有没有捞到砧板。'],
  },
  conditionStatus: { pork_boiled: ['肉还需要煮', '肉煮好了'], pork_curled: ['肉片还没卷起', '肉片卷起来了'] },
  judge({ facts, trace }) {
    const board = actionIndex(trace, 'pork_to_board');
    const slices = actionIndex(trace, 'add_pork_slices');
    const serve = actionIndex(trace, 'serve');
    if (!facts.meatPresent) return { ok: false, title: '回锅肉还没做完', symptom: '肉煮好、捞出切片后，要把肉片放回锅里继续炒。' };
    if (!facts.meatCurled) return { ok: false, title: '肉片还没卷起', symptom: '把肉片炒到卷起，再装盘。', blameId: actionId(trace, 'serve'), where: '看看装盘的时机' };
    if (!facts.served) return { ok: false, title: '还差最后一步', symptom: '肉片已经卷起，最后把它装盘。' };
    if (board < 0 || !effectiveUntil(trace, 'pork_boiled', 'boil_pork', 0, board)) {
      return { ok: false, title: '菜做好了，再看看煮肉这段', symptom: '捞出之前，用「重复到 肉煮好了」来决定什么时候停止煮肉。',
        blameId: actionId(trace, 'pork_to_board'), where: '看看煮和捞的顺序' };
    }
    if (!effectiveUntil(trace, 'pork_curled', 'stir_pork', slices + 1, serve)) {
      return { ok: false, title: '菜做好了，再看看炒肉这段', symptom: '回锅后，用「重复到 肉片卷起」来决定什么时候停止翻炒。',
        blameId: actionId(trace, 'serve'), where: '看看炒和装盘的顺序' };
    }
    return { ok: true, title: '回锅肉可以上桌了', text: '你煮好整块肉，切片回锅后又炒到卷起，最后装了盘。' };
  },
};
