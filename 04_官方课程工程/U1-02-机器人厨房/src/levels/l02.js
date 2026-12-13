const requiredStirs = 8;

export const LEVEL = {
  id: 'l02', index: 2, requiredStirs, title: '蛋炒饭', stars: 1,
  art: 'rice',
  requiredBlocks: '重复',
  scenarios: [{ id: 'rice', kind: 'rice' }],
  blocks: ['kc_start', 'kc_pour_oil', 'kc_add_rice', 'kc_add_egg', 'kc_stir_rice', 'kc_repeat_n', 'kc_serve'],
  brief: { require: '用「重复」程序积木做一盘蛋炒饭。', goal: '米饭和鸡蛋都下锅后，翻炒 8 下，再装盘。' },
  design: {
    question: '同一个动作要做很多次，怎么写？',
    concept: { title: '重复 N 次 · 用数字控制次数',
      explanation: '把想重复的动作放到里面，在数字槽里填次数。外面的动作只在轮次做完后执行一次。',
      example: [{ type: 'kc_repeat_n', count: 8, body: ['kc_stir_rice'] }, 'kc_serve'],
      caption: '翻炒写在循环里。装盘接在循环之后，只做一次。' },
    reference: ['在「开始」下接「倒油」，再放米饭和鸡蛋。米饭和鸡蛋谁先下锅都可以。', '接上「重复」，白色数字槽填 8。把一个「翻炒一次」放进里面。', '把「装盘」接在循环下面。试跑时看锅边计数，应该刚好翻炒 8 下。'],
  },
  judge({ facts, trace }) {
    if (!facts.rice || facts.egg === 'none') return { ok: false, title: '食材还没齐', symptom: '米饭和鸡蛋都要下锅。' };
    if (facts.riceStirs !== requiredStirs) return { ok: false, title: '看看翻炒次数',
      symptom: facts.riceStirs < requiredStirs ? `已经炒了 ${facts.riceStirs} 下，还差 ${requiredStirs - facts.riceStirs} 下。` : `炒了 ${facts.riceStirs} 下，任务要求正好 8 下。` };
    if (!facts.served) return { ok: false, title: '还差最后一步', symptom: '炒饭还在锅里，把它装盘吧。' };
    const stirs = trace.filter((event) => event.kind === 'action' && event.key === 'stir_rice' && event.ok);
    const counted = trace.some((event) => event.kind === 'repeatEnd' && event.count === requiredStirs &&
      stirs.length === requiredStirs && stirs.every((stir) => stir.parents.some(({ id }) => id === event.id)));
    if (!counted) return { ok: false, title: '炒饭做好了，再试试循环', symptom: '用同一块「重复 8 次」帮你炒完这 8 下，每轮炒一下。',
      where: '看看翻炒动作', blameId: stirs[0]?.id };
    return { ok: true, title: '蛋炒饭可以上桌了', text: '「重复」积木帮你正好翻炒了 8 下。' };
  },
};
