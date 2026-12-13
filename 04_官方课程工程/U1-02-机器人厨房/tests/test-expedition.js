const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const start = 'kc_start';
const type = (id, action) => action === 'no_action' ? 'kc_no_action' : `trip_${id}_${action}`;
const condition = (id, key) => type(id, 'is_' + key);
const repeat = (count, ...body) => ({ type: 'kc_repeat_n', count, body });
const until = (id, key, ...body) => ({ type: 'kc_repeat_until', condition: condition(id, key), body });
const branch = (id, key, yes, no) => ({
  type: 'kc_if_else', condition: condition(id, key),
  body: [type(id, yes)], otherwise: [type(id, no)],
});
const fixtures = Object.fromEntries([
  ['l09', (a, u, b) => [repeat(3, a('read'), a('rice'), b('salmon', 'salmon', 'plum'), a('shape'), a('pack'))]],
  ['l10', (a, u, b) => [repeat(2, a('paper'), u('soft', a('soak')), b('shrimp', 'shrimp', 'tofu'), a('wrap'))]],
  ['l11', (a, u, b) => [repeat(2, u('temp', b('hot', 'cool', 'heat')), a('spread'), u('edge', a('cook')), a('lift'))]],
  ['l12', (a, u) => [repeat(2, a('fold'), u('golden', a('bake')), a('flip'), u('golden', a('bake')), a('plate'))]],
  ['l13', (a, u, b) => [a('in'), u('ready', b('rotate', 'rotate', 'no_action'), a('bake')), a('out')]],
  ['l14', (a, u, b) => [a('start'), u('both', b('fluff', 'fluff', 'no_action'), b('grain', 'grain', 'no_action'),
    b('veg', 'veg', 'no_action'), b('both', 'no_action', 'steam')), a('plate')]],
  ['l15', (a, u, b) => [a('prep'), u('both', b('fish', 'fish', 'no_action'), b('veg', 'veg', 'no_action'), b('both', 'no_action', 'heat')),
    u('broth', a('broth')), a('add_rice'), u('rice', a('rice')), a('plate')]],
  ['l16', (a, u) => [u('mold', a('moisten')), repeat(2, a('base'), a('fill'), a('top'), a('plate'))]],
  ['l17', (a, u, b) => [u('empty', a('read'), a('tortilla'), b('beans', 'beans', 'meat'), b('spicy', 'spicy', 'mild'), a('serve'))]],
  ['l18', (a, u) => [u('empty', a('mix'), u('enough', a('shape')), u('hot', a('preheat')), a('slide'), u('cooked', a('bake')), a('out'))]],
].map(([id, make]) => [id, [start, ...make((key) => type(id, key), (...args) => until(id, ...args), (...args) => branch(id, ...args))]]));

function guideProgram(id, nodes) {
  return nodes.map((node) => {
    if (typeof node === 'string') return type(id, node);
    if (node.kind === 'repeat') return repeat(node.count, ...guideProgram(id, node.body));
    if (node.kind === 'until') return until(id, node.condition, ...guideProgram(id, node.body));
    assert.equal(node.kind, 'if');
    return branch(id, node.condition, node.yes, node.no);
  });
}

function stepProgram(page) {
  return page.evaluate(() => {
    const button = document.querySelector('#btnStep');
    const { runner, state } = window.__P1__;
    for (let i = 0; i < 405 && !runner.state.done && !runner.state.waiting; i++) button.click();
    return { verdict: state.verdict, waiting: runner.state.waiting, served: state.world.served };
  });
}

async function chooseOrder(page, value) {
  await page.waitForSelector('.order-dialog[open]');
  await page.evaluate((selection) => {
    const button = [...document.querySelectorAll('.order-dialog[open] button')].find((item) => item.value === selection);
    if (!button) throw new Error('missing order button: ' + selection);
    button.click();
  }, value);
  await page.waitForFunction(() => !window.__P1__.runner.state.waiting);
}

