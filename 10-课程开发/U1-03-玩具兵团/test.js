const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const kitchenRequire = createRequire(require.resolve('../U1-02-机器人厨房/prototype-duolingo-scratch/package.json'));
const puppeteer = kitchenRequire('puppeteer-core');
const chrome = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const candidate = pathToFileURL(path.join(__dirname, 'u1-03.html')).href;
const root = (id) => '#ws [data-id="script-' + id + '"]';
const actor = (page, id) => page.$eval('.bridge-actor[data-actor="' + id + '"]', (node) => node.dataset.cell);
const trace = (page) => page.$$eval('.bridge-log li', (nodes) => nodes.map((node) => node.textContent));
const summary = (page) => page.$eval('#resultBody .res-head', (node) => node.textContent);
const hasFlag = (page) => page.$eval('.board-marker.flag', (node) => node.dataset.taken === 'true');
const workspaceRoots = '#ws svg.blocklySvg .blocklyBlockCanvas > .blocklyBlock';
const starterRoot = workspaceRoots + '.toy_start.lesson-starter';
const savedRootsFor = (page, id) => page.evaluate((level) =>
  JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')).drafts[level].blocks?.blocks ?? [], id);
const lessonData = {
  'first-radio': ['first-radio', 'firstRadio'],
  'wrong-radio': ['first-radio', 'wrongRadio'],
  'two-receivers': ['split', 'twoReceivers'],
  harbor: ['harbor', 'harbor'],
  'two-routes': ['split', 'twoRoutes'],
  hill: ['hill', 'hill'],
  'stair-hill': ['stair-hill', 'stairHill'],
  summit: ['summit', 'summit'],
};

async function resetProgram(page, value = 'reset') {
  await page.click('#btnClear');
  await page.waitForSelector('.reset-dialog[open]');
  assert.equal(await page.$eval('.reset-dialog', (dialog) =>
    document.activeElement.value), 'cancel');
  await page.click('.reset-dialog [value="' + value + '"]');
  await page.waitForFunction(() => !document.querySelector('.reset-dialog'));
}

async function loadSavedFixture(page, id, solved = true) {
  const [file, name] = lessonData[id];
  const { [name]: level } = await import('./src/levels/' + file + '.js');
  const { scopedBlock } = await import('./src/levels/scripts.js');
  // Exercise reopening old drafts, where role ownership lives in the fixed stack IDs.
  const blocks = level.scripts.map((script) => ({
    ...scopedBlock(level, script.body(solved)),
    id: 'script-' + script.id, x: 8 + level.roles.indexOf(script.actor) * 250, y: script.y,
  }));
  await page.evaluate(({ id, blocks }) => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    saved.drafts[id] = { blocks: { languageVersion: 0, blocks } };
    localStorage.setItem(key, JSON.stringify(saved));
  }, { id, blocks });
  await page.reload();
  await page.waitForSelector('#codePage:not([hidden]) ' + root(level.scripts[0].id));
}

async function verifyRules() {
  const { applyAction, createWorld, inspect, noteReport } = await import('./src/world.js');
  const { judge } = await import('./src/levels/judge.js');
  const { harbor } = await import('./src/levels/harbor.js');
  const { hill } = await import('./src/levels/hill.js');
  const { twoRoutes } = await import('./src/levels/split.js');
  const { stairHill } = await import('./src/levels/stair-hill.js');
  const { summit } = await import('./src/levels/summit.js');
  const go = (world, actor, direction, amount) => applyAction(world, actor, direction, amount);
  const action = (world, actor, type, target) => applyAction(world, actor, type, undefined, target);

  const water = createWorld(harbor.board, harbor.scenarios[0]);
  assert.equal(water.actors.tank.heading, 'east');
  const chosenHeading = createWorld({ ...harbor.board, starts: { tank: ['B3', 'north'] } }, harbor.scenarios[0]);
  assert.equal(chosenHeading.actors.tank.heading, 'north');
  assert.deepEqual(go(water, 'tank', 'south', 1).path, ['B3', 'C3']);
  assert.match(go(water, 'tank', 'east', 4).message, /先架桥/);
  assert.deepEqual(water.actors.tank, { cell: 'C3', heading: 'south' });
  assert.match(go(water, 'foot', 'west', 1).message, /走出棋盘/);
  assert.match(go(water, 'foot', 'north', 0).message, /移动格数/);
  for (const [direction, amount, target] of [
    ['north', 2, 'A1'], ['east', 2, 'A3'], ['south', 1, 'B3'],
  ]) {
    assert.ok(go(water, 'foot', direction, amount).ok);
    assert.deepEqual(water.actors.foot, { cell: target, heading: direction });
  }
  assert.deepEqual(go(water, 'foot', 'west', 2).path, ['B3', 'B2', 'B1']);
  assert.deepEqual(water.actors.foot, { cell: 'B1', heading: 'west' });

  const banks = createWorld(harbor.board, harbor.scenarios[0]);
  assert.match(action(banks, 'foot', 'build').message, /先走到架桥区/);
  assert.ok(go(banks, 'foot', 'east', 2).ok);
  assert.ok(action(banks, 'foot', 'build').ok);
  assert.match(go(banks, 'tank', 'south', 1).message, /落点已经有友军/);
  assert.equal(banks.actors.tank.cell, 'B3');
  assert.ok(go(banks, 'foot', 'east', 3).ok);
  assert.ok(go(banks, 'tank', 'south', 1).ok);
  assert.deepEqual(go(banks, 'tank', 'east', 4).path, ['C3', 'C4', 'C5', 'C6', 'C7']);
  assert.equal(banks.actors.foot.cell, 'C6');
  assert.ok(go(banks, 'tank', 'south', 1).ok);
  assert.ok(go(banks, 'tank', 'north', 1).ok);
  assert.match(action(banks, 'tank', 'shell').message, /正前方相邻/);
  assert.equal(banks.enemies.C8, 'tank');
  assert.ok(go(banks, 'foot', 'north', 1).ok);
  assert.ok(go(banks, 'tank', 'west', 1).ok);
  assert.ok(go(banks, 'tank', 'east', 1).ok);
  assert.equal(action(banks, 'tank', 'shell').target, 'C8');
  assert.equal(banks.enemies.C8, undefined);
  assert.ok(go(banks, 'tank', 'east', 1).ok);
  assert.match(action(banks, 'tank', 'shell').message, /朝着棋盘外/);

  const reserve = createWorld(hill.board, hill.scenarios[0]);
  assert.match(inspect(reserve, 'tank', 'isTank', 'C4').message, /先把坦克开到/);
  assert.match(action(reserve, 'launcher', 'missile', 'C4').message, /先用条件确认/);
  assert.equal(reserve.ammo, 1);
  assert.ok(go(reserve, 'tank', 'east', 1).ok);
  assert.equal(inspect(reserve, 'tank', 'isTank', 'C4').pass, true);
  assert.ok(action(reserve, 'launcher', 'missile', 'C4').ok);
  assert.ok(go(reserve, 'tank', 'east', 4).ok);
  assert.equal(inspect(reserve, 'tank', 'hasEnemy', 'C8').pass, true);
  assert.match(action(reserve, 'tank', 'shell').message, /丘脊挡住/);
  assert.match(action(reserve, 'launcher', 'missile', 'C8').message, /导弹已经用完/);
  assert.equal(reserve.enemies.C8, 'tank');
  assert.ok(go(reserve, 'foot', 'east', 5).ok);
  assert.match(action(reserve, 'foot', 'flag').message, /敌人没有清除/);
  assert.equal(judge(reserve, hill, { sent: new Set() }).ok, false);

  const empty = createWorld(hill.board, { enemies: {} });
  assert.ok(go(empty, 'tank', 'east', 1).ok);
  assert.match(go(empty, 'tank', 'east', 4).message, /先靠近判断/);
  assert.equal(inspect(empty, 'tank', 'isTank', 'C4').pass, false);
  assert.match(action(empty, 'launcher', 'missile', 'C4').message, /没有敌人/);
  assert.equal(empty.ammo, 1);
  assert.ok(go(empty, 'tank', 'east', 4).ok);
  assert.equal(inspect(empty, 'tank', 'hasEnemy', 'C8').pass, false);
  assert.match(go(empty, 'tank', 'east', 1).message, /丘脊/);
  assert.ok(go(empty, 'foot', 'east', 5).ok);
  assert.ok(action(empty, 'foot', 'flag').ok);
  const relay = createWorld(twoRoutes.board, twoRoutes.scenarios[0]);
  assert.match(noteReport(relay, 'tank', 'northReady').message, /先清除 A7/);
  assert.ok(go(relay, 'tank', 'north', 1).ok);
  assert.ok(go(relay, 'tank', 'east', 4).ok);
  assert.ok(action(relay, 'tank', 'shell').ok);
  assert.match(noteReport(relay, 'tank', 'northReady').message, /先到 C3 等候/);
  assert.ok(go(relay, 'tank2', 'south', 1).ok);
  assert.ok(noteReport(relay, 'tank', 'northReady').ok);
  assert.match(noteReport(relay, 'tank', 'northReady').message, /一次就够/);
  const early = createWorld(summit.board, summit.scenarios[0]);
  assert.match(noteReport(early, 'foot', 'northReady').message, /负责这条路线/);
  assert.match(action(early, 'launcher', 'missile', 'B8').message, /还没有全部报到/);
  assert.equal(early.ammo, 1);
  const noLoop = createWorld(stairHill.board, { enemies: {} });
  assert.ok(go(noLoop, 'foot', 'east', 7).ok && go(noLoop, 'foot', 'south', 3).ok);
  assert.ok(action(noLoop, 'foot', 'flag').ok);
  assert.match(judge(noLoop, stairHill, { sent: new Set(['clear']) }).text, /再用「重复 2 次」/);
  console.log('PASS 架桥区、四方向按格移动、友军通行和落点、问号邻接、丘脊、导弹耗尽、空地不扣库存及夺旗门槛');
}

