const GOLDEN_MIN = 55;
const GOLDEN_MAX = 105;
const SOFT_MIN = 50;
const BOIL_MIN = 3;
const CURL_MIN = 4;
const vegetables = {
  corn: { label: '玉米', done: '已炒透', heat: 3 },
  mushroom: { label: '蘑菇', done: '已变软', heat: 4 },
  pepper: { label: '青椒', done: '已变软', heat: 3 },
};
const CURL_MAX = 6;
const stackActions = {
  add_bottom_bun: 'bottom_bun', add_patty: 'patty', add_lettuce: 'lettuce',
  add_cheese: 'cheese', add_top_bun: 'top_bun',
};

export const ingredientNames = {
  bottom_bun: '底面包', patty: '肉饼', lettuce: '生菜', cheese: '芝士', top_bun: '顶面包',
};

function eggRange(world) {
  if (world.portion === 'small') return [50, 65];
  if (world.portion === 'large') return [70, 85];
  return [GOLDEN_MIN, GOLDEN_MAX];
}

function golden(w) {
  const [min, max] = eggRange(w);
  return w.egg !== 'none' && w.eggCook >= min && w.eggCook <= max;
}

function porkCurled(w) {
  return w.porkStirs >= CURL_MIN && w.porkStirs <= CURL_MAX;
}

function creativeIngredients(w) {
  return [
    { label: '鸡蛋', present: w.egg === 'pan', ready: golden(w), waiting: w.eggBurnt ? '炒焦了' : '还没金黄', done: '已金黄' },
    { label: '西红柿', present: w.tomato === 'pan', ready: w.tomatoCook >= SOFT_MIN, waiting: '还没变软', done: '已变软' },
    { label: '肉片', present: w.pork === 'pan_sliced', ready: porkCurled(w), waiting: w.porkStirs > CURL_MAX ? '炒过头' : '还没卷起', done: '已卷起' },
    ...Object.entries(vegetables).map(([key, { label, heat, done }]) => ({
      key, label, present: Object.hasOwn(w.extras, key), ready: w.extras[key] >= heat, waiting: '还没熟', done,
    })),
  ];
}

export function createWorld(scenario = {}) {
  return {
    kind: scenario.kind ?? 'tomato-egg',
    portion: scenario.kind === 'lunchboxes' ? 'small' : scenario.portion ?? null,
    stack: [],
    rice: false,
    riceStirs: 0,
    pork: scenario.kind === 'pork-recipe' ? 'tray_raw' : scenario.kind === 'creative' ? 'tray_sliced' : null,
    porkBoil: 0,
    porkStirs: 0,
    order: null,
    seasonings: [],
    lunchboxes: [],
    extras: {},
    water: false,
    oil: false,
    egg: 'none',
    eggCook: 0,
    eggBurnt: false,
    tomato: 'none',
    tomatoCook: 0,
    mixed: false,
    served: false,
    mood: 'idle',
    lastAct: '',
    log: [],
  };
}

function say(w, msg) {
  w.log.push(msg);
  if (w.log.length > 12) w.log.shift();
}

function shine(w, act) {
  w.mood = act;
  w.lastAct = act;
}

