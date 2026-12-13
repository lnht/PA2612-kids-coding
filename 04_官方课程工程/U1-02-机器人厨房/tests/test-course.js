const assert = require('node:assert/strict');

const start = 'kc_start';
const serve = 'kc_serve';
const cook = [start, 'kc_pour_oil'];
const burger = [start, 'kc_add_bottom_bun', 'kc_add_patty', 'kc_add_lettuce', 'kc_add_cheese', 'kc_add_top_bun', serve];
const friedRice = (count) => [...cook, 'kc_add_rice', 'kc_add_egg', { type: 'kc_repeat_n', count, action: 'kc_stir_rice' }, serve];
const boil = { type: 'kc_repeat_until', condition: 'kc_pork_boiled', action: 'kc_boil_pork' };
const pork = [start, 'kc_add_pork', boil, 'kc_pork_to_board', 'kc_slice_pork', 'kc_pour_oil', 'kc_add_pork_slices',
  { type: 'kc_repeat_until', condition: 'kc_pork_curled', action: 'kc_stir_pork' }, serve];
const creativeStir = 'kc_stir_creative';
const creativeUntil = { type: 'kc_repeat_until', condition: 'kc_all_food_ready', action: creativeStir };
const creativeFoods = ['kc_add_egg', 'kc_add_tomato', 'kc_add_pork_slices'];
const order = {
  type: 'kc_if_else', condition: 'kc_order_sweet', body: ['kc_add_sugar'], otherwise: ['kc_add_salt'],
};

async function runOnce(page) {
  await page.click('#btnRun');
  await page.waitForFunction(() => window.__P1__.state.verdict && !window.__P1__.state.playback, { timeout: 15000 });
}

async function stepToEnd(page) {
  for (let i = 0; i < 80 && !await page.$('#resultBody .feedback'); i++) await page.click('#btnStep');
  await page.waitForSelector('#resultBody .feedback');
}

async function closeWin(page) {
  await page.waitForSelector('.win-dialog[open]', { visible: true });
  await page.click('.win-dialog button[value="continue"]');
  await page.waitForSelector('.win-dialog', { hidden: true });
}

async function traceWithoutIds(page) {
  return page.evaluate(() => window.__P1__.runner.state.trace.map(({ kind, key, pass, ok, count, parents }) =>
    [kind, key, pass, ok, count, parents?.map(({ branch }) => branch)]));
}

