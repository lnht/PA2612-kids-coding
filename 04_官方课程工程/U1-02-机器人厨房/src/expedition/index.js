import { NO_ACTION, NO_ACTION_LABEL, NO_ACTION_MESSAGE } from '../../../../02_产品平台与工具/平台基础框架/积木引擎/no-action.js';
import { chapters, cookName } from './content.js';
import { stations } from './stations.js';
import { kitchenArt } from '../kitchen-blocks.js';

const controls = ['kc_start', 'kc_repeat_n', 'kc_repeat_until', 'kc_if_else'];
const key = (id, name) => `trip_${id}_${name}`;

export const expeditionBlocks = [];
export const expeditionLevels = chapters.map((chapter, i) => {
  const index = i + 9;
  const id = 'l' + String(index).padStart(2, '0');
  const station = stations[id];
  const dishName = chapter.dish.split(' · ')[0];
  const scenarios = station.cases.map(([caseId, label, configuration]) => ({
    id: caseId, label, kind: 'expedition', stationId: id, configuration,
  }));
  const actions = Object.entries(station.actions).map(([name, [text]]) => {
    const type = key(id, name);
    return { type, key: type, text, kind: 'action', cat: 'act', icon: kitchenArt.stir };
  });
  // Blockly registers globally. Action keys and condition keys can have the same name.
  const conditions = Object.entries(station.conditions).map(([name, [text]]) => {
    const type = key(id, 'is_' + name);
    return { type, key: type, text, kind: 'condition', cat: 'cond', icon: kitchenArt.order };
  });
  expeditionBlocks.push(...actions, ...conditions);
  return {
    id, index, stars: 3, title: chapter.title, art: 'mix', chapter, dishName,
    legacyBlocks: (station.legacyActions ?? []).map((name) => key(id, name)),
    blocks: [...controls, ...actions.map(({ type }) => type), ...conditions.map(({ type }) => type)],
    brief: { require: `第${'一二三四五六七八九十'[i]}站，${cookName}来到${chapter.country}，学习制作${dishName}。`, goal: chapter.goal },
    scenarios,
    starter: station.starter?.map((name) => key(id, name)),
    choices: station.choices, requiredBlocks: station.requiredBlocks,
    conditionStatus: Object.fromEntries(conditions.map(({ key, text }) => [key, [`还没有：${text}`, `是：${text}`]])),
    judge({ facts, trace, dishName }) {
      if (!station.done(facts)) return unfinishedMeal(id, station, facts, trace);
      if (!station.evidence(trace, facts.config)) return {
        ok: false, title: '菜做好了，再让程序自己判断', symptom: station.ruleHint,
      };
      if (station.needsName && !dishName) return { needsName: true, title: '给你的参赛作品起个名字吧' };
      return {
        ok: true, dishName, title: station.needsName ? '招牌芝士面包上桌了！' : '在美食护照上盖一枚章！',
        text: station.needsName ? chapter.next : chapter.stamp + ' ' + chapter.next,
      };
    },
  };
});

export function guideLabel(id, kind, name) {
  if (kind === 'action' && name === NO_ACTION) return NO_ACTION_LABEL;
  const station = stations[id];
  return (kind === 'action' ? station.actions : station.conditions)[name][0];
}

export function createExpedition(scenario, choices) {
  const station = stations[scenario.stationId];
  return {
    kind: 'expedition', id: scenario.stationId, config: scenario.configuration, served: [],
    choices: { ...choices }, ...station.start(scenario.configuration),
  };
}

export function expeditionAction(w, blockKey) {
  const name = blockKey.slice(key(w.id, '').length);
  const station = stations[w.id];
  if (station.legacyActions?.includes(name)) return { state: w, ok: true, message: NO_ACTION_MESSAGE, noMotion: true };
  const action = station.actions[name];
  if (!action) return { state: w, ok: false, message: '这个动作在这间厨房不能执行。' };
  const input = station.customer?.action === name && askCustomer(station.customer, w);
  if (input) return { state: w, input };
  const state = JSON.parse(JSON.stringify(w));
  const result = action[1](state);
  return {
    state, ok: !result?.error, message: result?.error ?? result?.message ?? action[0],
    guide: result?.guide, overrun: result?.overrun,
  };
}

function stopGuide(id, condition) {
  return condition ? `用「重复到」，把条件设成「${guideLabel(id, 'condition', condition)}」。` : '';
}