/* 动作：返回 { ok, message }。ok=false 表示这一步做不下去，执行就此中断。 */
function changeWorld(w, type) {
  if (w.served) return { ok: false, message: '菜已经装盘了，锅里这道菜做完了。' };
  const ingredient = stackActions[type];
  if (ingredient) {
    w.stack.push(ingredient);
    shine(w, 'pour');
    say(w, '放上了' + ingredientNames[ingredient]);
    return { ok: true };
  }
  switch (type) {
    case 'add_rice':
      if (!w.oil) return { ok: false, message: '锅里还没倒油。' };
      if (w.rice) return { ok: false, message: '米饭已经在锅里了。' };
      w.rice = true;
      shine(w, 'pour');
      say(w, '米饭下锅了');
      return { ok: true };

    case 'stir_rice':
      if (!w.rice || w.egg !== 'pan') return { ok: false, message: '米饭和鸡蛋都下锅以后，再一起炒。' };
      w.riceStirs++;
      shine(w, 'stir');
      say(w, `翻炒了 ${w.riceStirs} 下`);
      return { ok: true };

    case 'add_pork':
      if (w.pork !== 'tray_raw') return { ok: false, message: '台面上没有待煮的猪肉。' };
      w.pork = 'pan_raw';
      shine(w, 'pour');
      say(w, '整块猪肉放进锅里了');
      return { ok: true };

    case 'boil_pork':
      if (w.pork !== 'pan_raw') return { ok: false, message: '先把生肉放进锅里，再煮。' };
      w.porkBoil++;
      if (w.porkBoil >= BOIL_MIN) w.pork = 'pan_boiled';
      shine(w, 'stir');
      say(w, w.pork === 'pan_boiled' ? '肉已经煮好了' : '锅里的肉还需要再煮');
      return { ok: true };

    case 'pork_to_board':
      if (w.pork !== 'pan_boiled') return { ok: false, message: w.pork === 'pan_raw' ? '肉还没煮好，现在捞太早。' : '锅里没有煮好的肉可以捞。' };
      w.pork = 'board_boiled';
      shine(w, 'plate');
      say(w, '煮好的肉放到砧板上了');
      return { ok: true };

    case 'slice_pork':
      if (w.pork !== 'board_boiled') return { ok: false, message: '肉还没在砧板上，先把煮好的肉捞出来。' };
      w.pork = 'board_sliced';
      shine(w, 'stir');
      say(w, '砧板上的肉已经切成片了');
      return { ok: true };

    case 'add_pork_slices':
      if (!w.oil) return { ok: false, message: '锅里还没倒油。' };
      if (!['tray_sliced', 'board_sliced'].includes(w.pork)) return { ok: false, message: '台面上没有待炒的肉片。' };
      w.pork = 'pan_sliced';
      shine(w, 'pour');
      say(w, '肉片下锅了，还是平的');
      return { ok: true };

    case 'stir_pork':
      if (w.pork !== 'pan_sliced') return { ok: false, message: '锅里还没有肉片。' };
      w.porkStirs++;
      shine(w, 'stir');
      if (w.porkStirs > CURL_MAX) {
        shine(w, 'shock');
        return { ok: false, message: '肉片已经卷起来过，再炒就过头了。' };
      }
      say(w, porkCurled(w) ? '肉片卷起来了' : '肉片还没有卷起来');
      return { ok: true };

    case 'stir_creative': {
      const actions = [
        w.egg === 'pan' && 'stir_egg',
        w.tomato === 'pan' && 'stir_tomato',
        w.pork === 'pan_sliced' && 'stir_pork',
      ].filter(Boolean);
      const extraKeys = Object.keys(w.extras);
      if (!actions.length && !extraKeys.length) return { ok: false, message: '锅里还没有食材，先选一些放进去。' };
      for (const key of extraKeys) w.extras[key] = Math.min(vegetables[key].heat, w.extras[key] + 1);
      const results = actions.map((action) => changeWorld(w, action));
      const stopped = results.find((result) => !result.ok);
      if (stopped) {
        shine(w, 'shock');
        return stopped;
      }
      shine(w, 'stir');
      say(w, '翻炒了一次锅里的食材');
      return { ok: true };
    }

    case 'add_corn':
    case 'add_mushroom':
    case 'add_pepper': {
      const key = type.slice(4);
      const { label } = vegetables[key];
      if (!w.oil) return { ok: false, message: '锅里还没倒油。' };
      if (Object.hasOwn(w.extras, key)) return { ok: false, message: `锅里已经有${label}了。` };
      w.extras[key] = 0;
      shine(w, 'pour');
      say(w, label + '下锅了');
      return { ok: true };
    }

    case 'add_water':
      if (w.water) return { ok: false, message: '锅里已经有水了。' };
      w.water = true;
      shine(w, 'pour');
      say(w, '加了一勺水');
      return { ok: true };

    case 'simmer_creative': {
      if (!w.water) return { ok: false, message: '先加一勺水，再焖一轮。' };
      const result = changeWorld(w, 'stir_creative');
      if (result.ok) say(w, '把锅里的食材焖了一轮');
      return result;
    }

    case 'mix_creative':
      if (!creativeIngredients(w).some(({ present }) => present)) return { ok: false, message: '锅里还没有食材可以拌匀。' };
      w.mixed = true;
      shine(w, 'stir');
      say(w, '把锅里的食材拌匀了');
      return { ok: true };

    case 'pack_box': {
      if (w.egg !== 'pan' || !golden(w)) return { ok: false, message: '这份鸡蛋还没变金黄，准备好再装盒。' };
      w.lunchboxes.push({ portion: w.portion, stirs: (w.eggCook - 10) / 10 });
      w.served = w.lunchboxes.length === 2;
      w.portion = 'large';
      w.oil = false;
      w.egg = 'none';
      w.eggCook = 0;
      shine(w, 'plate');
      say(w, w.served ? '两盒炒蛋都装好了' : '小份装盒了，大份已经就位');
      return { ok: true };
    }

    case 'add_sugar':
    case 'add_salt':
      w.seasonings.push(type);
      shine(w, 'pour');
      say(w, type === 'add_sugar' ? '加了糖' : '加了盐');
      return { ok: true };

    case 'pour_oil':
      w.oil = true;
      shine(w, 'pour');
      say(w, '油下锅了');
      return { ok: true };

    case 'add_egg':
      if (!w.oil) {
        shine(w, 'shock');
        say(w, '冷锅直接打蛋，蛋粘在锅底了');
        return { ok: false, message: '锅里还没有油，鸡蛋一进去就粘住了' };
      }
      if (w.egg !== 'none') return { ok: false, message: '锅里已经有鸡蛋了' };
      w.egg = 'pan';
      w.eggCook = 10;
      shine(w, 'crack');
      say(w, '鸡蛋下锅了');
      return { ok: true };

    case 'stir_egg':
      if (w.egg !== 'pan') return { ok: false, message: '锅里没有鸡蛋可以炒' };
      w.eggCook += 10;
      if (w.eggCook > eggRange(w)[1]) {
        w.eggBurnt = true;
        shine(w, 'shock');
        say(w, '炒过头了，蛋焦了');
        return { ok: false, message: '火太久了，鸡蛋已经焦了' };
      }
      shine(w, 'stir');
      say(w, '炒了一下鸡蛋');
      return { ok: true };

    case 'plate_egg':
      if (w.egg !== 'pan') return { ok: false, message: '锅里没有鸡蛋可以盛' };
      w.egg = 'plated';
      shine(w, 'plate');
      say(w, '鸡蛋盛出来了');
      return { ok: true };

    case 'add_tomato':
      if (w.kind === 'creative' && !w.oil) return { ok: false, message: '锅里还没倒油。' };
      if (w.kind === 'tomato-egg' && w.egg === 'pan') return { ok: false, message: '鸡蛋还在锅里，先盛出来再放西红柿' };
      if (w.tomato !== 'none') return { ok: false, message: '锅里已经有西红柿了' };
      w.tomato = 'pan';
      w.tomatoCook = 10;
      shine(w, 'crack');
      say(w, '西红柿下锅了');
      return { ok: true };

    case 'stir_tomato':
      if (w.tomato !== 'pan') return { ok: false, message: '锅里没有西红柿可以炒' };
      w.tomatoCook += 10;
      shine(w, 'stir');
      say(w, '炒了一下西红柿');
      return { ok: true };

    case 'pour_back':
      if (w.egg !== 'plated') return { ok: false, message: '鸡蛋还没盛出来，没法倒回去' };
      if (w.tomato !== 'pan') return { ok: false, message: '锅里没有西红柿' };
      w.egg = 'pan';
      shine(w, 'pour');
      say(w, '鸡蛋倒回锅里了');
      return { ok: true };

    case 'mix':
      if (w.egg !== 'pan' || w.tomato !== 'pan') return { ok: false, message: '两样东西还没凑齐' };
      w.mixed = true;
      shine(w, 'stir');
      say(w, '两样混在一起了');
      return { ok: true };

    case 'serve':
      if (w.kind === 'tomato-egg' && !w.mixed) return { ok: false, message: '还没混匀，装不了盘' };
      if (w.kind === 'burger' && !w.stack.length) return { ok: false, message: '台面上还没有汉堡可以装盘。' };
      if (w.kind !== 'burger' && w.egg !== 'pan' && w.tomato !== 'pan' && !w.rice && w.pork !== 'pan_sliced' && !Object.keys(w.extras).length) {
        return { ok: false, message: '锅里还没有食材可以装盘。' };
      }
      w.served = true;
      shine(w, 'plate');
      say(w, '装盘了');
      return { ok: true };

    default:
      return { ok: false, message: '这个动作在当前厨房里不能执行。' };
  }
}