async function verifyOrderOverrun(page, id, program, loadProgram) {
  const [first, outer] = program;
  await loadProgram(page, [first, outer.body[0], outer.body[0]]);
  const duplicate = await stepProgram(page);
  assert.match(duplicate.verdict.symptom, id === 'l10' ? /先卷好手上这一张/ : /备一次面团/);
  assert.equal(duplicate.served.length, 0);
  if (id === 'l10') {
    await loadProgram(page, [...program, outer.body[0]]);
    for (const value of ['虾', '豆腐']) {
      assert.equal((await stepProgram(page)).waiting.id, 'customerOrder');
      await chooseOrder(page, value);
    }
    const afterLoop = await stepProgram(page);
    assert.match(afterLoop.verdict.symptom, /两卷鲜春卷已经上桌/);
    assert.doesNotMatch(afterLoop.verdict.guide, /第 3 次|改成「重复/);

    await loadProgram(page, [first, repeat(2, repeat(2, ...outer.body))]);
    for (const value of ['虾', '豆腐']) {
      assert.equal((await stepProgram(page)).waiting.id, 'customerOrder');
      await chooseOrder(page, value);
    }
    const nested = await stepProgram(page);
    assert.equal(nested.served.length, 2);
    assert.equal(nested.verdict.title, '循环多跑了一次');
    assert.match(nested.verdict.guide, /内外两层/);
    assert.doesNotMatch(nested.verdict.guide, /改成「重复/);
    assert.ok(await page.$('#ws g.trip_l10_paper.kc-blamed'));
  }
  await loadProgram(page, [first, repeat(3, ...outer.body)]);
  if (id === 'l10') {
    for (const value of ['虾', '豆腐']) {
      assert.equal((await stepProgram(page)).waiting.id, 'customerOrder');
      await chooseOrder(page, value);
    }
  }
  const stopped = await stepProgram(page);
  assert.equal(stopped.served.length, 2);
  assert.equal(stopped.waiting, null);
  assert.equal(stopped.verdict.title, '循环多跑了一次');
  assert.match(stopped.verdict.symptom, id === 'l10' ? /两卷鲜春卷已经上桌/ : /芝士面包订单都交齐/);
  assert.match(stopped.verdict.guide, /第 3 次/);
  assert.match(stopped.verdict.guide, id === 'l10' ? /改成「重复 2 次」/ : /「重复到」.*「决赛订单全部交齐」/);
  assert.equal(await page.evaluate(() => {
    const { topBlock, state } = window.__P1__;
    const repeatBlock = topBlock().getNextBlock();
    return state.verdict.blameId === repeatBlock.id && repeatBlock.getSvgRoot().classList.contains('kc-blamed');
  }), true);
  assert.match(await page.$eval('#resultBody .res-where', (el) => el.textContent), /这层循环 · 查看积木/);
}

