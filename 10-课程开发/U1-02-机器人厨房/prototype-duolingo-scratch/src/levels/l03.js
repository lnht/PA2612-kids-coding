import { actionIndex, effectiveUntil } from './evidence.js';

export const LEVEL = {
  id: 'l03', index: 3, title: '炒鸡蛋', stars: 2,
  art: 'egg',
  scenarios: [
    { id: 'small', label: '小份', kind: 'egg', portion: 'small' },
    { id: 'large', label: '大份', kind: 'egg', portion: 'large' },
  ],
  blocks: ['kc_start', 'kc_pour_oil', 'kc_add_egg', 'kc_stir_egg', 'kc_repeat_until', 'kc_egg_golden', 'kc_serve'],
  brief: { require: '用同一份程序，炒好小份和大份鸡蛋。', goal: '每份都炒到金黄，再装盘。两份都试过才算完成。' },
  design: {
    question: '鸡蛋多一点，还能数同样的次数吗？',
    concept: { title: '重复到 · 看状态决定何时停',
      explanation: '每一轮先检查条件。没到就执行里面的动作并再看一次，到了就跳到循环后面。',
      example: [{ type: 'kc_repeat_until', condition: 'kc_egg_golden', body: ['kc_stir_egg'] }, 'kc_serve'],
      caption: '六边形里是停止条件，里面只放翻炒动作。装盘写在外面。' },
    reference: ['在「开始」下接「倒油」「打鸡蛋」。', '接上「重复到」，六边形放「蛋变金黄色」，里面放「炒鸡蛋」。条件没满足就再炒一下。', '在整个循环下面接「装盘」。用同一份程序先试小份，再切换大份试跑，看两份的翻炒次数。'],
  },
  conditionStatus: { egg_golden: ['鸡蛋还没金黄', '鸡蛋变金黄了'] },
  resultScenarios: [{ id: 'small', label: '小份' }, { id: 'large', label: '大份' }],
  judge({ facts, trace, scenarioId, scenarioResults }) {
    if (!facts.eggGolden) return { ok: false, title: '鸡蛋还没炒到金黄', symptom: '看看锅里的颜色，鸡蛋该什么时候停？' };
    const serve = actionIndex(trace, 'serve');
    if (!facts.served || serve < 0) return { ok: false, title: '还差最后一步', symptom: '鸡蛋已经金黄了，还在锅里。' };
    if (!effectiveUntil(trace, 'egg_golden', 'stir_egg', 0, serve)) {
      return { ok: false, title: '鸡蛋做好了，再试试边炒边看', symptom: '要在鸡蛋还没变金黄时进入「重复到」，让机器人在循环里炒到金黄。',
        blameId: trace.find((event) => event.kind === 'until')?.id, where: '看看条件循环' };
    }
    const count = trace.filter((event) => event.kind === 'action' && event.key === 'stir_egg' && event.ok).length;
    const other = scenarioId === 'small' ? 'large' : 'small';
    const record = { id: scenarioId, detail: `翻炒 ${count} 下` };
    const name = scenarioId === 'small' ? '小份' : '大份';
    const next = scenarioId === 'small' ? '大份' : '小份';
    if (!scenarioResults[other]) return { next: true, record, title: `${name}成功了`, symptom: `这次炒了 ${count} 下。用这份程序再试${next}。` };
    return { ok: true, record, title: '两份鸡蛋都炒好了', text: '同一份程序看颜色停，两份都炒到金黄并装盘。' };
  },
};