export function checkCondition(w, type) {
  switch (type) {
    case 'egg_golden':
      return w.egg === 'pan' && golden(w);
    case 'egg_burnt':
      return w.eggBurnt;
    case 'tomato_soft':
      return w.tomato === 'pan' && w.tomatoCook >= SOFT_MIN;
    case 'pork_boiled':
      return w.pork === 'pan_boiled';
    case 'pork_curled':
      return w.pork === 'pan_sliced' && porkCurled(w);
    case 'all_food_ready': {
      const chosen = creativeIngredients(w).filter(({ present }) => present);
      return chosen.length > 0 && chosen.every(({ ready }) => ready);
    }
    case 'order_sweet':
      if (w.order === null) {
        return { input: { id: 'flavor', question: '这位客人喜欢什么口味？',
          options: [{ value: 'sweet', label: '甜口' }, { value: 'salty', label: '咸口' }] } };
      }
      return w.order === 'sweet';
    default:
      return false;
  }
}

// 超过「变软」的食材没有新的火候状态，用同一个值判断循环是否还在推进。
export function cookingStateKey(w) {
  return JSON.stringify([w.oil, w.egg, w.eggCook, w.eggBurnt, w.tomato, Math.min(w.tomatoCook, SOFT_MIN), w.mixed,
    w.served, w.rice, w.riceStirs, w.pork, w.porkBoil, w.porkStirs, w.order, w.seasonings, w.stack,
    w.lunchboxes.length, w.extras, w.water]);
}