async function verifyStationFeedback(page, id, program, loadProgram) {
  const a = (action) => type(id, action);
  const fish = [start, a('prep'), a('heat'), a('heat'), a('fish')];
  const scenarios = {
    l11: [[[start, a('spread')], /锅太凉/, /锅温正合适/, 'spread']],
    l12: [[[start, a('fold'), a('flip')], /第一面还没烙到金黄/, /再翻一次/, 'flip']],
    l13: [[[start, a('in'), a('bake'), a('rotate'), a('rotate')], /已经转过半圈/, /两半都熟/, 'rotate']],
    l14: [[[start, a('start'), a('steam'), a('steam'), a('steam')], /麦粒蒸到两格/, /麦粒该拨松了/, 'steam']],
    l15: [[[start, a('add_rice')], /鱼和菜还没全部盛出/, /再放米/, 'add_rice'],
      [[...program.filter((item) => item.condition !== condition(id, 'broth'))], /汤底还不够煮饭/, /先补到/, 'add_rice'],
      [[start, a('prep'), a('fish')], /鱼还没熟/, /鱼熟了还在锅里/, 'fish'],
      [[...fish, a('fish')], /鱼已经盛出来了/, /只盛一次/, 'fish'],
      [[...program.filter((item) => item !== a('add_rice'))], /还没放米/, /放一份米/, 'rice'],
      [[...program.slice(0, -2), a('add_rice')], /已经放了一份米/, /放一次米/, 'add_rice'],
      [[...program.slice(0, -1), a('rice')], /米饭已经吸足汤/, /重复到.*米饭吸足了汤/, 'rice']],
    l16: [[[start, a('base')], /土豆泥太干/, /土豆泥可以塑形/, 'base']],
    l18: [[[start, a('mix'), a('shape'), a('shape'), a('shape')], /这一盘要 2 个，已经搓够了/, /这一盘的数量够了/, 'shape']],
  };
  const check = async (items, expected, guide, action, orders = []) => {
    await loadProgram(page, items);
    for (const order of orders) {
      assert.equal((await stepProgram(page)).waiting.id, 'customerOrder');
      await chooseOrder(page, order);
    }
    const { verdict } = await stepProgram(page);
    assert.equal(verdict.ok, false, id);
    assert.match(verdict.symptom, expected, id);
    assert.match(verdict.guide, guide, id);
    if (action) assert.ok(await page.$('#ws g.' + a(action) + '.kc-blamed'), id);
    return verdict;
  };
  for (const values of scenarios[id] ?? []) await check(...values);
  if (id === 'l14') {
    assert.equal(await page.$eval('[data-stage-metric="grain-heat"] dd', (node) => node.textContent), '可拨松');
  }

  if (id === 'l17') {
    const taco = [start, a('read'), a('tortilla')];
    await check([...taco, a('meat'), a('mild'), a('serve')], /要豆馅.*肉馅/, /当前订单要豆馅/, 'serve', ['豆馅 · 不辣']);
    await check([...taco, a('beans'), a('spicy'), a('serve')], /要不辣.*辣酱/, /当前订单要辣/, 'serve', ['豆馅 · 不辣']);
  }
  const fixedPortions = {
    l11: [[], program[1], '张'],
    l12: [[], program[1], '张'],
    l16: [[program[1]], program[2], '份'],
  }[id];
  if (fixedPortions) {
    const [before, loop, unit] = fixedPortions;
    await check([start, ...before, repeat(1, ...loop.body)], new RegExp('上桌 1 ' + unit + '，这次要做 2 ' + unit),
      /检查「重复 1 次」/);
    assert.ok(await page.$('#ws g.kc_repeat_n.kc-blamed'), id);
    const verdict = await check([start, ...before, repeat(3, ...loop.body)], /两.*已经上桌/, /第 3 次.*改成「重复 2 次」/);
    assert.equal(verdict.title, '循环多跑了一次', id);
    assert.ok(await page.$('#ws g.kc_repeat_n.kc-blamed'), id);
  }
  if (['l13', 'l14', 'l15'].includes(id)) {
    const verdict = await check([start, repeat(2, ...program.slice(1))], /已经.*上桌/, /第 2 次.*改成「重复 1 次」/);
    assert.equal(verdict.title, '循环多跑了一次', id);
    assert.ok(await page.$('#ws g.kc_repeat_n.kc-blamed'), id);
  }
  if (id === 'l11') {
    const prepare = program[1].body.slice(0, 2);
    const verdict = await check([start, ...prepare, repeat(4, a('cook'))], /饼边已经翘起来/, /第 3 次.*饼边已翘起/);
    assert.equal(verdict.title, '循环多跑了一次');
    assert.ok(await page.$('#ws g.kc_repeat_n.kc-blamed'));
  }
  if (id === 'l12') {
    const verdict = await check([start, repeat(2, a('fold'), repeat(4, a('bake')))],
      /第一面已经金黄/, /第 3 次.*朝下这面已金黄/);
    assert.equal(verdict.title, '循环多跑了一次');
    assert.equal(await page.evaluate(() => {
      const outer = window.__P1__.topBlock().getNextBlock();
      const inner = outer.getInputTargetBlock('DO').getNextBlock();
      return window.__P1__.state.verdict.blameId === inner.id;
    }), true);
  }
  if (id === 'l18') {
    const verdict = await check([start, a('mix'), repeat(3, a('shape'))], /已经搓够了/, /第 3 次.*这一盘的数量够了/);
    assert.equal(verdict.title, '循环多跑了一次');
    assert.ok(await page.$('#ws g.kc_repeat_n.kc-blamed'));
    await check([start, repeat(1, ...program[1].body)], /上桌 1 盘，这次要做 2 盘/, /决赛订单全部交齐/);
    assert.ok(await page.$('#ws g.kc_repeat_n.kc-blamed'));
    await check([...program, a('slide')], /芝士面包订单都交齐了/, /决赛订单全部交齐/, 'slide');
  }
  if (id === 'l17') {
    const orders = new Array(4).fill('豆馅 · 不辣');
    await check([start, repeat(1, ...program[1].body)], /上桌 1 份，这次要做 4 份/,
      /重复到.*队伍里的订单做完了/, null, orders.slice(0, 1));
    const verdict = await check([start, repeat(5, ...program[1].body)], /塔可都交齐了/,
      /第 5 次.*队伍里的订单做完了/, null, orders);
    assert.equal(verdict.title, '循环多跑了一次');
    assert.ok(await page.$('#ws g.kc_repeat_n.kc-blamed'));
  }
}

