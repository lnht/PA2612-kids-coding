import { actionId, effectiveUntil } from './evidence.js';

export const LEVEL = {
  id: 'l06', index: 6, title: '甜咸订单', stars: 3,
  art: 'order',
  scenarios: [{ id: 'orders', kind: 'orders' }],
  resultScenarios: [{ id: 'sweet', label: '甜单' }, { id: 'salty', label: '咸单' }],
  brief: { require: '写一份程序招待两位口味不同的客人。', goal: '先把鸡蛋炒到金黄。甜口只加糖，咸口只加盐。两种订单都要试。' },
  blocks: ['kc_start', 'kc_pour_oil', 'kc_add_egg', 'kc_stir_egg', 'kc_repeat_until', 'kc_egg_golden', 'kc_if_else', 'kc_order_sweet', 'kc_add_sugar', 'kc_add_salt', 'kc_serve'],
  design: {
    question: '还没问客人，能先写好做法吗？',
    concept: {
      title: '如果／否则 · 两条路只走一条',
      explanation: '先给「如果」一个可以判断的条件。条件成立就做上面那条路，否则做下面那条路。两路做完都回到分支外。',
      example: [{ type: 'kc_if_else', condition: 'kc_order_sweet', body: ['kc_add_sugar'], otherwise: ['kc_add_salt'] }, 'kc_serve'],
      caption: '选甜口时只加糖，选咸口时只加盐。装盘放在两条路的外面。',
    },
    reference: ['先接「倒油」「打鸡蛋」。用「重复到 蛋变金黄色」包住「炒鸡蛋」，把鸡蛋炒好。',
      '把「如果／否则」接在循环外面，条件槽放「客人选甜口」。把「加糖」放在第一条路，把「加盐」放在第二条路。',
      '在整个分支之后接「装盘」。运行到分支再选客人口味，观察这一单实际走了哪条路。保持程序相同，再试另一种口味。'],
  },
  conditionStatus: { egg_golden: ['鸡蛋还没金黄', '鸡蛋变金黄了'], order_sweet: ['客人点了咸口', '客人点了甜口'] },
  judge({ facts, trace, scenarioResults }) {
    const sweet = facts.order === 'sweet';
    const seasoning = sweet ? 'add_sugar' : 'add_salt';
    const name = sweet ? '甜' : '咸';
    const other = sweet ? 'salty' : 'sweet';
    if (!facts.order) return { ok: false, title: '还没问客人的口味', symptom: '接上「如果／否则」，让机器人运行到判断时再问客人。' };
    const firstBranch = trace.findIndex((event) => event.kind === 'if' && event.key === 'order_sweet');
    if (!facts.eggGolden || !effectiveUntil(trace, 'egg_golden', 'stir_egg', 0, firstBranch)) {
      return { ok: false, title: '先把鸡蛋炒到金黄', symptom: '在分支前用「重复到 蛋变金黄色」炒好鸡蛋，再问客人口味。' };
    }
    if (facts.seasonings.length !== 1 || facts.seasonings[0] !== seasoning) {
      return { ok: false, title: '这份口味和订单不一样', symptom: `客人选了${name}口，这一单只加${sweet ? '糖' : '盐'}。`,
        blameId: actionId(trace, sweet ? 'add_salt' : 'add_sugar') ?? actionId(trace, seasoning), where: '看看走到的调味模块' };
    }
    if (!facts.served) return { ok: false, title: '还差最后一步', symptom: '已经调好味了，最后要装盘。' };
    const act = trace.find((event) => event.kind === 'action' && event.key === seasoning && event.ok);
    const decision = trace.find((event) => event.kind === 'if' && event.key === 'order_sweet' && event.pass === sweet &&
      act?.parents.some(({ id, branch }) => id === event.id && branch === sweet));
    if (!decision) {
      return { ok: false, title: '口味做对了，再看看分支', symptom: '把调味模块放到「如果／否则」对应的那一条路里。',
        blameId: act?.id, where: '看看调味模块的位置' };
    }
    const record = { id: facts.order, detail: '已正确装盘', ifId: decision.id };
    if (!scenarioResults[other]) return { next: true, record, title: `${name}单成功了`,
      symptom: `不用改程序，再跑一次，试试${sweet ? '咸' : '甜'}口。` };
    if (scenarioResults[other].ifId !== decision.id) {
      return { ok: false, title: '再看看两条路放在哪里', symptom: '让同一块「如果／否则」的两条路分别处理甜和咸。' };
    }
    return { ok: true, record, title: '两份订单都做好了', text: '同一份程序，每次只走了符合口味的那一条路。' };
  },
};