/* ---------------- 渲染 ---------------- */

function eggVisual(w) {
  if (w.egg === 'none') return { cls: 'v-none', label: '' };
  if (w.egg === 'plated') return { cls: 'v-plated', label: '鸡蛋在旁边盘子里' };
  if (w.eggBurnt) return { cls: 'v-burnt', label: '蛋焦了' };
  if (golden(w)) return { cls: 'v-golden', label: '蛋变金黄了' };
  return { cls: 'v-raw', label: '蛋还是生的' };
}

function tomatoVisual(w) {
  if (w.tomato === 'none') return null;
  if (w.tomatoCook >= SOFT_MIN) return { cls: 'v-soft', label: '西红柿炒软了' };
  return { cls: 'v-hard', label: '西红柿还是硬的' };
}

export function applyAction(state, actionId) {
  const next = { ...state, log: [...state.log], stack: [...state.stack], seasonings: [...state.seasonings], lunchboxes: [...state.lunchboxes], extras: { ...state.extras } };
  const result = changeWorld(next, actionId);
  return { ...result, state: next, message: result.message ?? next.log.at(-1) };
}

export function kitchenFacts(w) {
  return {
    egg: w.egg, tomato: w.tomato, mixed: w.mixed, served: w.served, oil: w.oil,
    eggGolden: golden(w), tomatoSoft: w.tomato !== 'none' && w.tomatoCook >= SOFT_MIN,
    stack: [...w.stack], stackLabels: w.stack.map((ingredient) => ingredientNames[ingredient]),
    rice: w.rice, riceStirs: w.riceStirs,
    pork: w.pork, meatPresent: w.pork === 'pan_sliced', meatCurled: porkCurled(w),
    lunchboxes: [...w.lunchboxes],
    seasonings: [...w.seasonings], order: w.order,
    ...(w.kind === 'creative' ? { ingredients: creativeIngredients(w) } : {}),
  };
}