async function verifyImprovedCreative({ open, openEditor, loadProgram, capture }) {
  const page = await open(1024, 768, true, '#l08');
  for (const value of ['鸡蛋', '玉米', '翻炒', '按客人口味调味']) {
    await page.click(`.recipe-options input[value="${value}"] + span`);
  }
  assert.match(await page.$eval('.recipe-note', (el) => el.textContent), /鸡蛋＋玉米.*翻炒.*客人口味/);
  await capture(page, 'creative-planner-ipad');
  await openEditor(page);
  const order = (yes, no) => ({ type: 'kc_if_else', condition: 'kc_order_sweet', body: [yes], otherwise: [no] });
  const prepare = [start, 'kc_pour_oil', 'kc_add_egg', 'kc_add_corn',
    { type: 'kc_repeat_until', condition: 'kc_egg_golden', body: ['kc_stir_creative'] }];
  for (const [selection, yes, no, works] of [
    ['sweet', 'kc_add_salt', 'kc_add_sugar', false],
    ['sweet', 'kc_add_sugar', 'kc_add_salt', true],
    ['salty', 'kc_add_sugar', 'kc_add_salt', true],
  ]) {
    await loadProgram(page, [...prepare, order(yes, no), 'kc_serve']);
    assert.equal((await stepProgram(page)).waiting.id, 'flavor');
    await page.waitForSelector('dialog.order-dialog[open]');
    await page.evaluate((value) => {
      const button = [...document.querySelectorAll('.order-dialog button')].find((button) => button.value === value || button.dataset.order === value);
      if (!button) throw new Error('missing order button: ' + value);
      button.click();
    }, selection);
    await page.waitForFunction(() => !window.__P1__.runner.state.waiting);
    const { verdict } = await stepProgram(page);
    assert.equal(Boolean(verdict.needsName), works, JSON.stringify(verdict));
  }
  await page.close();
}