async function verifyEmptyBranch() {
  const { createEventRunner } = await import('../U1-02-机器人厨房/prototype-duolingo-scratch/src/platform/events.js');
  const { applyAction, createWorld, inspect } = await import('./src/world.js');
  const { hill } = await import('./src/levels/hill.js');
  const world = createWorld(hill.board, { enemies: { C4: 'tank' } });
  const definitions = {
    toy_start: { kind: 'start' },
    toy_receive: { kind: 'receive', messages: true },
    toy_go_east: { kind: 'action', key: 'east', amount: true },
    toy_shell: { kind: 'action', key: 'shell' },
    toy_missile: { kind: 'action', key: 'missile', targets: [['C4', 'C4'], ['C8', 'C8']] },
    toy_flag: { kind: 'action', key: 'flag' },
    toy_if: { kind: 'if', singleBranch: true },
    toy_if_else: { kind: 'if' },
    toy_is_tank: { kind: 'condition', key: 'isTank', targets: [['C4', 'C4']] },
    toy_has_enemy: { kind: 'condition', key: 'hasEnemy', targets: [['C8', 'C8']] },
    toy_broadcast: { kind: 'broadcast', messages: true },
  };
  let nextId = 0;
  function block(data) {
    if (!data) return null;
    return {
      id: String(++nextId), type: data.type, isEnabled: () => true,
      getNextBlock: () => block(data.next?.block),
      getInputTargetBlock: (key) => block(data.inputs?.[key]?.block),
      getFieldValue: (key) => data.fields?.[key],
    };
  }
  const messages = [];
  const errors = [];
  const runner = createEventRunner({
    describe: (type) => definitions[type],
    onExec: (actor, key, amount, _id, target) => applyAction(world, actor, key, amount, target),
    onCond: (actor, key, target) => inspect(world, actor, key, target).pass,
    onMessage: (actor, key) => messages.push([actor, key]),
    onError: (_, message) => errors.push(message),
  });
  runner.load(null, hill.scripts.map(({ actor, body }) => ({ actor, root: block(body(true)) })));
  let finished = false;
  for (let count = 0; count < 24 && !finished; count++) finished = runner.step() === 'end';
  assert.ok(finished);
  assert.deepEqual(errors, []);
  assert.deepEqual(messages, [['tank', 'clear']]);
  assert.equal(world.ammo, 1);
  assert.ok(world.flagTaken);
  console.log('PASS C8 空地对照执行实际参考脚本中的「否则」，坦克直接通知士兵，导弹未消耗');
}

async function stepToEnd(page, expected) {
  let state;
  for (let count = 0; count < 52; count++) {
    await page.click('#btnStep');
    state = await page.$eval('#runStatus', (node) => node.dataset.state);
    if (state === 'passed' || state === 'failed') break;
  }
  assert.equal(state, expected);
}

async function rect(page, selector) {
  return page.$eval(selector, (node) => {
    const { left, top, right, bottom } = node.getBoundingClientRect();
    return { left, top, right, bottom };
  });
}