export function applyInput(state, inputId, value) {
  if (inputId === 'flavor' && (value === 'sweet' || value === 'salty')) return { ...state, order: value };
  return state;
}

const flavorText = { sweet: '甜口', salty: '咸口' };

function stageStatus(w, level) {
  if (w.kind === 'rice') {
    const total = level.requiredStirs;
    return [{ id: 'rice-stirs', symbol: 'process', label: '翻炒', value: [{ current: w.riceStirs }, ` / ${total} 下`],
      complete: w.riceStirs === total, exceeded: w.riceStirs > total }];
  }
  if (level.id === 'l04' && w.tomato === 'pan' && !w.mixed) {
    return [{ id: 'tomato-softness', symbol: 'heat', label: '西红柿', value: w.tomatoCook >= SOFT_MIN ? '已变软' : '还没变软' }];
  }
  if (w.kind === 'pork-recipe' && ['pan_raw', 'pan_boiled'].includes(w.pork)) {
    return [{ id: 'pork-boil', symbol: 'heat', label: '整块肉', value: w.pork === 'pan_boiled' ? '已煮好' : '还没煮好' }];
  }
  if (w.kind === 'orders' && w.order) {
    const additions = w.seasonings.map((key) => key === 'add_sugar' ? '糖' : '盐');
    const value = [{ current: flavorText[w.order] }];
    if (additions.length) value.push(' · 已加', { current: additions.join('、') });
    return [{ id: 'flavor-order', symbol: 'process', label: '订单', value }];
  }
  if (w.kind === 'lunchboxes') {
    return [{ id: 'lunchbox-count', symbol: 'servings', label: '已装盒',
      value: [{ current: w.lunchboxes.length }, ` / ${level.requiredBoxes} 盒`], complete: w.lunchboxes.length === level.requiredBoxes }];
  }
  if (w.kind === 'creative') {
    const chosen = creativeIngredients(w).filter(({ present }) => present);
    const waiting = chosen.filter((ingredient) => !ingredient.ready);
    const ready = chosen.length - waiting.length;
    const total = Math.max(level.minIngredients, chosen.length);
    const items = [{ id: 'ingredients-ready', symbol: 'heat', label: '熟食材', value: [{ current: ready }, ` / ${total} 种`], complete: ready === total }];
    if (waiting.length) items.push({ id: 'ingredients-waiting', symbol: 'heat', label: '待熟食材',
      value: waiting.map(({ label }) => label).join('、') });
    return items;
  }
  return [];
}

export function getView(w, level) {
  const egg = eggVisual(w);
  const tomato = tomatoVisual(w);
  return {
    mood: w.mood, oil: w.oil, mixed: w.mixed,
    eggClass: egg.cls, tomatoClass: tomato?.cls ?? '',
    eggInPan: w.egg === 'pan', tomatoInPan: w.tomato === 'pan', eggOnSidePlate: w.egg === 'plated',
    kind: w.kind, portion: w.portion, served: w.served, stack: w.stack, rice: w.rice, pork: w.pork,
    lunchboxes: w.kind === 'lunchboxes' ? w.lunchboxes : null,
    meatCurled: porkCurled(w), meatBurnt: w.porkStirs > CURL_MAX,
    stageStatus: stageStatus(w, level),
    visibleFood: [egg.label, tomato?.label, w.served && "已装盘"].filter(Boolean).join("，"),
    ...(w.kind === 'creative' ? { ingredients: creativeIngredients(w) } : {}),
  };
}