async function verifyExpedition(harness) {
  const { open, openEditor, loadProgram, capture } = harness;
  await verifyImprovedCreative(harness);
  for (const [id, program] of Object.entries(fixtures)) {
    const page = await open(1024, 768, true, '#' + id);
    const title = await page.$eval('#taskTitle', (el) => el.textContent);
    const notes = await page.$eval('.trip-page', (el) => ({
      intro: el.querySelector('.pilot-context').textContent,
      goal: el.querySelector('.trip-mission').textContent,
      location: el.querySelector('.trip-region').textContent,
      dish: el.querySelector('.trip-food-note h2').textContent,
      taste: el.querySelector('.trip-taste').textContent,
      recipe: el.querySelector('.trip-recipe h3').textContent,
      recipeSteps: el.querySelectorAll('.trip-recipe li').length,
      note: el.querySelector('.trip-recipe-note').textContent,
      map: el.querySelector('.country-map .map-land')?.getAttribute('d'),
      marker: el.querySelector('.country-map .map-pin')?.getAttribute('transform'),
      links: el.querySelectorAll('a').length,
    }));
    assert.equal(await page.$$('.pilot-brief .trip-notes > section').then((sections) => sections.length), 2, id);
    assert.equal(await page.$('.pilot-help .trip-notes'), null, id);
    const classroom = await page.$eval('.pilot-help', (el) => ({
      overview: el.querySelector('.pilot-overview').textContent,
      topics: [...el.querySelectorAll('.pilot-topic')].map((topic) => topic.textContent.trim()),
      question: el.querySelector('.pilot-think').textContent,
    }));
    assert.ok(classroom.overview && classroom.topics.length >= 2 && classroom.question.endsWith('？'), id);
    assert.match(notes.intro, /^第[一二三四五六七八九十]站，机器人阿厨来到.+，学习制作.+。$/);
    assert.ok(notes.goal.startsWith('这次要做') && notes.location && notes.taste && notes.map?.length > 70 && notes.marker, id);
    assert.equal(notes.recipe, notes.dish.split(' · ')[0] + '的做法', id);
    assert.equal(notes.recipeSteps, 3, id);
    assert.match(notes.note, /^注意/);
    assert.equal(notes.links, 0, id);
    assert.equal(await page.$eval('.task-reference', (el) => el.open), false, id);
    assert.equal(await page.$eval('.task-reference summary', (el) => el.textContent), '参考解法', id);
    assert.ok(await page.$eval('.trip-hero .trip-art', (el) => getComputedStyle(el).backgroundImage.startsWith('url("data:image/webp')));
    if (['l10', 'l14', 'l18'].includes(id)) await capture(page, id + '-country-food-ipad');
    await page.click('.task-reference summary');
    await page.waitForSelector('.task-reference[open] .pilot-flow svg', { visible: true });
    const guideFlow = await page.evaluate(() => window.__P1__.level.chapter.process.flow);
    assert.deepEqual([start, ...guideProgram(id, guideFlow)], program, id);
    assert.ok(await page.$$eval('.task-reference > div > ol > li', (nodes) => nodes.length >= 2), id);
    if (id === 'l10') {
      assert.equal(notes.dish, '鲜春卷 · Gỏi cuốn');
      assert.match(await page.$eval('.trip-recipe', (el) => el.textContent), /米纸蘸水.*虾或豆腐.*往前卷紧/s);
      await capture(page, 'l10-process-ipad');
    }
    if (id === 'l13') {
      assert.equal(title, '别把披萨烤糊了');
      assert.match(notes.goal, /右侧炉火更旺.*右半边比左半边更熟.*立刻把披萨转半圈/);
      assert.match(await page.$eval('.task-reference .pilot-flow svg', (el) => el.textContent.replace(/\s+/g, '')),
        /送一个披萨入炉.*披萨两半都熟了.*右半边比左半边更熟.*烤5秒.*取出一个披萨/s);
      assert.equal(await page.$$eval('.task-reference > div > ol > li', (nodes) => nodes.length), 5);
      assert.doesNotMatch(await page.$eval('#taskPage', (el) => el.textContent), /掉头/);
    }
    assert.equal(Boolean(await page.$('#taskPage > .stage-story')), id === 'l09');
    if (id === 'l09') {
      assert.equal(await page.$('.pilot-brief .stage-story'), null);
      assert.match(await page.$eval('#taskPage > .stage-story p', (el) => el.textContent),
        /小厨星.*全球美食挑战的第一站在日本.*全球小厨神/);
      assert.match(await page.$eval('#taskPage > .stage-story h2', (el) => el.textContent), /一封来自远方的邀请函/);
      assert.ok(await page.$eval('.stage-story img', (el) => el.naturalWidth > 0));
      await capture(page, 'world-food-01-ipad');
    }
    const picks = { l16: ['牛油果', '方形'], l18: ['大颗', '双排摆盘'] }[id];
    if (picks) {
      assert.ok(await page.$eval('#startCode', (button) => button.disabled));
      for (const value of picks) await page.click(`.recipe-options input[value="${value}"] + span`);
    }
    await openEditor(page);
    assert.equal(await page.$eval('#stageTitle', (el) => el.textContent), title, id);
    await page.click('#btnTaskHelp');
    assert.deepEqual(await page.$eval('.task-help', (el) => ({
      overview: el.querySelector('.pilot-overview').textContent,
      topics: [...el.querySelectorAll('.pilot-topic')].map((topic) => topic.textContent.trim()),
      question: el.querySelector('.pilot-think').textContent,
    })), classroom, id);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.task-help', { hidden: true });
    if (id === 'l09') {
      const { from, to } = await page.evaluate(() => {
        const bounds = (selector) => document.querySelector(selector).getBoundingClientRect();
        const module = bounds('#ws .blocklyFlyout g.trip_l09_read .blocklyPath');
        const start = bounds('#ws g.kc_start .blocklyPath');
        return { from: [module.left + 29, module.top + 20], to: [start.left + 29, start.bottom + 9] };
      });
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.mouse.move(...to, { steps: 12 });
      await page.mouse.up();
      await page.waitForFunction(() => window.__P1__.topBlock()?.getNextBlock()?.type === 'trip_l09_read');
      await page.click('#btnStep');
      await page.waitForSelector('.live-kitchen.wait');
      await chooseOrder(page, '梅干');
      assert.match(await page.$eval('#resultBody', (el) => el.textContent), /还有菜没做完/);
    }
    if (id === 'l13') {
      await page.click('#btnTaskHelp');
      assert.match(await page.$eval('.task-help', (el) => el.textContent), /右侧炉火更旺.*立刻把披萨转半圈/s);
      await page.keyboard.press('Escape');
      await page.waitForSelector('dialog', {hidden:true});
      assert.equal(await page.evaluate(() => window.__P1__.workspace.getAllBlocks(false).length),
        1 + await page.evaluate(() => window.__P1__.level.starter.length));
      assert.match((await stepProgram(page)).verdict.symptom, /还没烤好|烤糊/);
    }
    if (id !== 'l09' && id !== 'l10') await verifyStationFeedback(page, id, program, loadProgram);
    if (id === 'l11') {
      await loadProgram(page, [start, 'trip_l11_heat', ...program.slice(1)]);
      const alternateFailure = await stepProgram(page);
      assert.match(alternateFailure.verdict.title, /热锅开局/);
      assert.match(alternateFailure.verdict.symptom, /已经太热了/);
      assert.match(alternateFailure.verdict.guide, /等它凉 1 秒/);
      assert.equal(await page.$eval('#levelStars', (el) => el.classList.contains('earned')), false);
    }
    if (id === 'l10' || id === 'l18') await verifyOrderOverrun(page, id, program, loadProgram);
    await loadProgram(page, program);
    assert.equal(await page.$('.scenario-chip'), null);
    if (id === 'l13') {
      const rotation = await page.evaluate(() => {
        const { state, runner } = window.__P1__;
        const button = document.querySelector('#btnStep');
        while (!runner.state.done && !runner.state.trace.some((event) => event.key === 'trip_l13_bake')) button.click();
        const before = [...state.world.heat];
        while (!runner.state.done && !state.world.turned) button.click();
        return { before, after: [...state.world.heat] };
      });
      assert.deepEqual(rotation, { before: [1, 2], after: [2, 1] });
      const toolbox = await page.evaluate(() => window.__P1__.workspace.getToolbox().getFlyout()
        .getWorkspace().getTopBlocks(false).map(({ type }) => type));
      assert.equal(toolbox.filter((type) => type === 'kc_no_action' || type === 'trip_l13_look').length, 1);
      for (const type of ['kc_no_action', 'trip_l13_look']) {
        await loadProgram(page, [start, 'trip_l13_in', type, 'trip_l13_bake']);
        const skipped = await page.evaluate(() => {
          const { state } = window.__P1__;
          const step = document.querySelector('#btnStep');
          step.click();
          const before = structuredClone(state.world);
          step.click();
          return { before, after: state.world, motion: state.stageMotion, feedback: state.trace.seen };
        });
        assert.deepEqual(skipped.before, skipped.after);
        assert.equal(skipped.motion, '');
        assert.match(skipped.feedback, /什么也不做/);
      }
      await loadProgram(page, program);
    }
    let second;
    if (id === 'l09') {
      await page.click('#btnRun');
      const picks = ['梅干', '鲑鱼', '梅干'];
      for (const [index, pick] of picks.entries()) {
        await page.waitForSelector('.order-dialog[open]');
        assert.match(await page.$eval('.order-dialog[open] h2', (el) => el.textContent), new RegExp('第 ' + (index + 1) + ' 位顾客'));
        if (index === 0) await capture(page, 'world-food-order-ipad');
        await chooseOrder(page, pick);
        if (index === 0) {
          await page.waitForSelector('.live-kitchen.work .prop-disk.rice');
        }
      }
      await page.waitForFunction(() => window.__P1__.state.verdict?.ok && !window.__P1__.state.playback, { timeout: 15000 });
      assert.deepEqual(await page.evaluate(() => window.__P1__.state.world.served), picks.map((pick) => pick + '饭团'));
      assert.equal((await page.$$('.finished-token')).length, 3);
      await page.click('.win-dialog button[value="continue"]');
      await page.waitForSelector('.win-dialog', { hidden: true });
      await capture(page, 'world-food-live-stage-ipad');
      await loadProgram(page, program);
      for (let i = 0; i < 3; i++) {
        assert.equal((await stepProgram(page)).waiting.id, 'customerOrder');
        await chooseOrder(page, '鲑鱼');
      }
      second = await stepProgram(page);
      assert.deepEqual(second.served, ['鲑鱼饭团', '鲑鱼饭团', '鲑鱼饭团']);
    } else {
      const options = { l10: ['豆腐', '豆腐'], l17: ['肉馅 · 加辣', '肉馅 · 加辣', '豆馅 · 不辣', '豆馅 · 加辣'] }[id] ?? [];
      for (const value of options) {
        assert.equal((await stepProgram(page)).waiting.id, 'customerOrder');
        await chooseOrder(page, value);
      }
      second = await stepProgram(page);
      if (!options.length && id !== 'l18') {
        assert.match(await page.$eval('#resultBody', (el) => el.textContent), /同一份程序也通过了/);
      }
      if (id === 'l14') await capture(page, 'world-food-06-stage-ipad');
    }
    if (id === 'l18') {
      assert.equal(second.verdict?.needsName, true, JSON.stringify(second.verdict));
      assert.ok(second.served.every((platter) => platter.includes('大颗') && platter.includes('双排摆盘')));
      await page.type('#dishName', '星星芝士面包');
      await page.click('.dish-form button');
      await page.waitForSelector('.trip-finale');
      await capture(page, 'world-food-finale-ipad');
    } else {
      assert.equal(second.verdict?.ok, true, id + ' second case ' + JSON.stringify(second.verdict));
    }
    if (id === 'l16') {
      assert.ok(second.served.every((dish) => dish.includes('方形牛油果')));
      assert.equal(await page.$$('.trip-plate .stack.square.avocado').then((nodes) => nodes.length), 2);
    }
    assert.equal(await page.$eval('#levelStars', (el) => el.classList.contains('earned')), true, id);
    await page.reload();
    await page.waitForSelector('#startCode');
    if (picks) assert.deepEqual(await page.$$eval('.recipe-options input:checked', (nodes) => nodes.map((node) => node.value)), picks);
    await openEditor(page);
    assert.ok(await page.evaluate(() => window.__P1__.workspace.getAllBlocks(false).length > 3), id);
    await page.close();
    console.log('PASS ' + id + ' one run completes the selected orders or checks both setups; progress restores');
  }

  const map = await open(1180, 820, false, '');
  assert.match(await map.$eval('.trip-passport summary', (el) => el.textContent), /10\/10/);
  await map.click('.trip-passport summary');
  assert.equal((await map.$$('.trip-passport li')).length, 10);
  await map.close();

  const mobile = await open(390, 844, true, '#l09');
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.ok(await mobile.evaluate(() => document.querySelector('.trip-food-note').getBoundingClientRect().top >
    document.querySelector('.trip-country').getBoundingClientRect().bottom));

  await mobile.click('.task-reference summary');
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await openEditor(mobile);
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.close();
}

