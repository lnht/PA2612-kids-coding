import { actionId } from './evidence.js';

const layers = ['bottom_bun', 'patty', 'lettuce', 'cheese', 'top_bun'];

export const LEVEL = {
  id: 'l01', index: 1, title: '汉堡包', stars: 1,
  art: 'burger',
  scenarios: [{ id: 'burger', kind: 'burger' }],
  blocks: ['kc_start', ...layers.map((layer) => 'kc_add_' + layer), 'kc_serve'],
  brief: { require: '帮机器人做一个五层汉堡。', goal: '照图从下往上叠，一层都别漏，最后装盘。' },
  design: {
    question: '机器人先放哪一层？',
    concept: { title: '顺序 · 从开始往下执行',
      explanation: '机器人从「开始」往下，一次做一个积木。交换两个积木，动作的先后和成品都会变。',
      example: ['kc_start', 'kc_add_bottom_bun', 'kc_add_patty'],
      caption: '先放底面包，肉饼才能叠在面包上。' },
    stack: layers,
    reference: ['在「开始」下接「放底面包」。照右侧图，从下往上找到下一层。', '依次接「放肉饼」「放生菜」「放芝士」「放顶面包」。', '在顶面包后接「装盘」。用「执行一步」核对每次放上去的是哪一层。'],
  },
  judge({ facts, trace }) {
    for (const [index, ingredient] of layers.entries()) {
      const actual = facts.stack[index];
      if (actual === ingredient) continue;
      return { ok: false, title: '看看汉堡的层次',
        symptom: actual ? `第 ${index + 1} 层放了${facts.stackLabels[index]}，看看图上这一层是什么。` : `汉堡叠到第 ${facts.stack.length} 层了，第 ${index + 1} 层还空着。`,
        where: '看看这一层', blameId: actual ? trace.filter((event) => event.kind === 'action' && event.ok && event.key.startsWith('add_'))[index]?.id : actionId(trace, 'serve') };
    }
    if (facts.stack.length > layers.length) return { ok: false, title: '汉堡多了一层', symptom: '数一数图上有几层，再数数你的汉堡。' };
    if (!facts.served) return { ok: false, title: '还差最后一步', symptom: '汉堡已经叠好了，还在台面上。' };
    return { ok: true, title: '汉堡可以上桌了', text: '五层顺序正确，汉堡已经装盘。' };
  },
};
