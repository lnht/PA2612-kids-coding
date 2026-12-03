/* 关卡层 · 第 4 关「西红柿炒蛋」
 * 这一层只放「内容」：任务文案、给哪些程序模块、步骤流、成功与失败的判据。
 * 换一关只需换这个文件，平台层与世界层不动。
 */

import { actionId, actionIndex, effectiveUntil } from './evidence.js';

export const LEVEL = {
  id: 'l04',
  index: 4,
  title: '西红柿炒蛋',
  stars: 2,
  art: 'tomato',
  scenarios: [{ id: 'tomato-egg' }],

  blocks: [
    'kc_start',
    'kc_pour_oil',
    'kc_add_egg',
    'kc_stir_egg',
    'kc_plate_egg',
    'kc_add_tomato',
    'kc_stir_tomato',
    'kc_pour_back',
    'kc_mix',
    'kc_serve',
    'kc_repeat_until',
    'kc_egg_golden',
    'kc_tomato_soft',
  ],

  brief: {
    require: '帮机器人做一盘西红柿炒蛋。',
    goal: '鸡蛋要金黄，西红柿要炒软。',
  },

  design: {
    question: '鸡蛋变金黄了，接下来呢？',
    prompt: '先选一个做法，和家长说说为什么。',
    choices: [
      { id: 'egg', correct: true, label: '先盛出鸡蛋', feedback: '这样鸡蛋就不会在锅里继续变老了。' },
      { id: 'tomato', label: '直接放西红柿', feedback: '西红柿还要炒一会儿。鸡蛋留在锅里会怎么样？' },
    ],
    reference: [
      '在「开始」后接「倒油」「打鸡蛋」。把「蛋变金黄色」放到第一组「重复到」的条件槽里，里面放「翻炒鸡蛋一次」。',
      '第一组循环外先接「盛出鸡蛋」，再接「放西红柿」。这样鸡蛋会放在旁边的盘子里等一会儿。',
      '接第二组「重复到」，条件是「西红柿变软」，里面只放「翻炒西红柿一次」。',
      '在第二组循环外依次接「倒回鸡蛋」「混匀」「装盘」。第一次运行就要走到最后的装盘。',
    ],
  },

  conditionStatus: {
    egg_golden: ['鸡蛋还没金黄', '鸡蛋变金黄了'],
    egg_burnt: ['鸡蛋还没焦', '鸡蛋炒焦了'],
    tomato_soft: ['西红柿还没软', '西红柿变软了'],
  },

  /** 成功判据 + 失败归因。返回 { ok, title, symptom, where, blameType, guide } */
  judge({ facts: w, trace }) {
    const lastId = (key) => actionId(trace, key);

    if (w.served && w.eggGolden && w.tomatoSoft && w.mixed) {
      const eggOnSide = actionIndex(trace, 'plate_egg');
      const tomatoInPan = actionIndex(trace, 'add_tomato', eggOnSide + 1);
      const eggBack = actionIndex(trace, 'pour_back', tomatoInPan + 1);
      const eggLoop = effectiveUntil(trace, 'egg_golden', 'stir_egg', 0, eggOnSide);
      const tomatoLoop = tomatoInPan >= 0 && effectiveUntil(trace, 'tomato_soft', 'stir_tomato', tomatoInPan + 1, eggBack);
      if (!eggLoop || !tomatoLoop) {
        const food = eggLoop ? '西红柿' : '鸡蛋';
        return { ok: false, title: '菜做好了，还差一段循环', symptom: `试着用「重复到」让机器人边炒边看${food}。`,
          blameId: lastId(eggLoop ? 'pour_back' : 'plate_egg'), where: `看看炒${food}的这段程序` };
      }
      return { ok: true, title: '可以上桌了', text: '鸡蛋嫩、西红柿软，两样都到位了。' };
    }

    const plateEgg = lastId('plate_egg');
    if (plateEgg && !w.eggGolden) {
      return {
        ok: false,
        title: '这盘不能吃',
        symptom: '鸡蛋还是稀的，你就把它盛出来了。',
        where: '鸡蛋在这一步盛得太早',
        blameId: plateEgg,
        guide: '鸡蛋要变成什么样，才算炒好了？',
      };
    }

    if (w.tomato === 'pan' && !w.tomatoSoft && w.egg === 'pan') {
      return {
        ok: false,
        title: '这盘不能吃',
        symptom: '西红柿还是硬的，你就把鸡蛋倒回去了。',
        where: '问题在这一步之前',
        blameType: 'pour_back',
        blameId: lastId('pour_back'),
        guide: '西红柿要怎么才算炒好？这一段和炒蛋那段有什么不一样？',
      };
    }

    if (w.egg === 'plated' && w.tomato === 'none') {
      return {
        ok: false,
        title: '这盘不能吃',
        symptom: '鸡蛋盛出来了，可西红柿一直没下锅。',
        where: '后面还缺一段',
        blameType: 'add_tomato',
        blameId: null,
        guide: '鸡蛋盛出来以后，锅里该放什么？',
      };
    }

    if (!w.mixed) {
      if (w.egg === 'none') {
        return {
          ok: false,
          title: '菜还没做完',
          symptom: w.oil ? '油下锅了，鸡蛋还没下锅。' : '锅里还没有食材。',
          guide: '看看你的计划，第一段要做什么？',
        };
      }
      if (w.tomato === 'none') {
        return {
          ok: false,
          title: '菜还没做完',
          symptom: '锅里还没有西红柿。',
          guide: '先看看鸡蛋怎么样了。什么时候可以准备下一样食材？',
        };
      }
      return {
        ok: false,
        title: '菜还没做完',
        symptom: '鸡蛋和西红柿还没混匀。',
        guide: '看看锅里和旁边的盘子。两样食材准备好了吗？',
      };
    }

    if (!w.served) {
      return {
        ok: false,
        title: '还差最后一步',
        symptom: '鸡蛋和西红柿混匀了，还在锅里。',
        where: '程序结尾',
        blameType: 'serve',
        blameId: lastId('serve'),
        guide: '做好的菜，最后要放到哪里？',
      };
    }

    return {
      ok: false,
      title: '这盘不能吃',
      symptom: '锅里的东西还不对。',
      where: '看看程序哪一段漏了',
      blameType: null,
      blameId: null,
      guide: '先炒鸡蛋、盛出来，再炒西红柿、倒回去，最后混匀装盘。',
    };
  },
};