async function verifyOfflineExpedition(browser) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (!/^(file:|data:)/.test(request.url())) errors.push('unexpected online request: ' + request.url());
  });
  try {
    await page.setViewport({ width: 1024, height: 768, hasTouch: true, isMobile: true });
    await page.setOfflineMode(true);
    await page.goto(pathToFileURL(path.join(__dirname, '../dist/u1-02.html')).href);
    assert.equal((await page.$$('.course-card')).length, 18);
    assert.equal(await page.$('a.wordmark'), null);
    assert.match(await page.$eval('#blocklyLicense', (el) => el.textContent), /Apache License/);
    await page.click('.course-card[href="#l09"]');
    await page.waitForSelector('.stage-story img', { visible: true });
    await page.waitForSelector('.country-map svg', { visible: true });
    assert.ok(await page.$eval('.trip-hero .trip-art', (el) => getComputedStyle(el).backgroundImage.startsWith('url("data:image/webp')));
    await page.click('#startCode');
    await page.waitForSelector('.blocklyFlyout .blocklyDraggable', { visible: true });
    await page.click('.wordmark');
    await page.waitForSelector('.trip-passport', { visible: true });
    await page.click('.course-card[href="#l18"]');
    await page.waitForSelector('.trip-hero .trip-art', { visible: true });
    assert.ok(await page.$eval('.trip-hero .trip-art', (el) => getComputedStyle(el).backgroundImage.startsWith('url("data:image/webp')));
    await page.click('.wordmark');
    await page.waitForSelector('.trip-passport', { visible: true });
    assert.equal((await page.$$('.course-card')).length, 18);
    assert.equal(await page.$('a[href="index.html"]'), null);
    await page.click('.course-card[href="#l08"]');
    await page.waitForSelector('.recipe-planner', { visible: true });
    assert.deepEqual(errors, []);
    console.log('PASS standalone 18-level entry and return, embedded maps and license, editor and zero external requests');
  } finally {
    await page.close();
  }
}

module.exports = { verifyExpedition, verifyOfflineExpedition };