function unfinishedMeal(id, station, facts, trace) {
  const verdict = { ok: false, title: '还有菜没做完', symptom: '看厨房面板：哪些已上桌？哪些还要接着做？' };
  const goal = station.servings;
  if (!goal) return verdict;
  const target = goal.target(facts);
  const served = facts.served.length;
  const symptom = `已经上桌 ${served} ${goal.unit}，这次要做 ${target} ${goal.unit}。`;
  const guide = stopGuide(id, goal.stopCondition);
  const last = trace.at(-1);
  const deliveries = trace.filter((event) => event.kind === 'action' && event.ok && event.key === key(id, goal.delivery));
  // When all deliveries came from the final counted loop, point to that loop for a check.
  if (last?.kind === 'repeatEnd' && deliveries.length === last.count && deliveries.length === served
      && deliveries.every((event) => event.parents.some((parent) => parent.id === last.id))) {
    return { ...verdict, symptom, where: '这层循环', blameId: last.id,
      guide: guide || `检查「重复 ${last.count} 次」够不够。把做一${goal.unit}的步骤放在循环里，做到 ${target} ${goal.unit}。` };
  }
  return { ...verdict, symptom, guide: station.unfinished?.(facts) || guide || station.ruleHint };
}

export function loopOverrunHint(id, result, trace) {
  if (!result.overrun) return {};
  const { after, stopCondition } = result.overrun;
  const completed = trace.findLastIndex((entry) => entry.kind === 'action' && entry.ok && entry.key === key(id, after));
  const completedParents = trace[completed]?.parents ?? [];
  const failedParents = trace.at(-1).parents;
  // Attribute the failure to a counted loop only if it did the action and then began a fresh iteration.
  const restarted = trace.slice(completed + 1, -1).filter((entry) => entry.kind === 'repeatIteration'
    && failedParents.some((parent) => parent.id === entry.id));
  const repeat = restarted.find((entry) => entry.count > 1 && completedParents.some((parent) => parent.id === entry.id));

  const stop = stopGuide(id, stopCondition);
  if (!repeat) return { guide: stop || '检查订单做完后，程序为什么还要再开做一份。' };
  if (restarted.some((entry) => entry.id !== repeat.id)) {
    return { title: '循环多跑了一次', guide: `看看内外两层「重复」合起来会执行几次。${stop || ''}` };
  }
  return {
    title: '循环多跑了一次',
    where: '这层循环',
    blameId: repeat.id,
    guide: `这层循环已经跑到第 ${repeat.count} 次。${stop || `把它改成「重复 ${repeat.count - 1} 次」。`}`,
  };
}

export function expeditionCondition(w, blockKey) {
  const name = blockKey.slice(key(w.id, 'is_').length);
  const station = stations[w.id];
  const input = station.customer?.condition === name && askCustomer(station.customer, w);
  if (input) return { input };
  return Boolean(station.conditions[name]?.[1](w));
}

function askCustomer(customer, w) {
  if (w.customerOrder || w.served.length >= w.config.orderCount || (customer.ready && !customer.ready(w))) return null;
  return {
    id: 'customerOrder',
    question: `第 ${w.served.length + 1} 位顾客：${customer.question}`,
    description: '轮到你扮演顾客了。任选一种，机器人会接着做你的订单。',
    options: customer.options.map((option) => ({ value: option, label: option })),
  };
}

export function expeditionInput(w, id, value) {
  const customer = stations[w.id].customer;
  if (id !== 'customerOrder' || !customer?.options.includes(value)) return w;
  return { ...w, customerOrder: customer.decode ? customer.decode(value) : value };
}

export function expeditionStageStatus(w) {
  const station = stations[w.id];
  const items = station.stageStatus?.(w) ?? [];
  const quota = station.stageQuota ?? station.servings;
  const target = quota?.target(w);
  if (target > 1) {
    items.push({ id: 'servings', symbol: 'servings', label: '已出餐',
      value: [{ current: w.served.length }, ` / ${target} ${quota.unit}`], complete: w.served.length === target });
  }
  return items;
}

export function cleanChoices(level, input) {
  return Object.fromEntries((level.choices ?? [])
    .filter(([id, , values]) => values.includes(input?.[id]))
    .map(([id]) => [id, input[id]]));
}
