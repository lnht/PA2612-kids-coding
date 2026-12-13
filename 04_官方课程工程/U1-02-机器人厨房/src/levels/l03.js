import { actionIndex, effectiveUntil } from './evidence.js';

export const LEVEL = {
  id: 'l03', index: 3, title: '炒鸡蛋', stars: 2,
  art: 'egg',
  requiredBlocks: '重复到',
  scenarios: [
    { id: 'small', label: '小份', kind: 'egg', portion: 'small' },
    { id: 'large', label: '大份', kind: 'egg', portion: 'large' },
  ],
  blocks: ['kc_start', 'kc_pour_oil', 'kc_add_egg', 'kc_stir_egg', 'kc_repeat_until', 'kc_egg_golden', 'kc_serve'],
  brief: { require: '用同一份程序，炒好小份和大份鸡蛋。', goal: '每份都炒到金黄，再装盘。点一次运行，厨房会用同一个程序检查两份。' },
  design: {
    question: '鸡蛋多一点，还能数同样的次数吗？',
    concept: { title: '重复到 · 看状态决定何时停',
      explanation: '每一轮先检查条件。没到就执行里面的动作并再看一次，到了就跳到循环后面。',
      example: [{ type: 'kc_repeat_until', condition: 'kc_egg_golden', body: ['kc_stir_egg'] }, 'kc_serve'],
      caption: '六边形里是停止条件，里面只放翻炒动作。装盘写在外面。' },
    reference: ['在「开始」下接「倒油」「打鸡蛋」。', '接上「重复到」，六边形放「蛋变金黄色」，里面放「翻炒鸡蛋一次」。条件没满足就再翻炒一次。', '在整个循环下面接「装盘」。用同一份程序炒好后，厨房会自动用这份程序检查另一种分量。'],
  },
  conditionStatus: { egg_golden: ['鸡蛋还没金黄', '鸡蛋变金黄了'] },
  judge({ facts, trace }) {
    if (!facts.eggGolden) return { ok: false, title: '鸡蛋还没炒到金黄', symptom: '看看锅里的颜色，鸡蛋该什么时候停？' };
    const serve = actionIndex(trace, 'serve');
    if (!facts.served || serve < 0) return { ok: false, title: '还差最后一步', symptom: '鸡蛋已经金黄了，还在锅里。' };
    if (!effectiveUntil(trace, 'egg_golden', 'stir_egg', 0, serve)) {
      return { ok: false, title: '鸡蛋做好了，再试试边炒边看', symptom: '要在鸡蛋还没变金黄时进入「重复到」，让机器人在循环里炒到金黄。',
        blameId: trace.find((event) => event.kind === 'until')?.id, where: '看看条件循环' };
    }
    const count = trace.filter((event) => event.kind === 'action' && event.key === 'stir_egg' && event.ok).length;
    return { ok: true, detail: `翻炒 ${count} 次`, title: '鸡蛋炒好了', text: '鸡蛋炒到金黄，再装盘。' };
  },
};
