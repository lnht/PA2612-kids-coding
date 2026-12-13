import { NO_ACTION_LABEL } from '../../../../02_产品平台与工具/平台基础框架/积木引擎/no-action.js';
const heatStatus = (id, label, ready, done, waiting) =>
  ({ id, label, symbol: 'heat', value: ready ? done : waiting, complete: ready });
const orderStatus = (value) => ({ id: 'order', label: '当前订单', symbol: 'process', value });
const say = (message) => ({ message });
const fail = (error, guide) => ({ error, guide });
const loopOverrun = (error, after, stopCondition) => ({ error, overrun: { after, stopCondition } });
const list = (...items) => items.join('、');

function serve(w, dish) {
  w.served.push(dish);
  w.customerOrder = null;
  return say(dish + '，已上桌！');
}

const orderStates = (w) => w.customerOrder;
const ordersDone = (w) => w.served.length >= w.config.orderCount;

export const stations = {
  l09: {
    requiredBlocks: '循环内的条件分支',
    ruleHint: '把选馅的「如果／否则」放在每个饭团都要做一次的循环里。',
    stageQuota: { unit: '份', target: (w) => w.config.orderCount },
    cases: [['picnic', '野餐订单', { orderCount: 3 }]],
    customer: { action: 'read', ready: (w) => !w.step, question: '你想要哪种饭团？', options: ['鲑鱼', '梅干'] },
    start: () => ({ step: 0, filling: '' }),
    actions: {
      read: ['取下一张订单', (w) => {
        if (!orderStates(w) || w.step) return fail('这张还没完成，或订单已经取完了。');
        w.step = 1; return say('这张订单要' + orderStates(w));
      }],
      rice: ['取一份米饭', (w) => {
        if (w.step !== 1) return fail('读完这一张订单，再取一份米饭。');
        w.step = 2;
      }],
      salmon: ['放一份鲑鱼', (w) => fillRice(w, '鲑鱼')],
      plum: ['放一颗梅干', (w) => fillRice(w, '梅干')],
      shape: ['捏一个饭团', (w) => {
        if (w.step !== 3) return fail('在米饭中间放好一种馅，才能捏饭团。');
        w.step = 4;
      }],
      pack: ['装进一个便当', (w) => {
        if (w.step !== 4) return fail('饭团还没捏好。');
        if (w.filling !== orderStates(w)) return fail('馅料和这一张订单不一样。看看当前客人选的是哪种。');
        const dish = w.filling + '饭团';
        w.step = 0; w.filling = ''; return serve(w, dish);
      }],
    },
    conditions: { salmon: ['这张要鲑鱼', (w) => w.step > 0 && orderStates(w) === '鲑鱼'] },
    done: (w) => w.served.length === w.config.orderCount,
    evidence: (trace) => trace.some((e) => e.kind === 'if' && e.parents.length),
  },
  l10: {
    requiredBlocks: '重复到、条件分支',
    ruleHint: '用「重复到」泡软米纸，再让「如果／否则」处理两种馅。',
    stageQuota: { unit: '卷', target: (w) => w.config.orderCount },
    cases: [['paperA', '薄纸和厚纸', { folds: [2, 4], orderCount: 2 }]],
    customer: { condition: 'shrimp', question: '你想要哪种鲜春卷？', options: ['虾', '豆腐'] },
    start: () => ({ paper: false, soak: 0, filling: '' }),
    stageStatus: (w) => [
      ...(w.customerOrder ? [orderStatus(w.customerOrder)] : []),
      ...(w.paper ? [heatStatus('rice-paper', '米纸', paperSoft(w), '已柔软', '还硬，要再泡')] : []),
    ],
    actions: {
      paper: ['拿一张米纸', (w) => {
        if (ordersDone(w)) return loopOverrun('两卷鲜春卷已经上桌，订单都做完了。', 'wrap');
        if (w.paper) return fail('每卷用一张米纸。先卷好手上这一张。');
        w.paper = true;
      }],
      soak: ['浸水 1 秒', (w) => {
        if (!w.paper || w.filling) return fail('先拿米纸，趁没放馅时浸水。');
        if (paperSoft(w)) return fail('米纸已经够软，多泡会破。');
        w.soak++;
      }],
      shrimp: ['放一份虾和米粉', (w) => fillRoll(w, '虾')],
      tofu: ['放一份豆腐和米粉', (w) => fillRoll(w, '豆腐')],
      wrap: ['卷好一卷', (w) => {
        if (!paperSoft(w) || !w.filling) return fail('把米纸泡软，再放上一种馅。');
        if (w.filling !== orderStates(w)) return fail('卷好了，可是这卷的馅和订单不一样。');
        const dish = w.filling + '鲜春卷';
        Object.assign(w, { paper: false, soak: 0, filling: '' }); return serve(w, dish);
      }],
    },
    conditions: { soft: ['米纸已柔软', paperSoft], shrimp: ['这张要虾', (w) => orderStates(w) === '虾'] },
    done: (w) => w.served.length === w.config.orderCount,
    evidence: (trace) => activeUntil(trace, 'soft') && sawDecision(trace, 'shrimp'),
  },
  l11: {
    requiredBlocks: '两段「重复到」',
    ruleHint: '分别用两个「重复到」等待锅温正合适、饼边翘起来。',
    servings: { target: (w) => w.config.edge.length, unit: '张', delivery: 'lift' },
    cases: [['cold', '冷锅开局', { heat: 0, edge: [2, 3] }], ['hot', '热锅开局', { heat: 5, edge: [3, 2] }]],
    start: ({ heat }) => ({ heat, batter: 0, seconds: 0 }),
    stageStatus: (w) => w.batter
      ? [heatStatus('dosa-edge', '饼边', dosaReady(w), '已翘起', '还没翘起')]
      : [{ id: 'pan-heat', label: '锅温', symbol: 'heat',
        value: ['冷', '偏凉', '正好', '正好', '太热', '太热'][w.heat] }],
    actions: {
      heat: ['加热 1 秒', (w) => {
        if (w.batter) return fail('锅里有面糊了，观察饼边再决定何时起锅。');
        if (w.heat === 5) return fail('锅已经太热了，程序还在加热。', '检查「平锅太热」的分支。太热就用「等它凉 1 秒」。');
        w.heat++;
      }],
      cool: ['等它凉 1 秒', (w) => {
        if (w.batter) return fail('面糊已经下锅，调锅温的步骤做晚了。', '先调好锅温，再摊饼。');
        if (!w.heat) return fail('锅已经很冷了，继续等也不会升温。', '锅凉时用「加热 1 秒」。');
        w.heat--;
      }],
      spread: ['摊一张薄饼', (w) => {
        if (w.served.length >= w.config.edge.length) return loopOverrun('两张薄饼已经上桌。', 'lift');
        if (w.batter) return fail('锅里还有一张饼。', '先等饼边翘起，把这张揭下来。');
        if (!dosaTemp(w)) {
          return fail(w.heat > 3 ? '锅太热了，还不能摊下一张。' : '锅太凉了，还不能摊饼。',
            '摊饼前用「重复到」，等到「锅温正合适」。');
        }
        w.batter = 1;
      }],
      cook: ['烙 1 秒', (w) => {
        if (!w.batter) return fail('先摊开一勺面糊。');
        if (dosaReady(w)) return loopOverrun('饼边已经翘起来了，程序还在烙。', 'cook', 'edge');
        w.seconds++;
      }],
      lift: ['揭起一张薄饼', (w) => {
        if (!w.batter) return fail('锅里没有薄饼可以揭。', '先把一张饼摊进锅里。');
        if (!dosaReady(w)) return fail('饼边还黏着，现在揭会太早。', '继续烙到「饼边已翘起」，再揭饼。');
        Object.assign(w, { batter: 0, heat: 5, seconds: 0 });
        return serve(w, '酥脆薄饼');
      }],
    },
    conditions: { temp: ['锅温正合适', dosaTemp], hot: ['平锅太热', (w) => w.heat > 3], edge: ['饼边已翘起', dosaReady] },
    done: (w) => w.served.length === 2 && !w.batter,
    evidence: (trace) => activeUntil(trace, 'temp') && activeUntil(trace, 'edge'),
  },
  l12: {
    requiredBlocks: '重复到',
    ruleHint: '每张饼的两个面都用「重复到」观察金黄，再翻面或装盘。',
    servings: { target: (w) => w.config.sides.length, unit: '张', delivery: 'plate' },
    cases: [['thinFirst', '先薄后厚', { sides: [[2, 3], [4, 3]] }], ['thickFirst', '先厚后薄', { sides: [[4, 2], [2, 2]] }]],
    start: () => ({ side: -1, heat: [0, 0] }),
    stageStatus: (w) => w.side < 0 ? [] : [{
      id: 'bread-side', label: w.side ? '第二面' : '第一面', symbol: 'heat',
      value: breadDone(w, w.side) ? '已金黄' : '还没金黄',
    }],
    actions: {
      fold: ['包一张奶酪薄饼', (w) => {
        if (!w.config.sides[w.served.length]) return loopOverrun('两张奶酪薄饼已经上桌。', 'plate');
        if (w.side >= 0) return fail('锅里还有一张奶酪薄饼。', '把手上这张的两面烙好并装盘，再包下一张。');
        w.side = 0;
      }],
      bake: ['烙这一面 1 秒', (w) => {
        if (w.side < 0) return fail('先包好一张饼。');
        if (breadDone(w, w.side)) return loopOverrun(`第${w.side ? '二' : '一'}面已经金黄，程序还在烙这一面。`, 'bake', 'golden');
        w.heat[w.side]++;
      }],
      flip: ['把薄饼翻一次', (w) => {
        if (w.side < 0) return fail('锅里还没有饼可以翻。', '先包好一张奶酪薄饼。');
        if (w.side === 1) return fail('这张饼已经翻过一次，第二面朝下。', '继续烙第二面，金黄后就装盘。');
        if (!breadDone(w, 0)) return fail('第一面还没烙到金黄。', '先烙到「朝下这面已金黄」，再翻一次。');
        w.side = 1;
      }],
      plate: ['装一张薄饼', (w) => {
        if (w.side < 0) return fail('锅里没有饼可以装盘。', '先做一张薄饼。');
        if (w.side === 0) return fail('第一面还朝下，第二面还没烙。', '等第一面金黄，翻过来再烙第二面。');
        if (!breadDone(w, 1)) return fail('第二面还没烙到金黄。', '等「朝下这面已金黄」再装盘。');
        w.side = -1; w.heat = [0, 0]; return serve(w, '双面金黄的奶酪薄饼');
      }],
    },
    conditions: { golden: ['朝下这面已金黄', (w) => w.side >= 0 && breadDone(w, w.side)] },
    done: (w) => w.served.length === 2,
    evidence: (trace) => trace.filter((e) => e.kind === 'until' && e.pass).length >= 4,
  },
  l13: {
    requiredBlocks: '重复到、条件分支',
    legacyActions: ['look'],
    ruleHint: '在循环里先检查右半边是否更熟。发现右半边更熟，就立刻转半圈，然后再烤 5 秒。',
    servings: { target: () => 1, unit: '张', delivery: 'out' },
    unfinished: (w) => !w.inOven ? '先把披萨送进烤炉。'
      : pizzaDone(w) ? '两半都熟了，接下来用「取出一个披萨」。'
        : '先比较左右火候，必要时转半圈，再烤到两半都熟。',
    cases: [['uneven', '右边火更旺', { uneven: true }], ['even', '火力均匀', { uneven: false }]],
    start: () => ({ inOven: false, turned: false, heat: [0, 0] }),
    starter: ['in', 'bake', 'bake', 'bake', 'out'],
    stageStatus: (w) => w.inOven ? w.heat.map((amount, index) =>
      ({ id: 'pizza-side-' + index, label: index ? '右半边火候' : '左半边火候', symbol: 'heat',
        value: [
          { current: amount }, ' 级',
          ...(pizzaSideReady(amount) ? [' · ', { current: '已熟' }] : amount > 4 ? [' · ', { current: '烤过头' }] : []),
        ] })) : [],
    actions: {
      in: ['送一个披萨入炉', (w) => {
        if (w.served.length) return loopOverrun('这一张披萨已经烤好上桌。', 'out');
        if (w.inOven) return fail('炉里已经有披萨了。', '先把这张烤到两半都熟，再取出。');
        w.inOven = true;
      }],
      bake: ['烤 5 秒', (w) => {
        if (!w.inOven) return fail('先把披萨送进炉。');
        w.heat[0]++;
        w.heat[1] += w.config.uneven ? 2 : 1;
        if (w.heat.some((heat) => heat > 4)) {
          const sides = w.heat.map((heat, i) => heat > 4 ? ['左半边', '右半边'][i] : '').filter(Boolean).join('和');
          return fail(`披萨${sides}烤糊了，火候超过了 4。`, w.turned
            ? '转半圈后继续检查火候。两半都熟时，就取出披萨。'
            : '每轮烤 5 秒前先比左右，右半边更熟就立刻转半圈。两半都熟时就停。');
        }
      }],
      rotate: ['把披萨转半圈', (w) => {
        if (!w.inOven) return fail('披萨还没进炉，不能转。', '先把披萨送进炉。');
        if (w.turned) return fail('这张披萨已经转过半圈。', '继续看左右火候，两半都熟就取出。');
        if (!pizzaUneven(w)) return fail('现在右半边没有比左半边更熟。', '先判断「右半边比左半边更熟」，只有条件成立才转半圈。');
        w.heat.reverse();
        w.turned = true;
        return say('披萨转了半圈（180°），左右两半交换了位置。');
      }],
      look: [NO_ACTION_LABEL],
      out: ['取出一个披萨', (w) => {
        if (w.served.length) return fail('披萨已经取出上桌了。', '把「取出一个披萨」放在烤披萨的循环后面，只取一次。');
        if (!w.inOven) return fail('炉里没有披萨可以取出。', '先把披萨送进炉。');
        if (!pizzaDone(w)) return fail('披萨还没烤好。两半的火候都要到 3 或 4。', '用「重复到」，等「披萨两半都熟了」再取出。');
        w.inOven = false; return serve(w, '两半都烤好的那不勒斯披萨');
      }],
    },
    conditions: { ready: ['披萨两半都熟了', pizzaDone], rotate: ['右半边比左半边更熟', pizzaUneven] },
    done: (w) => w.served.length === 1,
    evidence: (trace) => activeUntil(trace, 'ready') && sawDecision(trace, 'rotate'),
  },
  l14: {
    requiredBlocks: '重复到、条件分支',
    legacyActions: ['check'],
    ruleHint: '用循环照看两层。锅里这一层先熟时，给它自己的取出判断。',
    servings: { target: () => 1, unit: '盘', delivery: 'plate' },
    unfinished: (w) => bothOut(w) ? '麦粒和蔬菜都取出了，接下来用「拼成一盘上桌」。'
      : '分别查看麦粒和蔬菜，哪一层先熟就先取出。',
    cases: [['fastVeg', '菜先熟', { veg: 2, steam: 6 }], ['fastGrain', '麦粒先松软', { veg: 8, steam: 4 }]],
    start: () => ({ loaded: false, steam: 0, veg: 0, fluffed: false, grainOut: false, vegOut: false }),
    stageStatus: (w) => w.loaded ? [
      ...(!w.grainOut ? [{
        id: 'grain-heat', label: '上层麦粒', symbol: 'heat',
        value: grainReady(w) ? '熟了，可取出' : fluffReady(w) ? '可拨松' : '还没蒸透',
      }] : []),
      ...(!w.vegOut ? [heatStatus('vegetable-heat', '下层蔬菜', w.veg >= w.config.veg, '已熟', '还没熟')] : []),
    ] : [],
    actions: {
      start: ['备好两层蒸锅', (w) => {
        if (w.served.length) return loopOverrun('麦粒和蔬菜已经拼好一盘上桌。', 'plate');
        if (w.loaded) return fail('上下两层已经放了食材。', '备好蒸锅只做一次，再循环检查两层。');
        w.loaded = true;
      }],
      steam: ['继续蒸煮 1 秒', (w) => {
        if (!w.loaded) return fail('两层蒸锅还没放食材。', '先用「备好两层蒸锅」。');
        if (bothOut(w)) return fail('两层的食材都取出了，蒸锅已经空了。', '两层都取出就结束循环，接着拼盘。');
        if (!w.grainOut && w.steam === 2 && !w.fluffed) return fail('麦粒蒸到两格了，该先拨松。', '继续蒸煮前，先判断「麦粒该拨松了」。');
        if (!w.grainOut) w.steam++;
        if (!w.vegOut) w.veg++;
        if (!w.vegOut && w.veg > w.config.veg + 1) return fail('下层的蔬菜煮过头了。', '继续蒸煮前，先判断「菜熟了还在锅里」，熟了就捞出。');
        if (!w.grainOut && w.steam > w.config.steam + 1) return fail('上层麦粒蒸过头了。', '继续蒸煮前，先判断「麦粒熟了还在锅里」，熟了就取出。');
      }],
      fluff: ['拨松一次麦粒', (w) => {
        if (w.fluffed) return fail('麦粒已经拨松过一次了。', '每轮先判断「麦粒该拨松了」，成立才拨松。');
        if (!fluffReady(w)) return fail('麦粒还没蒸到两格。', '等「麦粒该拨松了」再拨松。');
        w.fluffed = true;
      }],
      grain: ['取出上层麦粒', (w) => {
        if (w.grainOut) return fail('上层麦粒已经取出了。', '用「麦粒熟了还在锅里」来判断，取过就不再取。');
        if (!grainReady(w)) return fail('上层麦粒还没准备好。', '先拨松，再蒸到熟，等「麦粒熟了还在锅里」才取出。');
        w.grainOut = true;
      }],
      veg: ['捞出下层蔬菜', (w) => {
        if (w.vegOut) return fail('下层蔬菜已经捞出了。', '用「菜熟了还在锅里」来判断，捞过就不再捞。');
        if (!vegReady(w)) return fail('下层蔬菜还没熟。', '等「菜熟了还在锅里」再捞出。');
        w.vegOut = true;
      }],
      check: [NO_ACTION_LABEL],
      plate: ['拼成一盘上桌', (w) => {
        if (w.served.length) return fail('麦粒和蔬菜已经拼好一盘了。', '把「拼成一盘上桌」放在循环外面，只拼一次。');
        if (!bothOut(w)) return fail('还有食材没从蒸锅里取出。', '上层麦粒和下层蔬菜都取出后再拼盘。');
        return serve(w, '蔬菜粗麦粒');
      }],
    },
    conditions: {
      fluff: ['麦粒该拨松了', fluffReady], grain: ['麦粒熟了还在锅里', grainReady], veg: ['菜熟了还在锅里', vegReady],
      both: ['两层都已经取出', bothOut],
    },
    done: (w) => w.served.length === 1,
    evidence: (trace) => activeUntil(trace, 'both') && ['grain', 'veg'].every((key) => hasBranch(trace, key)),
  },
};

