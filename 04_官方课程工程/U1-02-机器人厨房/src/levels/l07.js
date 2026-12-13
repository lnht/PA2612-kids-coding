const requiredBoxes = 2;

import { effectiveUntil } from './evidence.js';

export const LEVEL = {
  id: 'l07', index: 7, requiredBoxes, title: '两份炒蛋餐盒', stars: 3,
  art: 'egg',
  requiredBlocks: '重复、重复到',
  scenarios: [{ id: 'lunchboxes', kind: 'lunchboxes' }],
  blocks: ['kc_start', 'kc_repeat_n', 'kc_pour_oil', 'kc_add_egg', 'kc_repeat_until', 'kc_egg_golden',
    'kc_stir_egg', 'kc_pack_box'],
  brief: { require: '一次运行，做完小份和大份两个炒蛋餐盒。', goal: '每份鸡蛋都炒到金黄，再装入自己的餐盒。' },
  design: {
    question: '一整份做法，怎样自动做两遍？',
    concept: {
      title: '嵌套循环 · 一个循环里还有一个循环',
      explanation: '外层「重复 2 次」管做几盒。内层「重复到」只管眼前的鸡蛋，看到金黄就停。装完第一盒，下一份会自动就位。',
      example: [{ type: 'kc_repeat_n', count: 2, body: ['kc_pour_oil', 'kc_add_egg',
        { type: 'kc_repeat_until', condition: 'kc_egg_golden', body: ['kc_stir_egg'] }, 'kc_pack_box'] }],
      caption: '装进餐盒在内层之外、外层之内。每一轮外层循环只装一盒。',
    },
    reference: ['「开始」下接「重复 2 次」，数字写 2。把准备、炒制和装盒都写在这个大循环里。',
      '大循环里先接「倒油」「打鸡蛋」。再接「重复到 蛋变金黄色」，内层只放「翻炒鸡蛋一次」。',
      '在内层下面接「装进餐盒」，让它仍留在大循环里。这样第一份装好才会开始下一份。',
      '运行一次，看右边两盒是否都完成。小份和大份的翻炒次数应该不同。'],
  },
  conditionStatus: { egg_golden: ['鸡蛋还没金黄', '鸡蛋变金黄了'] },
  judge({ facts, trace }) {
    if (facts.lunchboxes.length !== requiredBoxes) {
      return { ok: false, title: '两盒还没都装好', symptom: `现在完成了 ${facts.lunchboxes.length} 盒。让外层循环把整套做法自动做两遍。` };
    }
    const nested = trace.some((event, end) => {
      if (event.kind !== 'repeatEnd' || event.count !== 2) return false;
      const rounds = trace.slice(0, end).flatMap((step, position) =>
        step.kind === 'repeatIteration' && step.id === event.id ? [position] : []);
      if (rounds.length !== 2) return false;
      return rounds.every((start, i) => {
        const stop = rounds[i + 1] ?? end;
        const boxes = trace.slice(start, stop).flatMap((step, offset) =>
          step.kind === 'action' && step.ok && step.key === 'pack_box' && step.parents.some(({ id }) => id === event.id)
            ? [start + offset] : []);
        return boxes.length === 1 && Boolean(effectiveUntil(trace, 'egg_golden', 'stir_egg', start, boxes[0]));
      });
    });
    if (!nested) return { ok: false, title: '两盒做好了，再试试嵌套循环',
      symptom: '把「重复到」放进同一个「重复 2 次」里面，让每一轮都负责炒好并装进一盒。' };
    return { ok: true, title: '两份炒蛋餐盒都好了', text: '外层做了两遍，内层按每份鸡蛋的颜色分别停下。' };
  },
};