async function verifyScreen(page, mission) {
  const isHill = mission === 'hill';
  const stackIds = isHill ? ['tank', 'launcher', 'foot-flag'] : ['foot-start', 'tank'];
  const settle = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  for (const [width, height] of [[981, 768], [1024, 768], [1203, 955], [1268, 859], [1536, 955], [1920, 955]]) {
    await page.setViewport({ width, height });
    await settle();
    for (const open of [false, true]) {
      const expanded = await page.$eval('#btnPalette', (node) => node.getAttribute('aria-expanded') === 'true');
      if (expanded !== open) await page.click('#btnPalette');
      await settle();
      assert.ok(await page.$('.palette-head #btnPalette svg'));
      assert.ok(await page.$('#btnPalette[aria-controls=moduleFilters]'));
      assert.equal(await page.$eval('#btnPalette', (node) => node.textContent.trim()), '');
      assert.equal(await page.$eval('#btnPalette', (node) => node.getAttribute('aria-label')), open ? '收起模块' : '展开模块');
      assert.equal(await page.$eval('#moduleFilters', (node) => getComputedStyle(node).display !== 'none'), open);
      assert.equal(await page.$eval('.palette-title h2', (node) => getComputedStyle(node).display !== 'none'), open);
      const titleRow = await rect(page, '.editor-head');
      assert.ok(titleRow.bottom - titleRow.top <= (width >= 1500 ? 74 : 62));
      const grid = await page.$eval('.editor-canvas', (canvas) => ({
        offset: parseFloat(getComputedStyle(canvas, '::before').left),
        left: canvas.getBoundingClientRect().left,
      }));
      const header = await rect(page, '.lane-labels');
      assert.ok(Math.abs(grid.left + grid.offset - header.left) < 1, `泳道网格在 ${width} 像素窗口未与标题对齐`);
      if (open) {
        const filters = await rect(page, '#moduleFilters');
        const laneRow = await rect(page, '.lane-labels');
        assert.equal(filters.top, titleRow.bottom);
        assert.equal(filters.top, laneRow.top);
        assert.ok(laneRow.left - filters.right >= 6 && laneRow.left - filters.right <= 12);
        const categoryBoxes = await page.$$eval('#moduleFilters button', (buttons) =>
          buttons.map((button) => {
            const { top, right } = button.getBoundingClientRect();
            return { top, right };
          }));
        assert.equal(categoryBoxes.length, isHill ? 5 : 3);
        assert.ok(categoryBoxes.every(({ right }) => right < filters.right));
        assert.deepEqual([...new Set(categoryBoxes.map(({ top }) => top))].map((row) =>
          categoryBoxes.filter(({ top }) => top === row).length), isHill ? [4, 1] : [3]);
        const broadcast = await rect(page, `.blocklyFlyout .toy_broadcast_${mission} > .blocklyPath`);
        assert.ok(broadcast.right <= (await rect(page, '.blocklyFlyoutBackground')).right + 1);
      }

      const centers = await page.$$eval('.lane-labels > div', (lanes) => lanes.map((lane) => {
        const { left, right } = lane.getBoundingClientRect();
        const icon = lane.querySelector('img').getBoundingClientRect();
        const name = lane.querySelector('span').getBoundingClientRect();
        return Math.abs((left + right) / 2 - (icon.left + name.right) / 2);
      }));
      assert.equal(centers.length, stackIds.length);
      assert.ok(centers.every((offset) => offset < 1));
      const board = await rect(page, '.bridge-board');
      const stage = await rect(page, '.stage-card');
      const editor = await rect(page, '.code-main');
      assert.ok(board.left > editor.right && board.right < width);
      assert.ok(board.right - board.left >= (width >= 1536 ? 546 : width < 1000 ? 240 : 270));
      if (width >= 1536) assert.ok(stage.right - stage.left >= 638);
      assert.ok(stage.bottom < height);
      const run = await rect(page, '#btnRun');
      assert.ok(run.bottom < height, `${width}×${height}：运行按钮底部 ${run.bottom} 超出视口`);
      assert.ok(run.right < editor.right, `${width}×${height}：运行按钮超出编辑区右侧`);
      if (width === 1920) assert.ok(stage.right - editor.left >= 1710);
      const laneWidth = (header.right - header.left - 14) / stackIds.length;
      for (const [index, id] of stackIds.entries()) {
        const script = await rect(page, root(id));
        const left = header.left + laneWidth * index;
        assert.ok(script.left >= left - 1, id + ' left of lane at ' + width);
        assert.ok(script.right <= left + laneWidth + 1, id + ' right of lane at ' + width);
      }
    }
  }
  console.log(`PASS ${mission} 六种横屏可同时查看舞台、全部角色泳道和运行按钮`);
}