Object.assign(stations, {
  l15: {
    requiredBlocks: '重复到、条件分支',
    legacyActions: ['check'],
    ruleHint: '在同一个循环里用判断决定先盛鱼还是先盛菜；再用条件循环煮饭。',
    servings: { target: () => 1, unit: '盘', delivery: 'plate' },
    unfinished: (w) => !bothOut(w) ? '鱼和菜各看各的火候，哪样先熟就先盛出。'
      : riceReady(w) ? '饭已经吸足汤，接下来把鱼、菜、饭装成一大盘。'
        : '先检查汤底够不够，放一份米，再煮到米饭吸足汤。',
    cases: [['thinFish', '小鱼块与浅汤', { fish: 2, veg: 4, broth: 2, need: 4 }], ['thickFish', '厚鱼块与深汤', { fish: 5, veg: 3, broth: 5, need: 5 }]],
    start: ({ broth }) => ({ loaded: false, fish: 0, veg: 0, broth, fishOut: false, vegOut: false, riceAdded: false, rice: 0 }),
    stageStatus: (w) => [
      ...(w.loaded && !w.fishOut ? [heatStatus('fish-heat', '鱼', fishReady(w), '已熟', '还没熟')] : []),
      ...(w.loaded && !w.vegOut ? [heatStatus('vegetable-heat', '蔬菜', fishVegReady(w), '已熟', '还没熟')] : []),
      ...(bothOut(w) && !w.riceAdded ? [heatStatus('broth', '汤底', brothEnough(w), '够煮饭', '还不够煮饭')] : []),
      ...(w.riceAdded && !w.served.length ? [heatStatus('rice-absorption', '米饭', riceReady(w), '已吸足汤', '还没吸足汤')] : []),
    ],
    actions: {
      prep: ['放鱼和菜入锅', (w) => {
        if (w.served.length) return loopOverrun('鱼、菜和米饭已经拼成一大盘上桌。', 'plate');
        if (w.loaded) return fail('鱼和菜已经下锅了。', '把「放鱼和菜入锅」放在循环前，只下锅一次。');
        w.loaded = true;
      }],
      heat: ['煮鱼和菜 1 秒', (w) => {
        if (!w.loaded) return fail('鱼和菜还没下锅。', '先用「放鱼和菜入锅」。');
        if (bothOut(w)) return fail('鱼和菜已经盛出，锅里只剩汤了。', '结束煮鱼和菜的循环，接着检查汤底够不够煮饭。');
        if (!w.fishOut) w.fish++;
        if (!w.vegOut) w.veg++;
        if (!w.fishOut && w.fish > w.config.fish) return fail('鱼煮过头了。', '每轮继续煮以前，先判断「鱼熟了还在锅里」，熟了就盛出。');
        if (!w.vegOut && w.veg > w.config.veg) return fail('蔬菜煮过头了。', '每轮继续煮以前，先判断「菜熟了还在锅里」，熟了就盛出。');
      }],
      fish: ['盛出一份鱼', (w) => {
        if (w.fishOut) return fail('鱼已经盛出来了。', '用「鱼熟了还在锅里」判断，只盛一次。');
        if (!fishReady(w)) return fail('鱼还没熟。', '等「鱼熟了还在锅里」再盛出。');
        w.fishOut = true;
      }],
      veg: ['盛出一份菜', (w) => {
        if (w.vegOut) return fail('蔬菜已经盛出来了。', '用「菜熟了还在锅里」判断，只盛一次。');
        if (!fishVegReady(w)) return fail('蔬菜还没熟。', '等「菜熟了还在锅里」再盛出。');
        w.vegOut = true;
      }],
      check: [NO_ACTION_LABEL],
      broth: ['补一勺汤底', (w) => {
        if (!bothOut(w)) return fail('鱼和菜还没全部盛出。', '两样都盛出以后，再看要不要补汤。');
        if (brothEnough(w)) return loopOverrun('汤底已经够了，程序还在补汤。', 'broth', 'broth');
        w.broth++;
      }],
      add_rice: ['放一份米', (w) => {
        if (w.riceAdded) return fail('锅里已经放了一份米。', '放一次米，再用循环煮饭。');
        if (!bothOut(w)) return fail('鱼和菜还没全部盛出。', '先把鱼和菜都盛出，再放米。');
        if (!brothEnough(w)) return fail('汤底还不够煮饭。', '先补到「汤底够煮饭」，再放米。');
        w.riceAdded = true;
      }],
      rice: ['煮米饭 1 秒', (w) => {
        if (!bothOut(w)) return fail('鱼和菜还没全部盛出。', '先盛出鱼和菜，再煮饭。');
        if (!w.riceAdded) return fail('还没放米，不能煮饭。', '在煮米饭的循环前接上「放一份米」。');
        if (riceReady(w)) return loopOverrun('米饭已经吸足汤了，程序还在煮。', 'rice', 'rice');
        if ((!w.rice && !brothEnough(w)) || !w.broth) {
          return fail('汤底还不够煮饭。', '先补到「汤底够煮饭」，再煮米饭。');
        }
        w.rice++; w.broth--;
      }],
      plate: ['装满一个大盘', (w) => {
        if (w.served.length) return fail('大拼盘已经上桌了。', '把装盘接在煮饭的循环后面，只装一次。');
        if (!bothOut(w) || !riceReady(w)) return fail('鱼、菜和饭还没全部备好。', '鱼和菜都盛出、米饭吸足汤后，再装大盘。');
        return serve(w, '鱼、蔬菜和米饭大拼盘');
      }],
    },
    conditions: {
      fish: ['鱼熟了还在锅里', fishReady], veg: ['菜熟了还在锅里', fishVegReady], both: ['鱼和菜都已盛出', bothOut],
      broth: ['汤底够煮饭', brothEnough], rice: ['米饭吸足了汤', riceReady], cooked: ['鱼和菜有一样熟了', (w) => fishReady(w) || fishVegReady(w)],
    },
    done: (w) => w.served.length === 1,
    evidence: (trace) => activeUntil(trace, 'both') && hasDecisionInside(trace, 'both', ['fish', 'veg', 'cooked']) &&
      activeUntil(trace, 'rice'),
  },
  l16: {
    requiredBlocks: '重复 2 次；泥干时用「重复到」',
    ruleHint: '用「重复 2 次」做两份的三层组装；泥偏干时先用条件循环补汁。',
    servings: { target: () => 2, unit: '份', delivery: 'plate' },
    cases: [['dryMash', '土豆泥偏干', { moisture: 0, need: 3 }], ['goodMash', '土豆泥适中', { moisture: 2, need: 2 }]],
    choices: [['filling', '馅料', ['鸡肉', '牛油果']], ['shape', '模具', ['圆形', '方形']]],
    start: ({ moisture }) => ({ moisture, layer: 0 }),
    stageStatus: (w) => w.served.length < 2 && !w.layer
      ? [heatStatus('mash', '土豆泥', mashReady(w), '可以塑形', '太干')] : [],
    actions: {
      moisten: ['补一小勺汁', (w) => {
        if (w.layer) return fail('模具已经开始铺层了。', '把补汁的循环放在铺底层以前。');
        if (mashReady(w)) return loopOverrun('土豆泥已经能塑形了，程序还在补汁。', 'moisten', 'mold');
        w.moisture++;
      }],
      base: ['铺一层土豆泥', (w) => {
        if (w.served.length >= 2) return loopOverrun('两份土豆冷盘已经上桌。', 'plate');
        if (!mashReady(w)) return fail('土豆泥太干，还不能铺底。', '先补汁到「土豆泥可以塑形」。');
        if (w.layer) return fail('模具里已经有底层了。', '先完成手上这份，脱模后再铺下一份。');
        w.layer = 1;
      }],
      fill: ['放一层自己选的馅', (w) => {
        if (w.layer !== 1) return fail('馅要放在底层土豆泥上。');
        w.layer = 2;
      }],
      top: ['盖一层土豆泥', (w) => {
        if (w.layer !== 2) return fail('先夹好馅，再给上面盖一层土豆泥。');
        w.layer = 3;
      }],
      plate: ['脱出一个冷盘', (w) => {
        if (w.served.length >= 2) return fail('两份土豆冷盘已经上桌。', '每铺完三层就脱模一次，做完两份就停。');
        if (w.layer !== 3) return fail('模具里的三层还没铺齐。', '按底层土豆泥、馅、上层土豆泥的顺序铺好，再脱模。');
        w.layer = 0; return serve(w, w.choices.shape + w.choices.filling + '土豆冷盘');
      }],
    },
    conditions: { mold: ['土豆泥可以塑形', mashReady] },
    done: (w) => w.served.length === 2,
    evidence: (trace, scenario) => (scenario.moisture === scenario.need || activeUntil(trace, 'mold'))
      && trace.some((e) => e.kind === 'repeatEnd' && e.count === 2 &&
        trace.filter((action) => action.kind === 'action' && action.key.endsWith('_plate') &&
          action.parents.some(({ id }) => id === e.id)).length === 2),
  },
  l17: {
    requiredBlocks: '重复到、条件分支',
    ruleHint: '队伍没空就继续；用两个不同的判断分别处理馅料和辣度。',
    servings: { target: (w) => w.config.orderCount, unit: '份', delivery: 'serve', stopCondition: 'empty' },
    cases: [['market', '市场订单', { orderCount: 4 }]],
    customer: { action: 'read', ready: (w) => !w.step, question: '你想点哪种塔可？',
      options: ['豆馅 · 不辣', '豆馅 · 加辣', '肉馅 · 不辣', '肉馅 · 加辣'],
      decode: (value) => [value[0], value.endsWith('加辣')] },
    start: () => ({ step: 0, filling: '', sauce: '' }),
    stageStatus: (w) => w.customerOrder ? [orderStatus(tacoOrder(w))] : [],
    actions: {
      read: ['取一张新订单', (w) => {
        if (ordersDone(w)) return loopOverrun('四位客人的塔可都交齐了，队伍已经空了。', 'serve', 'empty');
        if (w.step || !orderStates(w)) return fail('这份订单还没交，程序就去取下一张。', '先把这份塔可交出去，再取新订单。');
        w.step = 1;
      }],
      tortilla: ['放一张软玉米饼', (w) => {
        if (w.step !== 1) return fail('先取当前订单，每单用一张玉米饼。');
        w.step = 2;
      }],
      beans: ['加一份豆馅', (w) => fillTaco(w, '豆')],
      meat: ['加一份肉馅', (w) => fillTaco(w, '肉')],
      spicy: ['加一勺辣酱', (w) => sauceTaco(w, '辣')],
      mild: ['加一勺不辣酱', (w) => sauceTaco(w, '不辣')],
      serve: ['交付一个塔可', (w) => {
        const order = orderStates(w);
        if (!order || w.step !== 4) return fail('当前的塔可还没配齐。', '取订单、备饼、加馅、选酱都做完，再交给这位客人。');
        const wrongFilling = w.filling !== order[0];
        const wrongSauce = (w.sauce === '辣') !== order[1];
        if (wrongFilling && wrongSauce) return fail(`这单要${tacoOrder(w)}，馅和辣度都配错了。`,
          '分别检查「当前订单要豆馅」和「当前订单要辣」两个判断。');
        if (wrongFilling) return fail(`这单要${order[0]}馅，放进去的是${w.filling}馅。`, '检查「当前订单要豆馅」的两条分支。');
        if (wrongSauce) return fail(`这单要${order[1] ? '加辣' : '不辣'}，你给的是${w.sauce === '辣' ? '辣酱' : '不辣的酱'}。`,
          '检查「当前订单要辣」的两条分支。');
        const dish = w.sauce + w.filling + '馅塔可';
        Object.assign(w, { step: 0, filling: '', sauce: '' }); return serve(w, dish);
      }],
    },
    conditions: {
      empty: ['队伍里的订单做完了', (w) => w.served.length === w.config.orderCount],
      beans: ['当前订单要豆馅', (w) => w.step > 0 && orderStates(w)?.[0] === '豆'],
      spicy: ['当前订单要辣', (w) => w.step > 0 && orderStates(w)?.[1] === true],
    },
    done: (w) => w.served.length === w.config.orderCount,
    evidence: (trace) => activeUntil(trace, 'empty') && ['beans', 'spicy'].every((key) => sawDecision(trace, key)),
  },
  l18: {
    requiredBlocks: '三段「重复到」',
    ruleHint: '盘数、每盘数量、火候会变。给这三件事各用一个「重复到」。',
    servings: { target: (w) => w.config.portions.length, unit: '盘', delivery: 'out', stopCondition: 'empty' },
    cases: [['coldOven', '冷炉开场', { heat: 0, portions: [2, 3] }], ['hotOven', '暖炉和加单', { heat: 3, portions: [3, 2, 2] }]],
    choices: [['size', '做多大的？', ['小颗', '大颗']], ['topping', '留哪一点自己的变化？', ['原味', '香草点缀', '双排摆盘']]],
    start: ({ heat }) => ({ heat, readyDough: false, balls: 0, inOven: false, seconds: 0 }),
    stageStatus: (w) => {
      const target = w.config.portions[w.served.length];
      if (!target) return [];
      if (w.inOven) return [heatStatus('bread-bake', '面包', cheeseDone(w), '已烤好', '还没烤好')];
      return [
        { id: 'dough-count', label: '本盘面团', symbol: 'process', value: [{ current: w.balls }, ` / ${target} 个`], complete: batchReady(w) },
        heatStatus('oven-heat', '烤炉', ovenReady(w), '可进炉', '还没热'),
      ];
    },
    actions: {
      mix: ['拌一盘量的面团', (w) => {
        if (cheeseOrdersDone(w)) return cheeseOrderOverrun();
        if (w.readyDough) return fail('按一盘的订单备一次面团。');
        w.readyDough = true;
      }],
      shape: ['搓一个芝士面团', (w) => {
        if (cheeseOrdersDone(w)) return cheeseOrderOverrun();
        if (!w.readyDough) return fail('还没给这一盘拌面团。', '先用「拌一盘量的面团」，再一颗颗搓。');
        if (batchReady(w)) return loopOverrun(`这一盘要 ${w.balls} 个，已经搓够了。`, 'shape', 'enough');
        w.balls++;
      }],
      preheat: ['预热 5 秒', (w) => {
        if (cheeseOrdersDone(w)) return cheeseOrderOverrun();
        if (w.inOven) return fail('烤盘已经在炉里了。', '「预热 5 秒」放在送入烤盘之前，进炉后用「烤 5 秒」。');
        if (ovenReady(w)) return loopOverrun('烤炉已经够热，程序还在预热。', 'preheat', 'hot');
        w.heat++;
      }],
      slide: ['把一盘送进炉', (w) => {
        if (cheeseOrdersDone(w)) return cheeseOrderOverrun();
        if (w.inOven) return fail('烤炉里已经有一盘。', '先把这一盘烤好并取出，再送下一盘。');
        if (!batchReady(w)) return fail(`这一盘要 ${w.config.portions[w.served.length]} 个，台上有 ${w.balls} 个。`,
          '送进炉前先拌好面团，再搓到「这一盘的数量够了」。');
        if (!ovenReady(w)) return fail('烤炉还不够热。', '预热到「烤炉已经预热好」再送入。');
        w.inOven = true;
      }],
      bake: ['烤 5 秒', (w) => {
        if (cheeseOrdersDone(w)) return cheeseOrderOverrun();
        if (!w.inOven) return fail('烤炉里还没有烤盘。', '先把备好的那一盘送进炉。');
        if (cheeseDone(w)) return loopOverrun('芝士面包已经烤好了，程序还在烤。', 'bake', 'cooked');
        w.seconds += 5;
      }],
      out: ['取出一盘并上桌', (w) => {
        if (cheeseOrdersDone(w)) return cheeseOrderOverrun();
        if (!w.inOven) return fail('烤炉里没有盘可以取出。', '先把备好的一盘送进炉。');
        if (!cheeseDone(w)) return fail('这盘芝士面包还没烤好。', '等「芝士面包烤好了」再取出上桌。');
        const platter = `${w.balls} 个${w.choices.size}芝士面包 · ${w.choices.topping}`;
        Object.assign(w, { readyDough: false, balls: 0, inOven: false, heat: 1, seconds: 0 });
        serve(w, platter);
        return say(platter + '，已上桌。开炉门换盘时，烤炉凉了一些。');
      }],
    },
    conditions: {
      empty: ['决赛订单全部交齐', cheeseOrdersDone],
      enough: ['这一盘的数量够了', batchReady], hot: ['烤炉已经预热好', ovenReady], cooked: ['芝士面包烤好了', cheeseDone],
    },
    done: cheeseOrdersDone,
    evidence: (trace) => ['empty', 'enough', 'cooked'].every((key) => activeUntil(trace, key)),
    needsName: true,
  },
});