async function dragAction(page, label, blockCount) {
  const { from, to } = await page.evaluate((name) => {
    const startBlock = document.querySelector('#ws g.kc_start');
    const chain = [startBlock, ...startBlock.querySelectorAll('g.blocklyBlock')];
    const palette = [...document.querySelectorAll('#ws .blocklyFlyout g.blocklyBlock')]
      .find((block) => block.textContent.trim() === name);
    const source = palette.querySelector('.blocklyPath').getBoundingClientRect();
    const target = chain.at(-1).querySelector('.blocklyPath').getBoundingClientRect();
    return { from: [source.left + 29, source.top + 20], to: [target.left + 29, target.bottom + 9] };
  }, label);
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 12 });
  await page.mouse.up();
  await page.waitForFunction((count) => document.querySelectorAll('#ws g.kc_start g.blocklyBlock').length === count - 1,
    { timeout: 4000 }, blockCount);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function verifyCourse({ open, loadProgram, openEditor, capture, text, correct, eggLoop, tomatoLoop, browser, offline }) {
  const map = await open(1180, 820, true, '');
  const courseURL = new URL(map.url());
  assert.deepEqual(await map.$$eval('.course-stars', (nodes) => nodes.map((node) => node.querySelectorAll('.icon').length)),
    [1, 1, 2, 2, 3, 3, 3, 3, ...Array(10).fill(3)]);
  assert.equal(await text(map, '#mapTitle'), '机器人厨房');
  assert.equal(await map.$$eval('a.course-card', (cards) => cards.length), 18);
  assert.match(await text(map, '.course-card[href="#l08"]'), /第 8 关.*创意菜/s);
  assert.deepEqual(await map.$$eval('.course-art', (images) =>
    images.map((image) => getComputedStyle(image).opacity)), Array(8).fill('1'));
  assert.equal(await map.$('#ws svg'), null);
  await capture(map, 'course-map-ipad');
  await map.click('a[href="#l01"].course-card');
  await map.waitForSelector('#taskTitle', { visible: true });
  assert.equal(await text(map, '#taskTitle'), '汉堡包');
  assert.match(await text(map, '#conceptTitle'), /顺序/);
  assert.equal(await map.$$eval('.concept-preview g.blocklyBlock', (nodes) => nodes.length), 3);
  assert.match(await text(map, '#startCode'), /去编程/);
  await openEditor(map);
  assert.equal(await text(map, '#stageTitle'), '汉堡包');
  await loadProgram(map, [start, 'kc_add_bottom_bun', 'kc_add_lettuce', serve]);
  await stepToEnd(map);
  assert.match(await text(map, '#resultBody'), /第 2 层放了生菜/);
  await loadProgram(map, burger);
  await runOnce(map);
  assert.match(await text(map, '#resultBody'), /五层顺序正确/);
  const full = await traceWithoutIds(map);
  assert.equal(await map.evaluate(() => document.activeElement.value), 'next');
  await closeWin(map);
  await runOnce(map);
  assert.match(await text(map, '.win-gain'), /本关已获 1 颗星/);
  assert.equal(await text(map, '#totalCount'), '3');
  await closeWin(map);
  await loadProgram(map, burger);
  await stepToEnd(map);
  assert.deepEqual(await traceWithoutIds(map), full);
  assert.equal(await map.$('.win-dialog'), null);
  await map.click('.wordmark');
  await map.waitForSelector('#mapTitle', { visible: true });
  assert.equal(await map.$('#ws svg'), null);
  assert.deepEqual(await map.$$eval('.map-section-head', (nodes) => nodes.map((node) => node.textContent.trim())),
    ['烹饪学校已通过 1/3 关', 'Yummy 餐厅已通过 1/5 关', '全球美食挑战已通过 0/10 关']);
  assert.match(await text(map, '.map-intro a'), /回到第 1 关/);
  await map.click('.map-intro a');
  await map.waitForSelector('#taskTitle', { visible: true });
  await openEditor(map);
  assert.equal(await map.evaluate(() => window.__P1__.workspace.getAllBlocks(false).length), burger.length);
  await map.close();
  console.log('PASS map includes the eight original levels and ten expedition levels, lazy editor, burger layering, direct return, repeated reward and execution parity');

  const rice = await open(1280, 800, false, '#l02');
  await openEditor(rice);
  await loadProgram(rice, [start, 'kc_add_salt']);
  await stepToEnd(rice);
  assert.match(await text(rice, '#resultBody'), /这块积木在这一关不能用/);
  await loadProgram(rice, friedRice(6));
  await stepToEnd(rice);
  assert.match(await text(rice, '#resultBody'), /已经炒了 6 下，还差 2 下/);
  await loadProgram(rice, [...cook, 'kc_add_rice', 'kc_add_egg', ...Array(8).fill('kc_stir_rice'), serve]);
  await stepToEnd(rice);
  assert.match(await text(rice, '#resultBody'), /炒饭做好了，再试试循环/);
  await loadProgram(rice, friedRice(8));
  await runOnce(rice);
  await closeWin(rice);
  assert.equal(await text(rice, '[data-stage-metric="rice-stirs"] dd'), '8 / 8 下');
  assert.equal(await rice.evaluate(() => window.__P1__.runner.state.trace.find((event) => event.kind === 'repeatEnd').count), 8);
  await rice.reload();
  await openEditor(rice);
  assert.equal(await rice.evaluate(() => window.__P1__.workspace.getAllBlocks(false).find((block) => block.type === 'kc_repeat_n').getFieldValue('N')), 8);
  assert.ok(await rice.$('#levelStars.earned'));
  await rice.close();
  console.log('PASS fried rice exact 8-count loop, undercount, manually repeated rejection, and saved parameter + stars after refresh');

  const eggs = await open(1024, 768, true, '#l03');
  await openEditor(eggs);
  assert.equal(await text(eggs, '#stageTitle'), '炒鸡蛋');
  await loadProgram(eggs, [...cook, 'kc_add_egg', ...Array(4).fill('kc_stir_egg'), eggLoop, serve]);
  await stepToEnd(eggs);
  assert.match(await text(eggs, '#resultBody'), /鸡蛋还没变金黄时进入/);
  await loadProgram(eggs, [...cook, 'kc_add_egg', eggLoop, serve]);
  await stepToEnd(eggs);
  await closeWin(eggs);
  assert.match(await text(eggs, '#resultBody'), /大份.*翻炒 6 次/);
  assert.equal(await eggs.evaluate(() => window.__P1__.runner.state.trace.filter((event) => event.key === 'stir_egg').length), 4);
  assert.equal(await eggs.$('[data-scenario]'), null);
  await eggs.evaluate(() => {
    const { workspace } = window.__P1__;
    const detached = workspace.newBlock('kc_stir_egg');
    detached.initSvg();
    detached.render();
    detached.moveBy(310, 190);
  });
  await eggs.waitForFunction(() => window.__P1__.workspace.getTopBlocks(false).length === 2);
  assert.match(await text(eggs, '#resultBody'), /大份.*翻炒 6 次/);
  await capture(eggs, 'course-egg-ipad');
  await eggs.evaluate(() => {
    const { workspace } = window.__P1__;
    workspace.getAllBlocks(false).find((block) => block.type === 'kc_serve').dispose(false);
  });
  await eggs.waitForFunction(() => document.querySelector('#resultBody').textContent.includes('还没试跑'));
  assert.ok(await eggs.$('#levelStars.earned'));
  await eggs.close();
  console.log('PASS same egg program succeeds with 4 and 6 stirs, no-op loop rejection, detached blocks and edits handled');

  const tomatoes = await open(1180, 820, true);
  await openEditor(tomatoes);
  const softness = '[data-stage-metric="tomato-softness"] dd';
  assert.equal(await tomatoes.$(softness), null);
  const tomatoInPan = correct.slice(0, correct.indexOf(tomatoLoop));
  await loadProgram(tomatoes, tomatoInPan);
  await stepToEnd(tomatoes);
  assert.equal(await text(tomatoes, softness), '还没变软');
  await loadProgram(tomatoes, [...tomatoInPan, tomatoLoop]);
  await stepToEnd(tomatoes);
  assert.equal(await text(tomatoes, softness), '已变软');
  const unrolled = correct.flatMap((item) => item === eggLoop ? Array(5).fill('kc_stir_egg') : item === tomatoLoop ? Array(4).fill('kc_stir_tomato') : [item]);
  await loadProgram(tomatoes, unrolled);
  await stepToEnd(tomatoes);
  assert.match(await text(tomatoes, '#resultBody'), /菜做好了，还差一段循环.*鸡蛋/s);
  assert.ok(await tomatoes.$('.served-dish'));
  await loadProgram(tomatoes, correct.flatMap((item) => item === tomatoLoop ? Array(4).fill('kc_stir_tomato') : [item]));
  await stepToEnd(tomatoes);
  assert.match(await text(tomatoes, '#resultBody'), /菜做好了，还差一段循环.*西红柿/s);
  await tomatoes.close();
  console.log('PASS tomato-egg scoring requires both effective loops before their respective stage changes');

  const meat = await open(1024, 768, true, '#l05');
  await openEditor(meat);
  await loadProgram(meat, [start, 'kc_slice_pork']);
  await stepToEnd(meat);
  assert.match(await text(meat, '#resultBody'), /肉还没在砧板上/);
  await loadProgram(meat, [start, 'kc_add_pork', 'kc_boil_pork', 'kc_pork_to_board']);
  await stepToEnd(meat);
  assert.match(await text(meat, '#resultBody'), /肉还没煮好/);
  await loadProgram(meat, pork.flatMap((item) => item === boil ? Array(3).fill('kc_boil_pork') : [item]));
  await stepToEnd(meat);
  assert.match(await text(meat, '#resultBody'), /再看看煮肉这段/);
  await loadProgram(meat, pork);
  await runOnce(meat);
  await closeWin(meat);
  assert.match(await text(meat, '#resultBody'), /回锅肉可以上桌了/);
  await meat.close();
  console.log('PASS combined pork recipe, prep constraints, mandatory loops and plating');

  const orders = await open(1024, 768, true, '#l06');
  assert.match(await text(orders, '#conceptTitle'), /如果／否则/);
  assert.ok(await orders.$('.concept-preview .kc_if_else'));
  await openEditor(orders);
  const prepEgg = ['kc_pour_oil', 'kc_add_egg', eggLoop];
  await loadProgram(orders, [start, ...prepEgg, { ...order, otherwise: ['kc_add_sugar'] }, serve]);
  for (let i = 0; i < 25 && !await orders.$('.order-dialog[open]'); i++) await orders.tap('#btnStep');
  await orders.waitForSelector('.order-dialog[open]');
  await orders.click('.order-dialog button[value="salty"]');
  await orders.waitForFunction(() => document.querySelector('#resultBody').textContent.includes('走「否则」'));
  assert.equal(await orders.evaluate(() => window.__P1__.state.world.seasonings.length), 0);
  await stepToEnd(orders);
  assert.match(await text(orders, '#resultBody'), /口味和订单不一样/);
  await loadProgram(orders, [start, ...prepEgg, order, serve]);
  assert.equal(await orders.evaluate(() => {
    const area = document.querySelector('#ws').getBoundingClientRect();
    return window.__P1__.workspace.getAllBlocks(false).every((block) => block.getSvgRoot().getBoundingClientRect().right <= area.right);
  }), true, 'iPad horizontal if/else block should fit');
  await capture(orders, 'course-branch-ipad');
  await orders.click('#btnRun');
  await orders.waitForSelector('.order-dialog[open]');
  await orders.keyboard.press('Escape');
  await orders.waitForFunction(() => document.querySelector('#ptrLabel').textContent === '等待试跑');
  for (const flavor of ['sweet', 'salty']) {
    await orders.click('#btnRun');
    await orders.waitForSelector('.order-dialog[open]');
    assert.equal(await text(orders, '#ptrLabel'), '等待选择');
    assert.equal(await orders.evaluate(() => window.__P1__.state.world.seasonings.length), 0);
    await orders.click(`.order-dialog button[value="${flavor}"]`);
    await orders.waitForFunction(() => window.__P1__.state.verdict && !window.__P1__.state.playback);
    assert.deepEqual(await orders.evaluate(() => window.__P1__.state.world.seasonings), [flavor === 'sweet' ? 'add_sugar' : 'add_salt']);
    assert.match(await text(orders, '#resultBody'), flavor === 'sweet' ? /甜口订单做好了/ : /咸口订单做好了/);
    await orders.waitForSelector('.win-dialog[open]');
    if (flavor === 'sweet') await closeWin(orders);
  }
  assert.equal(await orders.$('.scenario-chip'), null);
  assert.equal(await text(orders, '#totalCount'), '12');
  assert.equal(await orders.evaluate(() => document.activeElement.value), 'next');
  await orders.click('.win-dialog button[value="next"]');
  await orders.waitForFunction(() => location.hash === '#l07' && document.title.includes('两份炒蛋餐盒'));
  await orders.close();
  console.log('PASS sweet and salty scenarios, conditions after cooking, 12 stars and default next-level navigation');

  const lunch = await open(1024, 768, true, '#l07');
  assert.match(await text(lunch, '#conceptTitle'), /嵌套循环/);
  assert.ok(await lunch.$('.concept-preview .kc_repeat_n .kc_repeat_until'));
  await capture(lunch, 'course-nested-example');
  await openEditor(lunch);
  const box = [...prepEgg, 'kc_pack_box'];
  await loadProgram(lunch, [start, ...box, ...box]);
  await stepToEnd(lunch);
  assert.match(await text(lunch, '#resultBody'), /两盒做好了，再试试嵌套循环/);
  const nested = [start, { type: 'kc_repeat_n', count: 2, body: box }];
  await loadProgram(lunch, nested);
  assert.ok(await lunch.evaluate(() => {
    const area = document.querySelector('#ws').getBoundingClientRect();
    const palette = document.querySelector('.blocklyFlyout').getBoundingClientRect().width;
    const sharedPalette = parseFloat(getComputedStyle(document.querySelector('#codePage')).getPropertyValue('--palette-open-width'));
    return palette === sharedPalette && area.width - palette >= 300 &&
      window.__P1__.workspace.getAllBlocks(false).every((block) => block.getSvgRoot().getBoundingClientRect().right <= area.right);
  }), '1024px nested program fits beside the wider module column');
  assert.equal(await text(lunch, '#btnTaskHelp'), '任务说明');
  assert.ok(await lunch.$('#btnTaskHelp svg'));
  assert.equal(await text(lunch, '#codePage .palette-head h2'), '程序积木');
  await runOnce(lunch);
  assert.equal(await text(lunch, '[data-stage-metric="lunchbox-count"] dd'), '2 / 2 盒');
  assert.deepEqual(await lunch.evaluate(() => window.__P1__.state.world.lunchboxes.map(({ stirs }) => stirs)), [4, 6]);
  assert.equal(await lunch.$$eval('.lunchbox-tray > span', (boxes) => boxes.length), 2);
  await closeWin(lunch);
  assert.equal(await text(lunch, '#totalCount'), '15');
  await capture(lunch, 'course-nested-1024');
  await lunch.close();
  console.log('PASS one run packs two portions with distinct times, actual nesting, compact 1024px layout');

  const creative = await open(1024, 768, true, '#l08');
  await openEditor(creative);
  assert.equal(await text(creative, '#taskTitle'), '创意菜');
  assert.equal(await text(creative, '[data-stage-metric="ingredients-ready"] dd'), '0 / 2 种');

  await loadProgram(creative, [...cook, 'kc_add_tomato', creativeUntil, serve]);
  await stepToEnd(creative);
  assert.match(await text(creative, '#resultBody'), /你选了西红柿。再选一种不同的食材/);
  assert.equal(await creative.$('#dishName'), null);

  await loadProgram(creative, [...cook, 'kc_add_egg', { type: 'kc_repeat_n', count: 5, action: creativeStir }, 'kc_add_tomato', serve]);
  await stepToEnd(creative);
  assert.match(await text(creative, '#resultBody'), /西红柿还没熟/);
  assert.ok(await creative.$('.res-where'));

  await loadProgram(creative, [...cook, ...creativeFoods, creativeUntil]);
  await stepToEnd(creative);
  assert.match(await text(creative, '#resultBody'), /最后把菜装盘/);

  await loadProgram(creative, [...cook, ...creativeFoods, creativeUntil, serve]);
  await runOnce(creative);
  assert.equal(await text(creative, '#ptrLabel'), '等待起菜名');
  assert.equal(await text(creative, '[data-stage-metric="ingredients-ready"][data-state="complete"] dd'), '3 / 3 种');
  assert.equal(await creative.$('[data-stage-metric="ingredients-waiting"]'), null);
  assert.equal(await text(creative, '#totalCount'), '15');
  assert.equal(await creative.$('.win-dialog'), null);
  await capture(creative, 'course-creative-name-ipad');
  await creative.type('#dishName', '   ');
  await creative.click('.dish-form button');
  assert.equal(await creative.$eval('#dishName', (input) => input.validity.customError), true);
  assert.equal(await text(creative, '#totalCount'), '15');
  await creative.evaluate(() => {
    const { workspace } = window.__P1__;
    workspace.getAllBlocks(false).find((block) => block.type === 'kc_serve').dispose(false);
  });
  await creative.waitForSelector('#dishName', { hidden: true });
  assert.equal(await text(creative, '#totalCount'), '15');

  await loadProgram(creative, [...cook, 'kc_add_pepper', 'kc_add_mushroom', 'kc_simmer_creative']);
  await stepToEnd(creative);
  assert.match(await text(creative, '#resultBody'), /先加一勺水/);

  const creativePairs = [
    { ingredients: ['kc_add_pork_slices', 'kc_add_egg'], steps: Array(5).fill(creativeStir), name: '<b>肉片炒蛋</b>' },
    { ingredients: ['kc_add_tomato', 'kc_add_pork_slices'], steps: [{ type: 'kc_repeat_n', count: 4, action: creativeStir }], name: '番茄肉片' },
    { ingredients: ['kc_add_pepper', 'kc_add_mushroom'], steps: ['kc_add_water',
      { ...creativeUntil, action: 'kc_simmer_creative' }, 'kc_add_salt', 'kc_mix_creative'], name: '青椒焖蘑菇' },
    { ingredients: ['kc_add_corn', 'kc_add_egg'], steps: [creativeUntil], name: '玉米炒蛋' },
    { ingredients: ['kc_add_tomato'], steps: [creativeUntil, 'kc_add_egg', creativeUntil], name: '番茄金蛋' },
  ];
  for (const [index, { ingredients, steps, name }] of creativePairs.entries()) {
    await loadProgram(creative, [...cook, ...ingredients, ...steps, serve]);
    await stepToEnd(creative);
    if (index === 4) {
      const transitions = await creative.evaluate(() => window.__P1__.runner.state.trace
        .filter((event) => (event.kind === 'until' && event.pass) || event.key === 'add_egg').map(({ key }) => key));
      assert.deepEqual(transitions, ['all_food_ready', 'add_egg', 'all_food_ready']);
    }
    await creative.type('#dishName', name);
    await creative.click('.dish-form button');
    await creative.waitForFunction(() => document.querySelector('#runStatus').dataset.state === 'passed');
    assert.equal(await text(creative, '#resultBody .dish-name'), name);
    assert.equal(await creative.$('#resultBody .dish-name b'), null);
    if (index === 0) {
      assert.equal(await text(creative, '.win-dialog .dish-name'), name);
      assert.equal(await text(creative, '.win-dialog button[value="next"]'), '下一关');
      await closeWin(creative);
    } else assert.equal(await creative.$('.win-dialog'), null);
    assert.equal(await text(creative, '#totalCount'), '18');
  }
  await creative.reload();
  await openEditor(creative);
  assert.match(await text(creative, '.last-dish'), /番茄金蛋/);
  assert.ok(await creative.$('#levelStars.earned'));
  assert.equal(await creative.evaluate(() => window.__P1__.workspace.getAllBlocks(false).length), 11);
  await creative.click('.wordmark');
  await creative.waitForSelector('#mapTitle', { visible: true });
  assert.deepEqual(await creative.$$eval('.map-section-head', (nodes) => nodes.slice(0, 2).map((node) => node.textContent.trim())),
    ['烹饪学校已通过 3/3 关', 'Yummy 餐厅已通过 5/5 关']);
  assert.equal(await creative.$$eval('.course-stars.earned', (nodes) => nodes.length), 8);
  await capture(creative, 'course-all-stars-ipad');
  await creative.close();
  console.log('PASS creative dish all combinations, staggered cooking, missing ingredients/plate, naming and save, 18 stars');

  const oldBrowser = await browser.createBrowserContext();
  try {
    const migrate = await oldBrowser.newPage();
    const draft = { blocks: { languageVersion: 0, blocks: [{ type: 'kc_start', next: { block: { type: 'kc_add_sugar' } } }] } };
    const legacy = JSON.stringify({ last: 'l07', levels: {
      l01: { stars: 3 }, l04: { stars: 3 }, l05: { stars: 3 }, l06: { stars: 3 },
      l07: { stars: 3, program: draft }, l08: { stars: 3, dishName: '旧菜名' },
    } });
    await migrate.evaluateOnNewDocument((previous) => {
      if (!localStorage.getItem('robot-kitchen.u1-02.v1')) localStorage.setItem('robot-kitchen.u1-02.v1', previous);
    }, legacy);
    await migrate.goto(courseURL.href);
    assert.equal(await text(migrate, '#totalCount'), '6');
    assert.match(await text(migrate, '.map-intro a'), /回到第 6 关/);
    await migrate.click('.map-intro a');
    await migrate.waitForSelector('#startCode', { visible: true });
    await openEditor(migrate);
    assert.equal(await migrate.evaluate(() => window.__P1__.topBlock().getNextBlock().type), 'kc_add_sugar');
    assert.equal(await migrate.$('#levelStars.earned'), null);
    assert.equal(await migrate.evaluate(() => localStorage.getItem('robot-kitchen.u1-02.v1')), legacy);
  } finally { await oldBrowser.close(); }
  console.log('PASS old saves preserved, compatible rewards mapped and sweet/salty draft restored without marking passed');

  const page = await browser.newPage();
  const external = [];
  const errors = [];
  page.on('request', (request) => {
    if (!/^(file:|data:)/.test(request.url())) external.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewport({ width: 1024, height: 768, hasTouch: true, isMobile: true });
  await page.setOfflineMode(true);
  await page.goto(offline);
  assert.equal(await text(page, '#mapTitle'), '机器人厨房');
  assert.equal(await page.evaluate(() => typeof window.__P1__), 'undefined');
  await capture(page, 'course-offline-map');
  await page.click('.course-card[href="#l01"]');
  await page.waitForSelector('#taskTitle', { visible: true });
  await openEditor(page);
  await page.click('#btnRun');
  assert.match(await text(page, '#resultBody'), /先把第一个积木接在/);
  const layers = ['放底面包', '放肉饼', '放生菜', '放芝士', '放顶面包', '装盘'];
  for (const [index, label] of layers.entries()) await dragAction(page, label, index + 2);
  await page.click('#btnRun');
  await closeWin(page);
  assert.match(await text(page, '#resultBody'), /五层顺序正确/);
  assert.equal(await text(page, '#totalCount'), '1');
  await page.click('#crumbBtn');
  await page.click('[data-level="l08"]');
  await page.waitForFunction(() => document.title.includes('创意菜'));
  await openEditor(page);
  const recipe = ['倒油', '打鸡蛋', '放西红柿', ...Array(5).fill('翻炒一次'), '装盘'];
  for (const [index, label] of recipe.entries()) await dragAction(page, label, index + 2);
  await page.click('#btnRun');
  await page.waitForSelector('#dishName');
  await page.type('#dishName', '离线番茄蛋');
  await page.click('.dish-form button');
  await closeWin(page);
  assert.match(await text(page, '#resultBody'), /离线番茄蛋/);
  assert.equal(await text(page, '#totalCount'), '4');
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS production single HTML offline with real drag, burger and creative dish runs, naming and stars');
}

module.exports = { verifyCourse };