async function verifyHarbor(page) {
  await page.click('.course-card[href="#harbor"]');
  await page.waitForSelector('#taskPage:not([hidden]) a[href="#harbor/code"]');
  await page.click('#taskPage a[href="#harbor/code"]');
  await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
  await loadSavedFixture(page, 'harbor', false);
  await page.mouse.move(0, 0);
  const theme = await page.evaluate(() => {
    const css = (selector) => getComputedStyle(document.querySelector(selector));
    return {
      surfaces: ['body', '.stage-card', '.result-panel'].map((selector) => css(selector).backgroundColor),
      topbar: css('.topbar').backgroundColor,
      navigation: css('.topbar .wordmark').backgroundImage,
      titleMarker: getComputedStyle(document.querySelector('.kitchen-title'), '::before').backgroundColor,
      primary: css('#btnRun').backgroundColor,
      icon: css('#btnPalette .icon rect').fill,
      borders: [
        getComputedStyle(document.querySelector('.code-main'), '::after').borderTopColor,
        css('.stage-card').borderTopColor,
        css('.result-panel').borderTopColor,
      ],
      boardFrame: css('.stage-card .board-frame').boxShadow,
    };
  });
  assert.deepEqual(theme.surfaces, Array(3).fill('rgb(255, 255, 255)'));
  assert.equal(theme.topbar, 'rgb(76, 131, 49)');
  assert.equal(theme.navigation, 'none');
  assert.equal(await page.$eval('.course-brand:not(a)', (brand) =>
    brand.children.length === 1 && brand.firstElementChild.matches('img[alt="玩具兵团"][src^="data:image/webp"]') &&
    brand.firstElementChild.naturalWidth > 0 && brand.textContent.trim() === ''), true);
  assert.equal(theme.titleMarker, 'rgb(203, 150, 75)');
  assert.equal(new Set(theme.borders).size, 1);
  assert.notEqual(theme.boardFrame, 'none');
  assert.equal(theme.primary, 'rgb(76, 131, 49)');
  assert.equal(theme.icon, 'rgb(219, 199, 153)');
  assert.equal(await page.$eval('nav [aria-current=page]', (node) => node.dataset.page), 'code');
  assert.equal(await page.$eval('#crumbBtn span', (node) => node.textContent), '第 1/5 关');
  assert.ok(await page.$('#whoBtn'));
  assert.ok(await page.$('.flag img[src^="data:"]'));
  assert.match(await page.$eval('.bridge-cell.river', (node) => getComputedStyle(node).backgroundImage), /data:image\/webp/);
  assert.equal(await page.$eval('.flag', (node) => node.textContent.trim()), '');
  assert.equal(await page.$eval('.flag', (node) => getComputedStyle(node, '::before').content), 'none');
  assert.equal(await page.$eval('.opponent[data-contact=tank]', (node) => node.textContent.trim()), '');
  const size = (selector) => page.$eval(selector, (node) => {
    const { width, height } = node.getBoundingClientRect();
    return { width, height };
  });
  assert.deepEqual(await size('.opponent[data-contact=tank] img'), await size('.bridge-actor[data-actor=tank] img'));
  assert.equal(await page.$eval('.opponent[data-contact=tank]', (node) => node.dataset.heading), 'west');
  assert.equal(await page.$eval('.opponent img', (node) => getComputedStyle(node).transform), 'matrix(-1, 0, 0, 1, 0, 0)');
  await page.click('#whoBtn');
  await page.waitForSelector('dialog[open] .learner-options');
  await page.click('dialog[open] .dlg-actions button');
  await page.click('nav [data-page=task]');
  await page.waitForSelector('#taskPage:not([hidden]) .concept-preview .toy_shell');
  await page.click('nav [data-page=code]');
  await page.waitForSelector('#codePage:not([hidden])');
  assert.equal(await page.$$eval('.bridge-cell', (tiles) => tiles.length), 32);
  const deckDisplay = () => page.$eval('.bridge-deck', (node) => getComputedStyle(node).display);
  assert.equal(await deckDisplay(), 'none');
  await page.click('#btnStep');
  assert.equal(await deckDisplay(), 'none');
  await page.click('#btnStep');
  assert.notEqual(await deckDisplay(), 'none');
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /坦克还在等/);
  assert.equal(await actor(page, 'tank'), 'B3');
  assert.equal(await hasFlag(page), false);

  await page.click('.filter[data-category="2"]');
  for (const heading of ['north', 'south', 'west', 'east']) {
    assert.ok(await page.$('.blocklyFlyout .toy_go_' + heading + ' .blocklyNumberField'));
  }
  assert.equal(await page.$('.blocklyFlyout .toy_move'), null);
  assert.equal(await page.$('.blocklyFlyout .toy_cross'), null);
  assert.equal(await page.$('.blocklyFlyout .toy_left'), null);
  assert.match(await page.$eval('.blocklyFlyout .toy_shell', (node) => node.textContent), /发射炮弹/);
  await page.click('.filter[data-category="1"]');
  const source = '.blocklyFlyout .toy_broadcast_harbor > .blocklyPath';
  const destination = root('foot-start') + ' .toy_build .toy_go_east > .blocklyPath';
  const from = await rect(page, source);
  const to = await rect(page, destination);
  await page.mouse.move(from.left + 24, from.top + 13);
  await page.mouse.down();
  await page.mouse.move(to.left + 24, to.bottom + 9, { steps: 15 });
  await page.mouse.up();
  await page.waitForSelector(root('foot-start') + ' .toy_broadcast_harbor');
  await page.click('#btnPalette');
  await stepToEnd(page, 'failed');
  assert.match((await trace(page)).join('\n'), /坦克收到「桥已修好」/);
  assert.match(await summary(page), /士兵还没夺旗/);
  console.log('PASS 第一关从任务页进入，能诊断漏发，真实拖入广播后坦克出发');

  await loadSavedFixture(page, 'harbor');
  await page.waitForSelector(root('tank') + ' .toy_broadcast_harbor');
  const amount = root('tank') + ' .toy_go_east > .blocklyNumberField';
  await page.click(amount);
  const input = '.blocklyHtmlInput';
  await page.waitForSelector(input, { visible: true });
  await page.waitForFunction((selector) => document.querySelector(selector) === document.activeElement, {}, input);
  await page.$eval(input, (field) => field.select());
  await page.keyboard.press('Digit3');
  await page.waitForFunction((selector) => document.querySelector(selector)?.value === '3', {}, input);
  await page.keyboard.press('Enter');
  await page.waitForFunction((selector) => document.querySelector(selector)?.textContent === '3', {}, amount);
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /落点已经有友军/);
  assert.equal(await actor(page, 'tank'), 'C3');

  await loadSavedFixture(page, 'harbor');
  await page.waitForFunction((selector) => document.querySelector(selector)?.textContent === '4', {}, amount);
  for (let index = 0; index < 5; index++) await page.click('#btnStep');
  assert.equal(await actor(page, 'tank'), 'C3');
  assert.equal(await page.$eval('.bridge-actor[data-actor=tank] .heading', (node) => node.textContent), '↓');
  await page.click('#btnStep');
  assert.equal(await actor(page, 'tank'), 'C7');
  assert.equal(await page.$eval('.bridge-actor[data-actor=tank] .heading', (node) => node.textContent), '→');
  await stepToEnd(page, 'passed');
  assert.equal(await actor(page, 'foot'), 'D8');
  assert.ok(await hasFlag(page));
  const expected = await trace(page);

  const tankHat = root('tank') + ' > .blocklyPath';
  const original = await rect(page, tankHat);
  const start = await rect(page, root('foot-start') + ' > .blocklyPath');
  await page.mouse.move(original.left + 22, original.top + 17);
  await page.mouse.down();
  await page.mouse.move(original.left + 22, start.top - 7, { steps: 15 });
  await page.mouse.up();
  await page.waitForFunction((selector, top) => document.querySelector(selector).getBoundingClientRect().top < top - 15, {}, tankHat, original.top);
  await page.waitForFunction(() => {
    const draft = JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')).drafts.harbor;
    return draft.blocks.blocks.find((block) => block.id === 'script-tank').y < 65;
  });
  await page.click('#btnRun');
  await page.waitForSelector('#runStatus[data-state=running]');
  await page.click('#btnRun');
  await page.waitForSelector('#runStatus[data-state=paused]');
  await page.click('#btnRun');
  await page.waitForSelector('#runStatus[data-state=passed]');
  assert.deepEqual(await trace(page), expected);
  console.log('PASS 第一关单步和暂停后续跑一致，上下移动整段接收脚本不改发送和接收结果');
  await verifyScreen(page, 'harbor');
}