function fillRice(w, filling) {
  if (w.step !== 2) return fail('先取米饭，一份只放一种馅。');
  w.filling = filling; w.step = 3;
}

function paperSoft(w) {
  return w.paper && w.soak >= w.config.folds[w.served.length];
}

function fillRoll(w, filling) {
  if (!paperSoft(w) || w.filling) return fail('先把米纸泡软，每卷只放一种馅。');
  w.filling = filling;
}

function dosaTemp(w) { return w.heat === 2 || w.heat === 3; }
function dosaReady(w) { return Boolean(w.batter) && w.seconds >= w.config.edge[w.served.length]; }
function breadDone(w, side) { return w.heat[side] >= w.config.sides[w.served.length]?.[side]; }
function pizzaUneven(w) { return w.inOven && w.heat[1] > w.heat[0]; }
function pizzaSideReady(heat) { return heat >= 3 && heat <= 4; }
function pizzaDone(w) { return w.inOven && w.heat.every(pizzaSideReady); }
function fluffReady(w) { return w.steam >= 2 && !w.fluffed; }
function grainReady(w) { return !w.grainOut && w.fluffed && w.steam >= w.config.steam; }
function vegReady(w) { return !w.vegOut && w.veg >= w.config.veg; }
function bothOut(w) { return Boolean((w.grainOut || w.fishOut) && w.vegOut); }
function fishReady(w) { return !w.fishOut && w.fish >= w.config.fish; }
function fishVegReady(w) { return !w.vegOut && w.veg >= w.config.veg; }
function brothEnough(w) { return w.broth >= w.config.need; }
function riceReady(w) { return w.riceAdded && w.rice >= w.config.need; }
function mashReady(w) { return w.moisture >= w.config.need; }