async function verifyHill(page) {
  await page.click('#crumbBtn');
  await page.waitForSelector('.grouped-picker[open] [data-level=hill]');
  assert.deepEqual(await page.$$eval('.picker-chapter', (nodes) => nodes.map((node) =>
    [node.querySelector('h3').textContent, node.querySelectorAll('.picker-level').length])),
  [['教学关', 3], ['正式关', 5], ['挑战关', 0]]);
  assert.deepEqual(await page.$eval('.picker-level[aria-current=true]', (node) =>
    [...node.children].map((item) => item.className)), ['picker-level-order', 'picker-level-name', 'picker-stars']);
  assert.equal(await page.$eval('.picker-level[aria-current=true]', (node) => node === document.activeElement), true);
  assert.equal(await page.$eval('.picker-chapter[data-empty] p', (node) => node.textContent), '暂未开放');
  await page.click('dialog[open] [data-level=hill]');
  await page.waitForSelector('#taskPage a[href="#hill/code"]');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'taskTitle');
  await page.click('#taskPage a[href="#hill/code"]');
  await page.waitForSelector('#scenarioProgress:not([hidden]) [data-scenario=A]', { visible: true });
  const concealed = () => page.$$eval('.opponent[data-contact=unknown]', (nodes) => nodes.map((node) =>
    [node.dataset.cell, node.querySelector('strong').textContent, getComputedStyle(node).backgroundImage]));
  const layoutA = await concealed();
  assert.equal(layoutA.length, 2);
  assert.ok(layoutA.every(([, label, art]) => label === '?' && art.startsWith('url("data:image/webp')));
  assert.equal(await page.$eval('.board-contact[data-contact=unknown] strong', (node) => getComputedStyle(node).color), 'rgb(181, 48, 44)');
  await page.click('[data-scenario=B]');
  assert.deepEqual(await concealed(), layoutA);
  await page.click('[data-scenario=A]');
  await loadSavedFixture(page, 'hill', false);
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /里面还没有可以执行的动作/);
  await loadSavedFixture(page, 'hill');
  await verifyScreen(page, 'hill');
  await stepToEnd(page, 'passed');
  assert.match((await trace(page)).join('\n'), /C4：敌方坦克，条件成立/);
  assert.match((await trace(page)).join('\n'), /导弹车清除 C8 的敌方坦克/);
  assert.match(await summary(page), /保持程序/);
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '1');
  await page.click('[data-scenario=B]');
  assert.equal(await page.$eval('.board-supply', (node) => node.dataset.ammo), '1');
  assert.equal(await hasFlag(page), false);
  await stepToEnd(page, 'passed');
  assert.match((await trace(page)).join('\n'), /C4：空地，条件不成立/);
  assert.match((await trace(page)).join('\n'), /导弹车清除 C8 的敌方飞机/);
  assert.doesNotMatch((await trace(page)).join('\n'), /坦克发射炮弹，清除 C4/);
  assert.equal(await page.$eval('.board-supply', (node) => node.dataset.ammo), '0');
  assert.ok(await hasFlag(page));
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '3');
  await page.reload();
  await page.waitForSelector('[data-scenario=A]');
  assert.match(await page.$eval('[data-scenario=B]', (node) => node.textContent), /✓/);
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '3');
  await stepToEnd(page, 'passed');
  const beforeResetTrace = await trace(page);
  await resetProgram(page, 'cancel');
  assert.deepEqual(await trace(page), beforeResetTrace);
  assert.equal(await hasFlag(page), true);
  assert.equal(await page.$eval('#runStatus', (node) => node.dataset.state), 'passed');
  await resetProgram(page);
  assert.equal(await page.$eval('#runStatus', (node) => node.dataset.state), 'idle');
  assert.equal(await page.$eval('#resultBody strong', (node) => node.textContent), '等待试跑');
  assert.equal(await actor(page, 'tank'), 'C2');
  assert.equal(await hasFlag(page), false);
  assert.equal(await page.$eval('.board-supply', (node) => node.dataset.ammo), '1');
  assert.doesNotMatch(await page.$eval('[data-scenario=A]', (node) => node.textContent), /✓/);
  assert.doesNotMatch(await page.$eval('[data-scenario=B]', (node) => node.textContent), /✓/);
  assert.equal(await page.$$('#ws svg.blocklySvg .blocklyBlockCanvas .blocklyBlock').then((blocks) => blocks.length), 1);
  assert.ok(await page.$(root('tank') + '.toy_start'));
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '3');
  await page.evaluate(() => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    saved.drafts.harbor.blocks.blocks.find(({ id }) => id === 'script-tank').next.block.type = 'toy_move';
    saved.previousDrafts = { harbor: { savedByOlderRevision: true } };
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.goto('about:blank');
  await page.goto(candidate + '#harbor/code');
  await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
  await page.waitForSelector(starterRoot);
  assert.equal((await page.$$(workspaceRoots)).length, 1);
  assert.ok(await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1'));
    const [oldest, latest] = saved.previousDrafts.harbor;
    return oldest.savedByOlderRevision && latest.blocks.blocks.some((block) => block.next?.block.type === 'toy_move');
  }));
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '3');
  console.log('PASS 两种隐藏布置共用程序、补给复位、同一程序收齐试跑、重开存档');
}

async function openMission(page, id, title) {
  await page.goto(candidate + '#map');
  await page.waitForSelector('#mapPage:not([hidden])');
  await page.click(`.course-card[href="#${id}"]`);
  await page.waitForSelector('#taskPage:not([hidden]) .concept-preview .blocklySvg');
  assert.equal(await page.$eval('#taskTitle', (node) => node.textContent), title);
  await page.click('#startCode');
  await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
  assert.equal(await page.$eval('#kitchenTitle', (node) => node.textContent), title);
}

async function readEventNames(page, kind) {
  return page.$$eval(`.bridge-log [data-event="${kind}"]`, (nodes) => nodes.map((node) => node.textContent));
}

async function chooseMessage(page, field, text) {
  await page.click(field);
  const choice = await page.waitForFunction((label) =>
    [...document.querySelectorAll('.blocklyMenuItem')].find((node) => node.textContent === label), {}, text);
  await choice.asElement().click();
}

async function dragBlock(page, from, x, y) {
  await page.mouse.move(from.left + 16, from.top + 14);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 18 });
  await page.mouse.up();
}

async function readReference(page, container, diagrams) {
  const selector = container + ' .task-reference';
  assert.equal(await page.$eval(selector, (node) => node.open), false);
  await page.click(selector + ' summary');
  const reference = await page.$eval(selector, (node) => ({
    open: node.open,
    text: [...node.querySelectorAll('li')].map(({ textContent }) => textContent.trim()),
    diagrams: [...node.querySelectorAll('.task-flow figcaption')].map(({ textContent }) => textContent),
    hasBlocks: Boolean(node.querySelector('.concept-preview, .blocklySvg, [data-reference-script]')),
  }));
  assert.equal(reference.open, true);
  assert.ok(reference.text.length > 0 && reference.text.every(Boolean));
  assert.deepEqual(reference.diagrams, diagrams);
  assert.equal(reference.hasBlocks, false);
  return reference;
}

async function verifyTaskPages(page) {
  const flowTitles = {
    hill: ['条件怎么走'],
    'stair-hill': ['循环怎么走', '条件怎么走'],
    summit: ['条件怎么走'],
  };
  await page.setViewport({ width: 1024, height: 768 });
  for (const id of Object.keys(lessonData)) {
    await page.goto(candidate + '#' + id);
    await page.waitForSelector('#taskPage:not([hidden]) #startCode[href="#' + id + '/code"]');
    const [source, name] = lessonData[id];
    const { [name]: { board } } = await import('./src/levels/' + source + '.js');
    const terrain = await page.$$eval('#taskStage .bridge-cell', (tiles) => tiles.map((tile) =>
      [tile.dataset.cell, [...tile.classList].find((name) => ['hill', 'river', 'gravel'].includes(name))]));
    assert.equal(terrain.length, board.rows * board.columns);
    for (const [cell, surface] of terrain) {
      const column = Number(cell.slice(1)) - 1;
      assert.equal(surface, column === board.river ? 'river' : board.hills?.includes(cell) ? 'hill' : 'gravel', id + ' ' + cell);
    }
    const initialSides = await page.$$eval('#taskStage .board-unit', (nodes) =>
      nodes.map((node) => [node.classList.contains('opponent'), node.dataset.heading]));
    assert.ok(initialSides.some(([enemy]) => !enemy));
    assert.ok(initialSides.every(([enemy, facing]) => facing === (enemy ? 'west' : 'east')));
    const headings = await page.$$eval('.task-reading .task-section h3', (nodes) => nodes.map((node) => node.textContent));
    assert.deepEqual(headings.slice(1), ['用哪些程序模块', '棋盘约定', '先想一想']);
    assert.ok(await page.$eval('#taskPage .task-goal', (node) => node.textContent.trim()));
    assert.equal(await page.$$('#taskPage details').then((nodes) => nodes.length), 1);
    const task = await rect(page, '#taskPage .task-brief');
    const explanation = await rect(page, '#taskPage .task-design');
    const button = await rect(page, '#startCode');
    assert.ok(task.right < explanation.left && button.left >= explanation.left && button.bottom < 768);
    assert.equal(await page.$eval('#taskPage #startCode', (node) => Boolean(node.closest('.task-footer'))), true);
    const taskReference = await readReference(page, '#taskPage', flowTitles[id] ?? []);
    if (id === 'first-radio') {
      assert.equal(await page.$eval('#crumbBtn span', (node) => node.textContent), '第 1/3 教学关');
      assert.equal(await page.$('#taskStage .opponent'), null);
      assert.match(await page.$eval('#taskStage .bridge-board', (node) => node.getAttribute('aria-label')), /C8 旗台/);
    }
    if (id === 'stair-hill') {
      await page.evaluate(() => { document.querySelector('.task-reading').scrollTop = 10000; });
      assert.ok(await page.$eval('.task-reading', (node) => node.scrollTop > 30));
      assert.deepEqual(await rect(page, '#taskPage .task-brief'), task);
      assert.deepEqual(await rect(page, '#startCode'), button);
    }
    await page.click('#startCode');
    await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
    assert.equal(await page.$eval('#btnPalette', (node) => node.getAttribute('aria-expanded')), 'true');
    if (id === 'stair-hill') {
      const categories = await page.$$eval('#moduleFilters .filter', (buttons) => buttons.map((button) => {
        const styles = getComputedStyle(button);
        return {
          row: button.offsetTop, height: button.offsetHeight, radius: styles.borderTopLeftRadius,
          background: styles.backgroundColor,
        };
      }));
      assert.deepEqual([...new Set(categories.map(({ row }) => row))].map((row) =>
        categories.filter((item) => item.row === row).length), [4, 2]);
      assert.ok(categories.every(({ height, radius, background }) =>
        height === 24 && radius === '6px' && background !== 'rgba(0, 0, 0, 0)'));
    }
    const expectedRole = ['hill', 'stair-hill'].includes(id) ? 'tank' : 'foot';
    const starterId = await page.$eval(starterRoot, (node) => node.dataset.id);
    const savedRoots = await savedRootsFor(page, id);
    assert.equal(savedRoots.length, 1, id);
    assert.deepEqual(savedRoots.map(({ id, type, data, y, movable, deletable, next }) =>
      ({ id, type, data, y, movable, deletable, next })), [{
      id: starterId, type: 'toy_start', data: expectedRole, y: 12, movable: false, deletable: false, next: undefined,
    }]);
    const starter = await rect(page, starterRoot);
    const lanes = await rect(page, '.lane-labels');
    const { index, count, scrollbar } = await page.$eval('.lane-labels', (node, role) => ({
      index: [...node.children].findIndex((child) => child.dataset.actor === role),
      count: node.children.length,
      scrollbar: parseFloat(getComputedStyle(node).paddingRight),
    }), expectedRole);
    const laneWidth = (lanes.right - lanes.left - scrollbar) / count;
    const laneLeft = lanes.left + laneWidth * index;
    const canvas = await rect(page, '.editor-canvas');
    assert.ok(index >= 0 && starter.left >= laneLeft && starter.right <= laneLeft + laneWidth &&
      starter.top >= canvas.top && starter.top - canvas.top < 20, id);
    assert.match(await page.$eval('#resultBody p', (node) => node.textContent), /接到.*「开始」下面/);
    await page.click('#btnClear');
    assert.equal(await page.$eval(starterRoot, (node) => node.dataset.id), starterId);
    await page.click('#btnTaskHelp');
    await page.waitForSelector('dialog.mission-help[open]');
    assert.deepEqual(await readReference(page, 'dialog.mission-help', flowTitles[id] ?? []), taskReference);
    await page.click('dialog.mission-help .dlg-actions button');
  }
  await page.setViewport({ width: 625, height: 859 });
  await page.goto(candidate + '#first-radio');
  await page.waitForSelector('#taskPage:not([hidden]) .task-reference summary');
  const task = await rect(page, '#taskPage .task-brief');
  const footer = await rect(page, '#startCode');
  assert.ok(task.right < (await rect(page, '#taskPage .task-design')).left && footer.bottom < 859);
  await readReference(page, '#taskPage', []);
  await page.evaluate(() => { document.querySelector('.task-reading').scrollTop = 10000; });
  assert.ok(await page.$eval('.task-reading', (node) => node.scrollTop > 30));
  assert.deepEqual(await rect(page, '#taskPage .task-brief'), task);
  assert.deepEqual(await rect(page, '#startCode'), footer);
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.setViewport({ width: 1024, height: 768 });
  console.log('PASS 八关两处参考默认收起；任务说明独立滚动；新关只有首发泳道顶部的固定开始，重置后保留');
}