function tacoOrder(w) {
  const order = orderStates(w);
  return order ? list(order[0] + '馅', order[1] ? '加辣' : '不辣') : ordersDone(w) ? '队伍已经空了' : '等客人点单';
}

function fillTaco(w, filling) {
  if (w.step !== 2) return fail('先放玉米饼，每张只选一种馅。');
  w.filling = filling; w.step = 3;
}

function sauceTaco(w, sauce) {
  if (w.step !== 3) return fail('先上馅，再按订单选一种酱。');
  w.sauce = sauce; w.step = 4;
}

function cheeseOrdersDone(w) { return w.served.length === w.config.portions.length; }
function cheeseOrderOverrun() { return loopOverrun('这一场的芝士面包订单都交齐了。', 'out', 'empty'); }
function batchReady(w) { return w.readyDough && w.balls === w.config.portions[w.served.length]; }
function ovenReady(w) { return w.heat >= 3; }
function cheeseDone(w) { return w.inOven && w.seconds >= (w.choices.size === '大颗' ? 20 : 10); }

function sawDecision(trace, key) {
  return trace.some((event) => event.kind === 'if' && event.key.endsWith('_' + key));
}

function hasDecisionInside(trace, loop, conditions) {
  const loops = new Set(trace.filter((event) => event.kind === 'until' && event.key.endsWith('_' + loop))
    .map(({ id }) => id));
  return trace.some((event) => event.kind === 'if' && conditions.some((condition) => event.key.endsWith('_' + condition)) &&
    event.parents.some(({ id }) => loops.has(id)));
}

function hasBranch(trace, key) {
  const events = trace.filter((event) => event.kind === 'if' && event.key.endsWith('_' + key));
  return events.some(({ pass }) => pass) && events.some(({ pass }) => !pass);
}

function activeUntil(trace, key) {
  const events = trace.filter((event) => event.kind === 'until' && event.key.endsWith('_' + key));
  return events.some(({ pass }) => pass) && events.some(({ pass }) => !pass);
}