async function verifyTutorials(page) {
  await page.setViewport({ width: 1268, height: 859 });
  await page.goto(candidate + '#map');
  await page.waitForSelector('.map-chapter');
  assert.deepEqual(await page.$$eval('.map-chapter', (sections) => sections.map((section) =>
    [section.querySelector('h3').textContent, section.querySelectorAll('.course-card').length])), [['教学关', 3], ['正式关', 5]]);

  await openMission(page, 'first-radio', '桥修好再出发');
  await stepToEnd(page, 'failed');
  assert.equal(await actor(page, 'tank'), 'C2');
  assert.match(await summary(page), /接到士兵的「开始」下面/);
  const foot = await rect(page, '.lane-labels [data-actor=foot]');
  const tank = await rect(page, '.lane-labels [data-actor=tank]');
  const canvas = await rect(page, '.editor-canvas');
  const starterShape = starterRoot + ' > .blocklyPath';
  const starter = await rect(page, starterShape);
  const starterId = await page.$eval(starterRoot, (node) => node.dataset.id);
  await dragBlock(page, starter, tank.left + 24, canvas.top + 169);
  await page.click(starterShape, { clickCount: 2 });
  await page.keyboard.press('Backspace');
  assert.deepEqual(await rect(page, starterShape), starter);
  assert.equal(await page.$eval(starterRoot, (node) => node.dataset.id), starterId);

  await page.click('.filter[data-category="2"]');
  await dragBlock(page, await rect(page, '.blocklyFlyout .toy_go_east > .blocklyPath'), starter.left + 16, starter.bottom + 7);
  await page.waitForSelector(starterRoot + ' .toy_go_east');
  await page.click('.filter[data-category="1"]');
  await dragBlock(page, await rect(page, '.blocklyFlyout .toy_start > .blocklyPath'), foot.left + 24, canvas.top + 110);
  await dragBlock(page, await rect(page, '.blocklyFlyout .toy_receive_first-radio > .blocklyPath'), tank.left + 24, canvas.top + 52);
  const waitForOwner = (type, owner) => page.waitForFunction(({ type, owner }) => {
    const items = JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')).drafts['first-radio']?.blocks?.blocks ?? [];
    return items.some((block) => block.type === type && block.data === owner && block.movable !== false);
  }, {}, { type, owner });
  await waitForOwner('toy_start', 'foot');
  await waitForOwner('toy_receive_first-radio', 'tank');
  const startShape = workspaceRoots + '.toy_start:not(.lesson-starter) > .blocklyPath';
  await dragBlock(page, await rect(page, startShape), tank.left + 24, canvas.top + 169);
  await waitForOwner('toy_start', 'tank');
  await page.setViewport({ width: 1024, height: 768 });
  await page.keyboard.down('Meta');
  await page.keyboard.press('KeyZ');
  await page.keyboard.up('Meta');
  await waitForOwner('toy_start', 'foot');
  await page.keyboard.down('Meta');
  await page.keyboard.down('Shift');
  await page.keyboard.press('KeyZ');
  await page.keyboard.up('Shift');
  await page.keyboard.up('Meta');
  await waitForOwner('toy_start', 'tank');
  await page.reload();
  await page.waitForSelector(startShape);
  assert.ok((await rect(page, startShape)).left >= (await rect(page, '.lane-labels [data-actor=tank]')).left - 4);
  const savedRoots = () => savedRootsFor(page, 'first-radio');
  const beforeReset = await savedRoots();
  const startAnchors = (blocks) => blocks.filter(({ type }) => type === 'toy_start')
    .map(({ id, data, y }) => ({ id, data, y }));
  const starts = startAnchors(beforeReset);
  assert.equal(starts.length, 2);
  assert.equal(beforeReset.length, 3);
  await resetProgram(page, 'cancel');
  assert.deepEqual(await savedRoots(), beforeReset);
  await resetProgram(page);
  await page.waitForFunction((selector) => document.querySelectorAll(selector).length === 2, {}, workspaceRoots);
  assert.deepEqual(startAnchors(await savedRoots()), starts);
  await page.reload();
  await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
  assert.equal((await page.$$(workspaceRoots + '.toy_start')).length, 2);
  assert.deepEqual(startAnchors(await savedRoots()), starts);

  await page.evaluate(() => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    saved.drafts['first-radio'].blocks.blocks = [{
      type: 'toy_receive_first-radio', id: 'receive-only', data: 'tank', x: 250, y: 65,
    }];
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await page.waitForSelector('#ws [data-id="receive-only"]');
  assert.equal((await page.$$(workspaceRoots)).length, 2);
  await resetProgram(page);
  assert.equal((await page.$$(workspaceRoots)).length, 1);
  assert.ok(await page.$(starterRoot));
  console.log('PASS 固定开始可接动作、无法拖走或删除；旧草稿补齐起点，取消重置、确认与刷新保留开始');

  await page.evaluate(() => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    saved.drafts['first-radio'] = { blocks: { languageVersion: 0, blocks: [{
      type: 'toy_start', id: 'disabled-start', data: 'foot', x: 8, y: 40, disabledReasons: ['MANUALLY_DISABLED'],
      next: { block: { type: 'toy_build' } },
    }] } };
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await page.waitForSelector('#ws [data-id="disabled-start"]');
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /开始.*已停用.*启用/);
  await resetProgram(page);
  assert.deepEqual((await savedRoots()).filter(({ id }) => id === 'disabled-start')
    .map(({ id, next, disabledReasons }) => [id, next, disabledReasons]), [['disabled-start', undefined, ['MANUALLY_DISABLED']]]);
  assert.ok(await page.$(starterRoot));

  await loadSavedFixture(page, 'first-radio');
  await stepToEnd(page, 'passed');
  assert.equal(await actor(page, 'tank'), 'C7');
  assert.equal(await actor(page, 'foot'), 'C8');
  assert.deepEqual(await readEventNames(page, 'send'), ['士兵广播「桥已修好」。']);
  assert.deepEqual(await readEventNames(page, 'receive'), ['坦克收到「桥已修好」。']);
  assert.doesNotMatch((await trace(page)).join('\n'), /向下|炮弹/);
  assert.ok(await hasFlag(page));
  assert.equal(await page.$eval('.next-mission', (node) => node.getAttribute('href')), '#wrong-radio');

  const amount = root('tank') + ' .toy_go_east > .blocklyNumberField';
  await page.click(amount);
  await page.waitForFunction(() => document.activeElement.matches('.blocklyHtmlInput'));
  await page.$eval('.blocklyHtmlInput', (node) => node.select());
  await page.keyboard.press('Digit3');
  await page.keyboard.press('Enter');
  await page.waitForFunction((selector) => document.querySelector(selector)?.textContent === '3', {}, amount);
  await stepToEnd(page, 'passed');
  assert.equal(await actor(page, 'tank'), 'C5');

  await page.click('.next-mission');
  await page.waitForSelector('#taskPage:not([hidden]) #startCode[href="#wrong-radio/code"]');
  await page.click('#startCode');
  await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
  await loadSavedFixture(page, 'wrong-radio', false);
  await page.waitForSelector(root('foot-start') + ' .toy_broadcast_wrong-radio');
  await stepToEnd(page, 'failed');
  assert.equal(await actor(page, 'tank'), 'C2');
  assert.match(await summary(page), /坦克还在等/);
  assert.deepEqual(await readEventNames(page, 'send'), ['士兵广播「准备出发」。']);
  const broadcast = root('foot-start') + ' .toy_broadcast_wrong-radio';
  await chooseMessage(page, broadcast + ' .blocklyDropdownRect', '桥已修好');
  await stepToEnd(page, 'passed');
  assert.deepEqual((await readEventNames(page, 'send')).slice(0, 1), ['士兵广播「桥已修好」。']);
  await loadSavedFixture(page, 'wrong-radio', false);
  await page.waitForFunction((selector) => document.querySelector(selector)?.textContent.includes('准备出发'), {}, broadcast);
  await chooseMessage(page, root('tank') + ' > .blocklyEditableField .blocklyDropdownRect', '准备出发');
  await stepToEnd(page, 'passed');
  assert.equal((await readEventNames(page, 'receive'))[0], '坦克收到「准备出发」。');

  await openMission(page, 'two-receivers', '一条消息，两路出发');
  await stepToEnd(page, 'failed');
  assert.deepEqual(await readEventNames(page, 'receive'), []);
  await loadSavedFixture(page, 'two-receivers');
  await page.waitForSelector(root('foot-start') + ' .toy_broadcast_two-receivers');
  await stepToEnd(page, 'passed');
  assert.equal(await actor(page, 'tank2'), 'C3');
  assert.deepEqual((await readEventNames(page, 'receive')).slice(0, 2), ['北坦克收到「分头出发」。', '南坦克收到「分头出发」。']);
  const original = await trace(page);
  const south = root('south') + ' > .blocklyPath';
  const old = await rect(page, south);
  await page.mouse.move(old.left + 22, old.top + 13);
  await page.mouse.down();
  await page.mouse.move(old.left + 22, old.top - 60, { steps: 15 });
  await page.mouse.up();
  await page.waitForFunction((selector, y) => document.querySelector(selector).getBoundingClientRect().top < y - 30, {}, south, old.top);
  await stepToEnd(page, 'passed');
  assert.deepEqual(await trace(page), original);
  console.log('PASS 三个教学关包含真实拖拽填参数、修改错发下拉值、一个广播匹配两个角色及移动整段脚本');
}

async function verifyNewMissions(page) {
  await openMission(page, 'two-routes', '双路开道');
  await loadSavedFixture(page, 'two-routes');
  await page.waitForSelector(root('south') + ' .toy_go_east');
  await stepToEnd(page, 'passed');
  assert.equal(await actor(page, 'tank2'), 'C6');
  assert.deepEqual(await readEventNames(page, 'receive'), [
    '北坦克收到「分头出发」。', '南坦克收到「分头出发」。', '南坦克收到「北路畅通」。', '士兵收到「可以夺旗」。',
  ]);

  await openMission(page, 'stair-hill', '丘陵会合');
  await loadSavedFixture(page, 'stair-hill');
  await page.waitForSelector(root('tank') + ' .toy_repeat');
  for (const scenario of ['A', 'B']) {
    if (scenario === 'B') await page.click('[data-scenario="B"]');
    await stepToEnd(page, 'passed');
    assert.equal((await readEventNames(page, 'repeat')).length, 2);
    assert.match((await readEventNames(page, 'check'))[0], scenario === 'A' ? /敌方坦克.*成立/ : /空地.*不成立/);
    assert.ok(await hasFlag(page));
  }
  assert.equal(await page.$eval('.next-mission', (node) => node.getAttribute('href')), '#summit');

  await openMission(page, 'summit', '山顶夺旗');
  await loadSavedFixture(page, 'summit');
  await page.waitForSelector(root('dispatch-south') + ' .toy_missile_summit');
  for (const [scenario, order, last] of [
    ['A', ['北坦克广播「北路畅通」。', '南坦克广播「南路畅通」。'], '南路畅通'],
    ['B', ['南坦克广播「南路畅通」。', '北坦克广播「北路畅通」。'], '北路畅通'],
  ]) {
    if (scenario === 'B') await page.click('[data-scenario="B"]');
    await stepToEnd(page, 'passed');
    const messages = await readEventNames(page, 'send');
    assert.deepEqual(messages, ['士兵广播「分头出发」。', ...order, '导弹车广播「可以夺旗」。']);
    assert.match((await readEventNames(page, 'check')).join('\n'), new RegExp(last + '.*条件成立'));
    assert.equal((await readEventNames(page, 'missile')).length, 1);
    assert.equal(await page.$eval('.board-supply', (node) => node.dataset.ammo), '0');
    assert.ok(await hasFlag(page));
  }
  const expected = await trace(page);
  assert.equal(await page.$eval('.board-marker.flag img', (node) => getComputedStyle(node).opacity), '0.48');
  await page.click('#btnRun');
  await page.waitForSelector('#runStatus[data-state="passed"]', { timeout: 30000 });
  assert.deepEqual(await trace(page), expected);
  const rewardImages = await page.$$eval('#totalStars .reward-star img, #levelStars .reward-star img, .res-stars .reward-star img',
    (images) => images.map((image) => image.src));
  assert.equal(rewardImages.length, 7);
  assert.equal(new Set(rewardImages).size, 1);
  assert.equal(await page.$eval('.next-mission', (node) => node.getAttribute('href')), '#map');
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '13');
  await page.reload();
  await page.waitForSelector(root('dispatch-south') + ' .toy_missile_summit');
  assert.match(await page.$eval('#levelStars', (node) => node.getAttribute('aria-label')), /本关已获得 3/);
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '13');
  const saveKey = 'toy-brigade-u1-03-v1';
  const saved = await page.evaluate((key) => {
    const json = localStorage.getItem(key);
    const swap = JSON.parse(json);
    const items = swap.drafts.summit.blocks.blocks;
    const north = items.find(({ id }) => id === 'script-dispatch-north');
    north.next = north.next.block.inputs.DO;
    delete items.find(({ id }) => id === 'script-dispatch-south').next;
    localStorage.setItem(key, JSON.stringify(swap));
    return json;
  }, saveKey);
  await page.reload();
  await page.waitForSelector(root('dispatch-north') + ' > .toy_missile_summit');
  await stepToEnd(page, 'failed');
  assert.ok(await hasFlag(page));
  assert.match(await summary(page), /用「最后报到」判断后再发射/);
  await page.evaluate((key, data) => localStorage.setItem(key, data), saveKey, saved);
  await page.reload();
  await page.waitForSelector(root('dispatch-south') + ' .toy_missile_summit');
  console.log('PASS 双路接力、丘陵两个循环分支、山顶相反回执顺序和单步与连跑一致，八关 13 星刷新恢复');
}

async function verifySummitLayout(page) {
  const ids = [['foot-start', 'foot-flag'], ['north'], ['south'], ['dispatch-north', 'dispatch-south']];
  for (const [width, height] of [[981, 768], [1024, 768], [1268, 859], [1536, 1024]]) {
    await page.setViewport({ width, height });
    for (const open of [false, true]) {
      const expanded = await page.$eval('#btnPalette', (node) => node.getAttribute('aria-expanded') === 'true');
      if (expanded !== open) await page.click('#btnPalette');
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const lanes = await rect(page, '.lane-labels');
      const workspace = await rect(page, '.editor-canvas');
      const stage = await rect(page, '.stage-card');
      const run = await rect(page, '#btnRun');
      assert.ok(stage.left > workspace.right && stage.right < width && stage.bottom < height);
      assert.ok(run.right < workspace.right && run.bottom < height);
      assert.equal(await page.$$eval('.lane-labels > div', (nodes) => nodes.length), 4);
      const scrollbarWidth = await page.$eval('.lane-labels', (node) => Number.parseFloat(getComputedStyle(node).paddingRight));
      const laneWidth = (lanes.right - lanes.left - scrollbarWidth) / 4;
      for (const [index, lane] of ids.entries()) {
        const left = lanes.left + index * laneWidth;
        for (const id of lane) {
          const script = await rect(page, root(id));
          assert.ok(script.left >= left - 1 && script.right <= left + laneWidth + 1,
            `${width} 像素、${open ? '展开' : '收起'}模块栏：${id} 未放入泳道 ${left}–${left + laneWidth}（程序 ${script.left}–${script.right}）`);
        }
      }
    }
  }
  console.log('PASS 山顶夺旗在四个横屏尺寸的四泳道、舞台与运行按钮同屏');
}

async function main() {
  await verifyRules();
  await verifyEmptyBranch();
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    const network = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => { if (/^https?:/.test(request.url())) network.push(request.url()); });
    await page.setViewport({ width: 1024, height: 768 });
    await page.goto(candidate);
    await page.waitForSelector('.course-grid');
    await verifyTaskPages(page);
    await page.goto(candidate + '#map');
    await page.waitForSelector('#mapPage:not([hidden])');
    await verifyHarbor(page);
    await verifyHill(page);
    await verifyTutorials(page);
    await verifyNewMissions(page);
    await verifySummitLayout(page);
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    console.log('PASS 双击打开的单文件离线可玩，无页面异常或网络请求');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
