const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { puppeteer, chrome } = require('../../../02_产品平台与工具/平台基础框架/构建与验证/test-browser.cjs');
const candidate = pathToFileURL(path.join(__dirname, '../dist/u1-03.html')).href;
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
  'wrong-radio': ['first-radio', 'parallelRadio'],
  'two-receivers': ['split', 'radarRelay'],
  'two-routes': ['split', 'twoRoutes'],
  'two-orders': ['extensions', 'twoOrders'],
  'stair-hill': ['stair-hill', 'stairHill'],
  'ridge-pass': ['extensions', 'ridgePass'],
  'canyon-relay': ['extensions', 'canyonRelay'],
  summit: ['summit', 'summit'],
  hill: ['hill', 'hill'],
  'final-flag': ['extensions', 'finalFlag'],
};

async function resetProgram(page, value = 'reset') {
  await page.click('#btnClear');
  await page.waitForSelector('.reset-dialog[open]');
  assert.equal(await page.$eval('.reset-dialog', (dialog) =>
    document.activeElement.value), 'cancel');
  await page.click('.reset-dialog [value="' + value + '"]');
  await page.waitForFunction(() => !document.querySelector('.reset-dialog'));
}

async function loadSavedFixture(page, id, edit = () => {}, legacy = false) {
  const [file, name] = lessonData[id];
  const { [name]: level } = await import('../src/levels/' + file + '.js');
  const { scopedBlock } = await import('../src/levels/scripts.js');
  // Exercise reopening old drafts, where role ownership lives in the fixed stack IDs.
  const blocks = level.scripts.map((script) => ({
    ...scopedBlock(level, script.body()),
    id: 'script-' + script.id, x: 8 + level.roles.indexOf(script.actor) * 250, y: script.y,
  }));
  edit(blocks);
  await page.evaluate(({ id, blocks, legacy, levelVersion }) => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    saved.drafts[id] = { blocks: { languageVersion: 0, blocks } };
    if (levelVersion) saved.drafts[id].levelVersion = levelVersion;
    if (legacy) delete saved.rulesVersion;
    localStorage.setItem(key, JSON.stringify(saved));
  }, { id, blocks, legacy, levelVersion: level.draftVersion });
  await page.reload();
  await page.waitForSelector('#codePage:not([hidden]) #ws [data-id="' + blocks[0].id + '"]');
}

async function verifyRules() {
  const { campaign, currentRank } = await import('../src/campaign.js');
  const { applyAction, createWorld, inspect, noteReport, boardCells } = await import('../src/world.js');
  const { harbor } = await import('../src/levels/harbor.js');
  const { hill } = await import('../src/levels/hill.js');
  const { ridgePass } = await import('../src/levels/extensions.js');
  const { summit } = await import('../src/levels/summit.js');
  const { judge } = await import('../src/levels/judge.js');
  const movedRanks = ['summit', 'hill'].map((id) => ({ id, rank: campaign[id].rank }));
  assert.equal(currentRank(movedRanks, () => 2), '大校');
  assert.equal(currentRank(movedRanks, (id) => id === 'hill' ? 2 : 0), '上尉');
  const run = (world, actor, action, target) => applyAction(world, actor, action, undefined, target);
  const go = (world, actor, heading, amount) => applyAction(world, actor, heading, amount);
  const canyon = createWorld(ridgePass.board, ridgePass.scenarios[0]);
  assert.equal(inspect(canyon, 'foot', 'outOfCanyon').pass, false);
  for (const [cell, outside] of [['C4', false], ['B4', false], ['B5', false], ['A5', true], ['B5', false]]) {
    canyon.actors.foot.cell = cell;
    assert.equal(inspect(canyon, 'foot', 'outOfCanyon').pass, outside, cell);
  }
  const crossing = createWorld(harbor.board, harbor.scenarios[0]);
  assert.match(run(crossing, 'foot', 'build').message, /先走到架桥区/);
  assert.match(run(crossing, 'tank', 'build').message, /士兵/);
  assert.match(go(crossing, 'foot', 'west', 1).message, /走出棋盘/);
  assert.match(go(crossing, 'foot', 'east', 0).message, /移动格数/);
  assert.ok(go(crossing, 'tank', 'south', 1).ok);
  assert.match(go(crossing, 'tank', 'east', 4).message, /先架桥/);
  assert.deepEqual(crossing.actors.tank, { cell: 'C3', heading: 'south' });
  assert.match(go(crossing, 'foot', 'east', 2).message, /落点已经有友军/);
  assert.ok(go(crossing, 'tank', 'north', 1).ok);
  assert.ok(go(crossing, 'foot', 'east', 2).ok);
  assert.ok(run(crossing, 'foot', 'build').ok);
  assert.ok(go(crossing, 'foot', 'east', 3).ok);
  assert.ok(go(crossing, 'tank', 'south', 1).ok);
  assert.deepEqual(go(crossing, 'tank', 'east', 4).path, ['C3', 'C4', 'C5', 'C6', 'C7']);
  crossing.actors.tank.heading = 'west';
  assert.equal(run(crossing, 'tank', 'shell', 'east').target, 'C8');
  assert.match(run(crossing, 'tank', 'flag').message, /只有士兵/);

  {
    const scenario = hill.scenarios[0];
    const world = createWorld(hill.board, scenario);
    assert.equal(boardCells(world.board).length, 32);
    assert.match(run(world, 'launcher', 'missile', 'B7').message, /先呼叫雷达/);
    assert.match(inspect(world, 'foot', 'radarResult', 'B7', 'plane').message, /先呼叫雷达/);
    assert.equal(world.radar.size, 0);
    assert.match(go(world, 'launcher', 'east', 1).message, /原地/);
    assert.match(run(world, 'launcher', 'missile', 'A1').message, /没有敌人/);
    assert.match(run(world, 'tank', 'missile', 'B7').message, /只能用在导弹车/);
    assert.match(run(world, 'foot', 'missile', 'B7').message, /只能用在导弹车/);
    assert.match(run(world, 'launcher', 'missile', 'B9').message, /棋盘/);
    assert.equal(world.ammo, 1);
    assert.match(go(world, 'tank', 'east', 3).message, /未知敌人/);
    assert.ok(go(world, 'tank', 'north', 1).ok);
    assert.ok(go(world, 'tank', 'east', 5).ok);
    assert.equal(world.actors.tank.cell, 'C7');
    assert.match(run(world, 'tank', 'shell', 'north').message, /先呼叫雷达/);
    const revealed = run(world, 'foot', 'radar', 'B7');
    assert.equal(revealed.enemy, scenario.enemies.B7);
    assert.ok(inspect(world, 'tank', 'radarResult', 'B7', revealed.enemy).pass);
    assert.equal(world.radar.has('D5'), false);
    assert.ok(run(world, 'tank', 'radar', 'D5').ok);
    assert.match(go(world, 'tank', 'north', 1).message, /路上有敌人/);
    assert.ok(run(world, 'tank', 'shell', 'north').ok);
    assert.match(run(world, 'launcher', 'missile', 'B7').message, /没有敌人/);
    assert.ok(run(world, 'launcher', 'missile', 'D5').ok);
    assert.equal(world.ammo, 0);
    assert.equal(run(world, 'foot', 'radar', 'B7').enemy, revealed.enemy);
    assert.ok(inspect(world, 'foot', 'radarResult', 'B7', revealed.enemy).pass);
    assert.match(run(world, 'launcher', 'missile', 'D5').message, /用完/);
    assert.ok(go(world, 'foot', 'east', 7).ok);
    assert.match(run(world, 'foot', 'flag').message, /收到.*任务1完成.*任务2完成/);
    assert.match(noteReport(world, 'tank', 'target1Clear').message, /让清除未知敌人1的角色回报/);
    assert.ok(noteReport(world, 'launcher', 'target1Clear').ok);
    assert.ok(noteReport(world, 'tank', 'target2Clear').ok);
    assert.ok(run(world, 'foot', 'flag').ok);
  }
  const combat = createWorld({ rows: 4, columns: 8, starts: { foot: ['A1'], tank: ['B1'], launcher: ['C1'] },
    hills: ['A2'], flag: 'D8', hides: ['B2'] }, { enemies: { B2: 'plane', D8: 'tank', C2: 'foot' } });
  assert.match(go(combat, 'foot', 'east', 1).message, /山丘/);
  assert.ok(run(combat, 'tank', 'radar', 'B2').ok);
  assert.match(run(combat, 'tank', 'shell', 'east').message, /飞机/);
  assert.ok(go(combat, 'foot', 'south', 3).ok);
  assert.ok(go(combat, 'foot', 'east', 6).ok);
  assert.match(run(combat, 'foot', 'strike', 'east').message, /只能打击相邻的敌方士兵/);
  assert.ok(run(combat, 'launcher', 'missile', 'C2').ok);
  combat.actors.foot.cell = 'D8';
  assert.match(run(combat, 'foot', 'flag').message, /还有红方棋子/);
  assert.equal(combat.flagTaken, false);

  const reports = createWorld(summit.board, summit.scenarios[0]);
  assert.match(noteReport(reports, 'tank', 'northReady').message, /先清除/);
  reports.cleared.add('A6');
  reports.cleared.add('C6');
  assert.ok(run(reports, 'foot', 'radar', 'B8').ok);
  assert.match(noteReport(reports, 'tank2', 'northReady').message, /负责/);
  const first = noteReport(reports, 'tank', 'northReady');
  assert.match(run(reports, 'launcher', 'missile', 'B8').message, /两路有效回报/);
  assert.equal(reports.ammo, 1);
  assert.equal(noteReport(reports, 'tank', 'northReady').duplicate, true);
  assert.match(run(reports, 'launcher', 'missile', 'B8').message, /两路有效回报/);
  const second = noteReport(reports, 'tank2', 'southReady');
  assert.ok(run(reports, 'launcher', 'missile', 'B8').ok);
  assert.equal(inspect(reports, 'launcher', 'lastReport', 'northReady', null, first).pass, false);
  assert.equal(inspect(reports, 'launcher', 'lastReport', 'southReady', null, second).pass, true);
  assert.equal(inspect(reports, 'launcher', 'lastReport', 'southReady', null, first).pass, false);
  const wasted = createWorld(hill.board, hill.scenarios[0]);
  assert.ok(run(wasted, 'foot', 'radar', 'D5').ok);
  assert.ok(run(wasted, 'foot', 'radar', 'B7').ok);
  assert.ok(run(wasted, 'launcher', 'missile', 'B7').ok);
  assert.match(judge(wasted, hill).text, /把导弹留给雷达探明的敌方飞机/);
  assert.equal(judge({ flagTaken: true, enemies: {}, error: '' }, hill).ok, true);
  assert.equal(judge({ flagTaken: true, enemies: {}, error: '这步走出棋盘' }, hill).ok, false);
  console.log('PASS 世界规则：架桥、逐格移动、单格方向打击、雷达记录、导弹和夺旗门槛');
}

async function checkReward(page, action = 'continue') {
  const reward = '.win-dialog[open]';
  await page.waitForSelector(reward, { visible: true });
  const details = await page.$eval(reward, (dialog) => ({
    title: document.getElementById(dialog.getAttribute('aria-labelledby')).textContent,
    gain: dialog.querySelector('.win-gain').textContent,
    stars: dialog.querySelectorAll('.win-stars .star-base').length,
    message: dialog.querySelector('.dlg-text').textContent,
    rank: dialog.querySelector('.dish-name').textContent,
    advance: dialog.querySelector('[value="next"]').textContent,
  }));
  assert.equal(details.title, '过关啦！');
  assert.match(details.gain, /^(获得|本关已获) [1-3] 颗星$/);
  assert.equal(details.stars, Number(details.gain.match(/[1-3]/)[0]));
  assert.equal(await page.$$eval('.res-stars .reward-star', (stars) => stars.length), details.stars);
  assert.ok(details.message);
  await page.click(reward + ' button[value="' + action + '"]');
  await page.waitForSelector('.win-dialog', { hidden: true });
  return details;
}

async function stepToEnd(page, expected, rewardAction) {
  let state;
  for (let count = 0; count < 52; count++) {
    await page.click('#btnStep');
    await page.waitForFunction(() => !document.querySelector('#btnStep').disabled);
    state = await page.$eval('#runStatus', (node) => node.dataset.state);
    if (state === 'passed' || state === 'failed') break;
  }
  assert.equal(state, expected);
  if (state === 'passed') return checkReward(page, rewardAction);
  assert.equal(await page.$('.win-dialog[open]'), null);
}

async function sampleNextRun(page, sample, button = '#btnStep') {
  await page.$eval(button, (node, value) => {
    node.addEventListener('click', () => {
      const random = Math.random;
      Math.random = () => {
        Math.random = random;
        return value;
      };
    }, { capture: true, once: true });
  }, sample);
}

async function rect(page, selector) {
  return page.$eval(selector, (node) => {
    const { left, top, right, bottom } = node.getBoundingClientRect();
    return { left, top, right, bottom };
  });
}

async function verifyCampaignMapLayout(page) {
  await page.goto(candidate + '#map');
  await page.waitForSelector('.campaign-terrain');
  for (const [width, height] of [[1676, 829], [1024, 768], [840, 640], [390, 844]]) {
    await page.setViewport({ width, height });
    const layout = await page.evaluate(async () => {
      const terrain = document.querySelector('.campaign-terrain');
      const logo = document.querySelector('.course-brand img');
      await Promise.all([terrain.decode(), logo.decode()]);
      const ratioError = (image) => {
        const { width, height } = image.getBoundingClientRect();
        return Math.abs(height - width * image.naturalHeight / image.naturalWidth);
      };
      const boxes = (selector) => [...document.querySelectorAll(selector)].map((node) => node.getBoundingClientRect());
      const cards = boxes('.campaign-card');
      const map = document.querySelector('.campaign-map').getBoundingClientRect();
      return {
        header: document.querySelector('#topbar').getBoundingClientRect().height,
        ratios: [ratioError(terrain), ratioError(logo)],
        sizes: ['.battle-card', '.camp-card'].map((selector) =>
          boxes(selector).map(({ width, height }) => [width, height])),
        withinMap: cards.filter((card) => card.top >= map.top && card.bottom <= map.bottom).length,
        horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
        overlaps: cards.some((a, i) => cards.slice(i + 1).some((b) =>
          a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)),
      };
    });
    assert.equal(layout.header, 60);
    assert.ok(layout.ratios.every((error) => error < 1), `图片变形：${width}×${height}`);
    assert.equal(layout.horizontalOverflow, false);
    assert.equal(layout.overlaps, false);
    assert.deepEqual(layout.sizes.map((family) => family.length), [8, 3]);
    if (width >= 840) {
      assert.equal(layout.withinMap, 11);
      assert.deepEqual(layout.sizes, [Array(8).fill([184, 94]), Array(3).fill([176, 88])]);
    } else {
      assert.ok(layout.sizes.flat().every(([, cardHeight]) => cardHeight >= 44));
    }
  }
  console.log('PASS 总地图保持插画比例、横屏卡片定宽高、窄屏可选关');
}

async function verifyLessonHeaderLayout(page) {
  await page.goto(candidate + '#two-receivers');
  await page.waitForSelector('#taskPage:not([hidden])');
  for (const [width, height] of [[1676, 829], [1024, 768], [625, 859], [450, 844], [390, 844], [320, 700]]) {
    await page.setViewport({ width, height });
    const insideSingleRow = () => page.$eval('#topbar', (header) => {
      const bounds = header.getBoundingClientRect();
      const row = ['#crumbBtn', '[data-page="task"]', '[data-page="code"]', '#totalStars', '#whoBtn']
        .map((selector) => header.querySelector(selector).getBoundingClientRect());
      return [
        bounds.height,
        row.every((item, index) =>
          item.width > 0 && item.height > 0 && item.top >= bounds.top && item.bottom <= bounds.bottom &&
          item.left >= bounds.left && item.right <= bounds.right &&
          (!index || row[index - 1].right <= item.left)),
      ];
    });
    assert.deepEqual(await insideSingleRow(), [60, true], `任务页 ${width}×${height}`);
    await page.click('[data-page="code"]');
    await page.waitForSelector('#codePage:not([hidden])');
    assert.deepEqual(await insideSingleRow(), [60, true], `编程页 ${width}×${height}`);
    await page.click('[data-page="task"]');
    await page.waitForSelector('#taskPage:not([hidden])');
  }
  console.log('PASS 任务与编程页在桌面、平板和窄屏保持同一高度，核心入口单行显示');
}

async function verifyRunbarLayout(page) {
  const readButtons = () => page.$$eval('.run-actions button', (buttons) => buttons.map((button) => {
    const { left, top, right, bottom, width, height } = button.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    const icon = button.querySelector('.icon');
    return {
      size: [width, height, getComputedStyle(button).fontSize, icon?.getBoundingClientRect().width ?? 0],
      visible: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight && button.contains(hit),
    };
  }));
  await page.setViewport({ width: 1024, height: 768 });
  for (const id of Object.keys(lessonData)) {
    await page.goto(candidate + '#' + id + '/code');
    await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
    assert.deepEqual((await readButtons()).map(({ size }) => size[1]), [44, 44, 44], id);
  }
  await openMission(page, 'final-flag', '决战总旗台');
  for (const [width, height] of [[1676, 829], [1280, 720], [1024, 768], [651, 768], [650, 768], [320, 700], [390, 844]]) {
    await page.setViewport({ width, height });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const buttons = await readButtons();
    assert.deepEqual(buttons.map(({ size }) => size[1]), [44, 44, 44], width + ' 按钮高度');
    assert.ok(buttons.every(({ visible }) => visible), width + ' 运行按钮不可点');
  }
  await loadSavedFixture(page, 'final-flag');
  const before = await rect(page, '#btnRun');
  const beforeHelp = await rect(page, '#btnTaskHelp');
  const beforeLabel = await rect(page, '.lane-labels > div:last-child');
  const beforeDivider = await rect(page, '.lane-divider:last-child');
  await page.focus('.lane-scroll-track');
  await page.keyboard.press('End');
  await page.waitForFunction(() => document.querySelector('#programViewport').scrollLeft > 0);
  const scrolled = await page.$eval('#programViewport', (node) => node.scrollLeft);
  const afterLabel = await rect(page, '.lane-labels > div:last-child');
  const afterDivider = await rect(page, '.lane-divider:last-child');
  assert.equal(beforeLabel.left - afterLabel.left, scrolled);
  assert.equal(beforeDivider.left - afterDivider.left, scrolled);
  assert.equal(await page.$eval('#codePage', (node) => node.scrollLeft), 0);
  assert.deepEqual(await rect(page, '#btnTaskHelp'), beforeHelp);
  assert.deepEqual(await rect(page, '#btnRun'), before, '滚动时运行按钮保持原位');
  assert.ok((await readButtons()).every(({ visible }) => visible));
  await resetProgram(page, 'cancel');
  await page.click('#btnStep');
  await page.waitForSelector('#runStatus[data-state="step"]');
  await page.waitForFunction(() => !document.querySelector('#btnStep').disabled);
  await page.click('#btnRun');
  await page.waitForSelector('#runStatus[data-state="running"]');
  assert.equal(await page.$eval('#btnRun', (button) => button.textContent.trim()), '暂停');
  assert.deepEqual(await rect(page, '#btnRun'), before);
  await page.click('#btnRun');
  await page.waitForSelector('#runStatus[data-state="paused"]');
  assert.equal(await page.$eval('#btnRun', (button) => button.textContent.trim()), '继续');
  assert.deepEqual(await rect(page, '#btnRun'), before);
  await page.waitForFunction(() => !document.querySelector('#btnClear').disabled);
  await resetProgram(page);
  assert.ok(await page.$(starterRoot));
  await page.setViewport({ width: 1024, height: 768 });
  console.log('PASS 十一关运行按钮尺寸统一，窄屏滚动画布仍能单步、运行、暂停和重置');
}

async function selectEditorCategory(page, index) {
  await page.click('#moduleFilters [data-category="' + index + '"]');
}

async function verifyEditorHeaderLayout(page) {
  async function checkHeader(width, height) {
    await page.setViewport({ width, height });
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      document.querySelector('#programViewport').scrollLeft = 0;
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const layout = await page.$eval('.code-main', (editor) => {
      const bounds = (selector) => editor.querySelector(selector).getBoundingClientRect();
      const row = bounds('#moduleFilters');
      const buttons = [...editor.querySelectorAll('#moduleFilters button')].filter((node) => node.offsetHeight);
      const leftPanel = bounds('.palette-head');
      const firstLane = bounds('.lane-labels > div');
      const canvas = bounds('.editor-canvas');
      return {
        subheadHeight: canvas.top - bounds('.editor-head').bottom,
        canvasHeight: canvas.height,
        guide: [bounds('#btnTaskHelp').width, bounds('#btnTaskHelp').height],
        toggle: [bounds('#btnPalette').width, bounds('#btnPalette').height],
        laneHeight: firstLane.height,
        visibleCount: buttons.length,
        fits: buttons.every((control) => {
          const box = control.getBoundingClientRect();
          return box.width >= 44 && box.height >= 44 &&
            row.left >= leftPanel.left && row.right <= leftPanel.right && row.right <= firstLane.left;
        }),
        aligned: buttons.filter((control) => Math.abs(control.getBoundingClientRect().top - buttons[0].getBoundingClientRect().top) < 0.5).every((control) => {
          const frame = control.getBoundingClientRect();
          const style = getComputedStyle(control, '::before');
          return style.content !== 'none' &&
            Math.abs(frame.top + parseFloat(style.top) - firstLane.top) < 0.5 &&
            Math.abs(frame.bottom - parseFloat(style.bottom) - firstLane.bottom) < 0.5;
        }),
        touchEdges: buttons.every((control) => {
          const box = control.getBoundingClientRect();
          const left = Math.max(box.left, row.left, 0);
          const right = Math.min(box.right, row.right, innerWidth);
          if (right - left < 2) return true;
          const center = (left + right) / 2;
          return [box.top + 1, box.bottom - 1].every((y) => control.contains(document.elementFromPoint(center, y)));
        }),
        rows: new Set(buttons.map((control) => control.getBoundingClientRect().top)).size,
      };
    });
    assert.ok(Math.abs(layout.subheadHeight - Math.max(1, layout.rows) * 48) < 0.5, width + ' 分类区占高');
    assert.ok(layout.guide[0] <= 110 && layout.guide[1] === 44);
    assert.deepEqual(layout.toggle, [44, 44]);
    assert.equal(layout.laneHeight, 36);
    assert.ok(layout.fits && layout.rows <= 2, width + ' 分类控件越出模块栏');
    assert.ok(layout.aligned, width + ' 分类控件须与泳道标签等高对齐');
    assert.ok(layout.touchEdges, width + ' 分类控件须保留触控区域');
    if (width === 1024) assert.ok(layout.canvasHeight >= 494 - (Math.max(1, layout.rows) - 1) * 48);
    return layout;
  }

  await page.setViewport({ width: 981, height: 768 });
  await openMission(page, 'final-flag', '决战总旗台');
  const narrowHeader = await checkHeader(981, 768);
  assert.equal(narrowHeader.visibleCount, 6);
  assert.equal(narrowHeader.rows, 2);
  assert.equal(await page.$('#moduleCategorySelect'), null);
  await selectEditorCategory(page, 3);
  assert.ok(await page.$('.blocklyFlyout .toy_repeat'));
  for (const [width, height] of [[1676, 829], [981, 768], [1024, 768], [1280, 720], [390, 844]]) {
    const layout = await checkHeader(width, height);
    assert.equal(layout.visibleCount, 6);
    if (width === 1676) assert.equal(layout.rows, 1);
    assert.equal(await page.$eval('#moduleFilters [aria-pressed="true"]', (node) => node.dataset.category), '3');
  }
  await page.click('#btnPalette');
  assert.equal((await checkHeader(390, 844)).visibleCount, 0);
  await page.click('#btnPalette');
  assert.equal((await checkHeader(390, 844)).visibleCount, 6);
  assert.ok(await page.$('.blocklyFlyout .toy_repeat'));
  await selectEditorCategory(page, 5);
  assert.ok(await page.$('.blocklyFlyout .toy_last_report'));
  assert.equal(await page.$eval('#moduleFilters [aria-pressed="true"]', (node) => node.dataset.category), '5');
  await page.setViewport({ width: 1024, height: 768 });
  await openMission(page, 'first-radio', '架桥抢渡');
  assert.ok((await checkHeader(1024, 768)).visibleCount > 1);
  await selectEditorCategory(page, 2);
  assert.ok(await page.$('.blocklyFlyout .toy_go_east'));
  await page.setViewport({ width: 791, height: 859 });
  for (const id of Object.keys(lessonData)) {
    await page.goto(candidate + '#' + id + '/code');
    await page.waitForFunction((mission) => {
      const state = JSON.parse(window.render_game_to_text?.() ?? '{}');
      return state.page === 'code' && state.mission.id === mission;
    }, {}, id);
    assert.ok((await checkHeader(791, 859)).visibleCount > 0, id);
  }
  console.log('PASS 十一关分类与角色标签等高，保留触控区域；编程区顶部、缩放与分类状态通过');
}

async function openMission(page, id, title) {
  await page.goto(candidate + '#map');
  await page.waitForSelector('#mapPage:not([hidden])');
  await page.click(`.campaign-card[href="#${id}"]`);
  await page.waitForSelector('#taskPage:not([hidden]) #taskTitle');
  assert.equal(await page.$eval('#taskTitle', (node) => node.textContent), title);
  await page.click('#startCode');
  await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
  assert.equal(await page.$eval('#stageTitle', (node) => node.textContent), title);
}

async function readEventNames(page, kind) {
  return page.$$eval(`.bridge-log [data-event="${kind}"]`, (nodes) => nodes.map((node) => node.textContent));
}

async function dragBlock(page, from, x, y) {
  await page.mouse.move(from.left + 16, from.top + 14);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 18 });
  await page.mouse.up();
}

async function readReference(page, container) {
  const selector = container + ' .task-reference';
  assert.equal(await page.$eval(selector, (node) => node.open), false);
  await page.click(selector + ' summary');
  const reference = await page.$eval(selector, (node) => ({
    open: node.open,
    text: [...node.querySelectorAll('li')].map(({ textContent }) => textContent.trim()),
    diagrams: [...node.querySelectorAll('.pilot-flow')].map((figure) => ({ title: figure.querySelector('figcaption').textContent,
      nodes: [...figure.querySelectorAll('svg text')].map(({ textContent }) => textContent),
      edges: [...figure.querySelectorAll('svg path.flow-edge')].map((edge) => edge.getAttribute('d')) })),
    hasBlocks: Boolean(node.querySelector('.concept-preview, .blocklySvg, [data-reference-script]')),
  }));
  assert.equal(reference.open, true);
  assert.ok(reference.text.length > 0 && reference.text.every(Boolean));
  assert.ok(reference.diagrams.length > 0 && reference.diagrams.every(({ nodes, edges }) => nodes.length > 1 && edges.length > 0));
  assert.equal(reference.hasBlocks, false);
  return reference;
}

async function verifyTaskPages(page) {
  await page.setViewport({ width: 1024, height: 768 });
  for (const id of Object.keys(lessonData)) {
    await page.goto(candidate + '#' + id);
    await page.waitForSelector('#taskPage:not([hidden]) #startCode[href="#' + id + '/code"]');
    const pilot = id === 'canyon-relay';
    const taskFonts = await page.$eval('#taskPage', (task) => {
      const sizes = (selector) => [...task.querySelectorAll(selector)].map((node) =>
        parseFloat(getComputedStyle(node).fontSize));
      return {
        title: sizes('#taskTitle'), panels: sizes('.pilot-section-label'), sections: sizes('.task-section > h3'),
        prose: sizes('.task-story, .task-goal, .task-section p, .task-reference summary, #startCode'),
        labels: sizes('.task-signal-role span, .task-program-examples figcaption'), coordinates: sizes('.task-board .board-frame'),
      };
    });
    assert.ok(taskFonts.title.length === 1 && taskFonts.title[0] >= 26 && taskFonts.title[0] <= 35, id);
    assert.deepEqual(taskFonts.panels, [22, 22], id);
    assert.ok(taskFonts.prose.length && taskFonts.prose.every((size) => size === 16), id);
    assert.equal(await page.$eval('.pilot-classroom h3', (node) => node.textContent), '小课堂');
    assert.ok(await page.$eval('.pilot-overview', (node) => node.textContent.trim()), id);
    if (pilot) assert.match(await page.$eval('.pilot-brief', (node) => node.textContent), /霍克.*士兵在 B6 夺旗/s);
    assert.deepEqual(taskFonts.coordinates, [12], id);
    const [source, name] = lessonData[id];
    const { [name]: { board } } = await import('../src/levels/' + source + '.js');
    const cards = '#taskStage [data-contact="unknown"]';
    assert.deepEqual(await page.$$eval(cards, (nodes) => nodes.map((node) => node.dataset.cell)), board.hides ?? [], id);
    if (board.hides) {
      await page.waitForFunction((selector) => [...document.querySelectorAll(selector)].every((node) =>
        node.querySelector('.mystery-card')?.naturalWidth > 0), {}, cards);
      assert.deepEqual(await page.$$eval(cards + ' .question-number', (nodes) => nodes.map((node) => node.textContent)),
        board.hides.map((_, index) => String(index + 1)), id);
      assert.match(await page.$eval('#taskStage .bridge-board', (node) => node.getAttribute('aria-label')), /未探明（飞机或坦克）/);
    }
    const terrain = await page.$$eval('#taskStage .bridge-cell', (tiles) => tiles.map((tile) =>
      [tile.dataset.cell, [...tile.classList].find((name) => ['hill', 'river', 'gravel', 'canyon'].includes(name))]));
    assert.equal(terrain.length, board.rows * board.columns);
    for (const [cell, surface] of terrain) {
      const column = Number(cell.slice(1)) - 1;
      const expected = column === board.river ? 'river' : board.hills?.includes(cell) ? 'hill' :
        board.canyon?.cells.includes(cell) ? 'canyon' : 'gravel';
      assert.equal(surface, expected, id + ' ' + cell);
    }
    const initialSides = await page.$$eval('#taskStage .board-unit', (nodes) =>
      nodes.map((node) => [node.classList.contains('opponent'), node.dataset.heading]));
    assert.ok(initialSides.some(([enemy]) => !enemy));
    assert.ok(initialSides.every(([enemy, facing]) => facing === (enemy ? 'west' : 'east')));
    if (board.canyon) {
      assert.deepEqual(terrain.filter(([, kind]) => kind === 'canyon').map(([cell]) => cell), ['B4', 'B5', 'C3', 'C4', 'D2', 'D3', 'E1', 'E2']);
      assert.equal(await page.$eval('#taskStage .canyon-legend', (node) => node.textContent), '峡谷范围');
      assert.equal(await page.$('#taskStage .station'), null);
    }
    if (id === 'hill') {
      assert.match(await page.$eval('#taskPage .task-goal', (node) => node.textContent), /一架飞机和一辆坦克.*也可能是两辆坦克/);
    }
    assert.equal(await page.$$('#taskPage details.task-reference').then((nodes) => nodes.length), 1);
    const guidance = await page.$$eval('#taskPage .radio-guide details', (cards) =>
      cards.map((card) => [card.open, card.querySelector('summary').getBoundingClientRect().height]));
    assert.equal(guidance.length, id === 'wrong-radio' ? 2 : 0, id);
    assert.ok(guidance.every(([open, height]) => !open && height >= 48), id);
    const task = await rect(page, '#taskPage .pilot-brief');
    const explanation = await rect(page, '#taskPage .pilot-help');
    const button = await rect(page, '#startCode');
    const boardBox = await rect(page, '#taskStage .bridge-board');
    assert.ok(boardBox.right - boardBox.left > 200 && boardBox.bottom - boardBox.top >= 100, id);
    assert.ok(task.right < explanation.left && button.bottom < 768);
    assert.equal(task.top, explanation.top);
    assert.equal(task.bottom, explanation.bottom);
    const taskWidth = task.right - task.left;
    const helpWidth = explanation.right - explanation.left;
    assert.ok(Math.abs(taskWidth / (taskWidth + helpWidth) - 0.4) < 0.001, id);
    assert.ok(button.left >= task.left && button.right <= task.right);
    assert.equal(await page.$eval('#taskPage #startCode', (node) => Boolean(node.closest('.task-frame-heading'))), true);
    const intro = await page.$('#taskPage > .stage-story');
    assert.equal(Boolean(intro), id === 'first-radio' || id === 'two-routes', id);
    if (intro) {
      assert.ok(await intro.evaluate((node) => node.getBoundingClientRect().bottom <= node.nextElementSibling.getBoundingClientRect().top));
      assert.ok(await intro.$eval('img', (image) => image.naturalWidth > 0));
    }
    const taskReference = await readReference(page, '#taskPage');
    assert.deepEqual(await page.$$eval('#taskPage .task-frame-heading .pilot-section-label > svg', (icons) =>
      icons.map((svg) => [svg.parentElement.textContent.trim(), svg.getAttribute('aria-hidden')])),
    [['本关任务', 'true'], ['任务帮助', 'true']]);
    if (id === 'two-routes') {
      assert.equal(await page.$$('#taskPage .reference-script svg').then((nodes) => nodes.length), 7);
    }
    if (id === 'first-radio') {
      assert.equal(await page.$eval('#crumbBtn span', (node) => node.textContent), '第 1/3 训练关');
      assert.deepEqual(await page.$$eval('#taskStage .opponent', (nodes) => nodes.map(({ dataset }) => dataset.cell)), ['C7']);
      assert.match(await page.$eval('#taskStage .bridge-board', (node) => node.getAttribute('aria-label')), /旗台/);
    }
    if (id === 'two-receivers') {
      const mission = await page.$eval('#taskPage .task-goal', (node) => node.textContent);
      const instructions = await page.$eval('#taskPage .task-reading', (node) => node.textContent);
      assert.match(mission, /未知敌人只有探测后才能打击/);
      assert.match(instructions, /导弹能打任何类型的敌方棋子/);
      assert.match(instructions, /坦克只能打上下左右相邻格的敌方坦克和士兵/);
      assert.equal(await page.$('#taskPage .surround-example'), null);
    }
    if (id === 'stair-hill') {
      assert.match(await page.$eval('#taskPage .task-warning', (node) => node.textContent), /最多 3 个.*失败/);
      assert.ok(await page.$eval('#taskPage .task-warning img', (node) => node.naturalWidth > 0));
      await page.evaluate(() => { document.querySelector('.task-reading').scrollTop = 10000; });
      assert.ok(await page.$eval('.task-reading', (node) => node.scrollTop > 30));
      assert.deepEqual(await rect(page, '#taskPage .pilot-brief'), task);
      assert.deepEqual(await rect(page, '#startCode'), button);
    }
    await page.click('#startCode');
    await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
    assert.equal(await page.$eval('#btnPalette', (node) => node.getAttribute('aria-expanded')), 'true');
    for (const direction of ['north', 'south', 'west', 'east']) {
      assert.ok(await page.$('.blocklyFlyout .toy_go_' + direction), id + ' 未提供 ' + direction);
    }
    assert.equal(Boolean(await page.$('.blocklyFlyout .toy_start')), id === 'hill', id);
    if (id === 'hill') {
      assert.ok(await page.$('.blocklyFlyout .toy_if_else'));
      assert.ok(await page.$('.blocklyFlyout .toy_radar_result_hill'));
      assert.deepEqual(await savedRootsFor(page, id), []);
      assert.match(await page.$eval('#resultBody p', (node) => node.textContent), /拖一个「开始」到你选的角色泳道/);
      await page.click('#btnClear');
      assert.equal((await page.$$(workspaceRoots)).length, 0);
    } else {
      const expectedRole = ['stair-hill', 'ridge-pass'].includes(id) ? 'tank' : id === 'two-receivers' ? 'launcher' : 'foot';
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
    }
    await page.click('#btnTaskHelp');
    await page.waitForSelector('dialog.mission-help[open]');
    if (id === 'stair-hill') {
      assert.match(await page.$eval('.mission-help .task-warning', (node) => node.textContent), /最多 3 个/);
    }
    assert.deepEqual(await readReference(page, 'dialog.mission-help'), taskReference);
    await page.click('dialog.mission-help .dlg-actions button');
  }
  await page.setViewport({ width: 625, height: 859 });
  await page.goto(candidate + '#first-radio');
  await page.waitForSelector('#taskPage:not([hidden]) .task-reference summary');
  const task = await rect(page, '#taskPage .pilot-brief');
  const footer = await rect(page, '#startCode');
  assert.ok(task.right < (await rect(page, '#taskPage .pilot-help')).left && footer.bottom < 859);
  await readReference(page, '#taskPage');
  await page.evaluate(() => { document.querySelector('.task-reading').scrollTop = 10000; });
  assert.ok(await page.$eval('.task-reading', (node) => node.scrollTop > 30));
  assert.deepEqual(await rect(page, '#taskPage .pilot-brief'), task);
  assert.deepEqual(await rect(page, '#startCode'), footer);
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.setViewport({ width: 1024, height: 768 });
  console.log('PASS 十一关两处参考默认收起；任务说明独立滚动；新关只有首发泳道顶部的固定开始，重置后保留');
}

function findBlock(block, predicate) {
  if (!block) return undefined;
  return predicate(block) ? block : findBlock(block.next?.block, predicate) ??
    Object.values(block.inputs ?? {}).map((input) => findBlock(input.block, predicate)).find(Boolean);
}

async function verifyFreshDrag(page) {
  await openMission(page, 'first-radio', '架桥抢渡');
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /接到士兵的「开始」下面/);
  const starterId = await page.$eval(starterRoot, (node) => node.dataset.id);
  const starter = await rect(page, starterRoot + ' > .blocklyPath');
  await selectEditorCategory(page, 2);
  await dragBlock(page, await rect(page, '.blocklyFlyout .toy_go_east > .blocklyPath'), starter.left + 16, starter.bottom + 7);
  await page.waitForSelector(starterRoot + ' .toy_go_east');
  await resetProgram(page, 'cancel');
  assert.ok(await page.$(starterRoot + ' .toy_go_east'));
  await resetProgram(page);
  assert.equal(await page.$(starterRoot + ' .toy_go_east'), null);
  assert.equal(await page.$eval(starterRoot, (node) => node.dataset.id), starterId);
  await openMission(page, 'two-receivers', '雷达突击');
  assert.equal(await page.$('#moduleFilters [data-category="3"], #moduleFilters [data-category="4"]'), null);
  assert.equal(await page.$('.blocklyFlyout .toy_radar_result_two-receivers, .blocklyFlyout .toy_if_else'), null);
  await selectEditorCategory(page, 1);
  assert.equal(await page.$('.blocklyFlyout .toy_radar_two-receivers'), null);
  await selectEditorCategory(page, 2);
  const radarStart = await rect(page, starterRoot + ' > .blocklyPath');
  await dragBlock(page, await rect(page, '.blocklyFlyout .toy_radar_two-receivers > .blocklyPath'),
    radarStart.left + 16, radarStart.bottom + 7);
  await page.waitForSelector(starterRoot + ' .toy_radar_two-receivers');
  assert.match(await page.$eval(starterRoot + ' .toy_radar_two-receivers .blocklyDropdownField',
    (field) => field.textContent), /\?-1/);
  const card = '#stage [data-contact="unknown"][data-cell="B6"]';
  await page.waitForFunction((selector) => document.querySelector(selector)?.naturalWidth > 0, {}, card + ' .mystery-card');
  assert.equal(await page.$eval(card + ' .question-number', (badge) => badge.textContent), '1');
  assert.ok(await page.$('#stage [data-contact="tank"][data-cell="B8"]'));
  await sampleNextRun(page, 0);
  await page.click('#btnStep');
  await page.waitForSelector('#stage .toy-recon[data-destination="B6"]');
  assert.match(await summary(page), /侦察机正在飞往未知敌人1/);
  assert.ok(await page.$('#stage [data-contact="unknown"][data-cell="B6"] .question-number'));
  assert.equal((await readEventNames(page, 'radar')).length, 0);
  await page.waitForSelector('#stage [data-contact="tank"][data-cell="B6"]');
  assert.match((await readEventNames(page, 'radar'))[0], /未知敌人1是敌方坦克/);
  await sampleNextRun(page, 0.75, '#btnRun');
  await page.click('#btnRun');
  await page.waitForSelector('#stage .toy-recon');
  await page.click('#btnRun');
  await page.waitForSelector('#stage [data-contact="plane"][data-cell="B6"]');
  assert.ok(await page.$('#runStatus[data-state="paused"]'));
  assert.match((await readEventNames(page, 'radar'))[0], /敌方飞机/);
  await page.click('#btnRun');
  await page.waitForSelector('#runStatus[data-state="failed"]');
  assert.equal((await readEventNames(page, 'radar')).length, 1);
  await resetProgram(page);
  console.log('PASS 从空白程序实际拖入模块，取消和确认重置，固定开始保留');
}

async function verifyPlayableLevels(page) {
  await page.goto(candidate + '#map');
  await page.waitForSelector('.campaign-map');
  assert.equal(await page.$eval('.campaign-rank', (node) => node.textContent), '新兵');
  assert.equal((await page.$$('.camp-card')).length, 3);
  assert.equal((await page.$$('.battle-card')).length, 8);
  const { campaign } = await import('../src/campaign.js');
  const order = Object.keys(lessonData);
  assert.deepEqual(await page.$$eval('.campaign-card', (cards) => cards.map((card) => card.dataset.level)), order);
  assert.deepEqual(await page.$$eval('.campaign-position', (slots) => slots.map(({ style }) =>
    [style.getPropertyValue('--stop-x'), style.getPropertyValue('--stop-y')])), [
    ['24%', '62%'], ['51%', '62%'], ['77%', '62%'], ['79%', '42%'],
    ['52%', '42%'], ['25%', '42%'], ['38%', '21%'], ['68%', '19%'],
  ]);
  for (const [id, [file, name]] of Object.entries(lessonData)) {
    const { [name]: level } = await import('../src/levels/' + file + '.js');
    assert.ok(level.scenarios.every(({ enemies }) =>
      (level.board.hides ?? []).every((cell) => ['tank', 'plane'].includes(enemies[cell]))));
    await openMission(page, id, campaign[id].title);
    const position = order.indexOf(id);
    assert.equal(await page.$eval('#crumbBtn span', (node) => node.textContent),
      position < 3 ? '第 ' + (position + 1) + '/3 训练关' : '第 ' + (position - 2) + '/8 关');
    await loadSavedFixture(page, id);
    assert.equal(await page.$('#scenarioProgress'), null, id);
    if (level.board.hides) {
      const cards = '#stage [data-contact="unknown"]';
      assert.deepEqual(await page.$$eval(cards, (nodes) => nodes.map((node) => node.dataset.cell)), level.board.hides);
      await page.waitForFunction((selector) => [...document.querySelectorAll(selector)].every((node) =>
        node.querySelector('.mystery-card')?.naturalWidth > 0), {}, cards);
      assert.deepEqual(await page.$$eval(cards + ' .question-number', (nodes) => nodes.map((node) => node.textContent)),
        level.board.hides.map((_, index) => String(index + 1)));
    }
    for (const [index, scenario] of level.scenarios.entries()) {
      if (level.scenarios.length > 1) await sampleNextRun(page, index / level.scenarios.length);
      const reward = await stepToEnd(page, 'passed');
      assert.equal(reward.gain, (index === 0 ? '获得 ' : '本关已获 ') + level.stars + ' 颗星');
      assert.equal(reward.advance, id === 'final-flag' ? '返回地图' : '下一关');
      const currentRank = id === 'hill' ? '大校' : campaign[id].rank;
      const firstAward = id === 'hill' ? '本关授衔 上尉' : '晋升 ' + currentRank;
      assert.equal(reward.rank, index === 0 ? firstAward : '当前军衔 ' + currentRank);
      assert.equal(await page.$eval('.campaign-rank', (node) => node.textContent), currentRank);
      assert.equal(await hasFlag(page), true);
      assert.equal(await actor(page, 'foot'), level.board.flag);
      assert.equal((await page.$$('#stage [data-contact="unknown"]')).length, 0);
      assert.equal(await page.$eval('.next-mission', (node) => node.getAttribute('href')), '#' + (order[position + 1] ?? 'map'));
      assert.doesNotMatch(await summary(page), /布置 [AB]/);
      if (level.blocks.includes('receive_all')) {
        const replies = await readEventNames(page, 'receive-all');
        assert.equal(replies.length, 2, id);
        assert.match(replies[0], /还在等/);
        assert.match(replies[1], /两条消息齐了/);
      }
      if (id === 'wrong-radio') {
        assert.deepEqual(await readEventNames(page, 'send'), [
          '士兵广播「分头出发」。', '坦克2广播「坦克2任务完成」。', '坦克1广播「坦克1任务完成」。',
        ]);
        assert.deepEqual(await readEventNames(page, 'receive'), ['坦克1收到「分头出发」。', '坦克2收到「分头出发」。']);
        assert.deepEqual(await readLiveTanks(page), []);
        assert.equal(await actor(page, 'tank'), 'B2');
        assert.equal(await actor(page, 'tank2'), 'C7');
      }
      if (id === 'two-receivers') {
        const [radar] = await readEventNames(page, 'radar');
        assert.match(radar, scenario.id === 'A' ? /敌方坦克/ : /敌方飞机/);
        assert.equal((await readEventNames(page, 'missile')).length, 1);
        assert.equal((await readEventNames(page, 'shell')).length, 1);
        assert.equal(await page.$eval('#stage [data-stage-metric="ammo"] dd', (supply) => supply.textContent), '0 枚');
      }
      if (id === 'stair-hill') {
        assert.equal((await readEventNames(page, 'repeat')).length, 4);
        assert.equal((await readEventNames(page, 'shell')).length, 1);
        assert.equal(await actor(page, 'tank'), 'B5');
      }
      if (id === 'hill') {
        const types = { plane: '敌方飞机。', tank: '敌方坦克。' };
        const scans = await readEventNames(page, 'radar');
        assert.deepEqual(scans.map((event) => event.split('是').at(-1)), level.board.hides.map((cell) => types[scenario.enemies[cell]]));
        assert.ok(scans.every((event) => event.startsWith('坦克')));
        const decisions = await readEventNames(page, 'check');
        assert.equal(decisions.length, 2);
        assert.ok(decisions.every((event) => event.startsWith('坦克')));
        const plane = level.board.hides.find((cell) => scenario.enemies[cell] === 'plane');
        const request = plane && level.board.hides.indexOf(plane) + 1;
        assert.deepEqual((await readEventNames(page, 'send')).filter((event) => event.includes('请攻击')),
          plane ? ['坦克广播「请攻击?-' + request + '」。'] : []);
        const missiles = await readEventNames(page, 'missile');
        assert.equal(missiles.length, plane ? 1 : 0);
        if (plane) assert.match(missiles[0], new RegExp(plane));
        assert.equal((await readEventNames(page, 'shell')).length, plane ? 1 : 2);
        assert.equal(await page.$eval('#stage [data-stage-metric="ammo"] dd', (supply) => supply.textContent), plane ? '0 枚' : '1 枚');
        assert.equal(await actor(page, 'tank'), 'C7');
      }
    }
    assert.ok(await page.$('.next-mission'));
    if (id === 'two-receivers') {
      assert.equal(await page.$eval('.next-mission', (node) => node.getAttribute('href')), '#two-routes');
      await stepToEnd(page, 'passed', 'next');
      await page.waitForSelector('#taskPage:not([hidden]) #startCode[href="#two-routes/code"]');
    }
    if (id === 'final-flag') {
      await stepToEnd(page, 'passed', 'next');
      await page.waitForSelector('#mapPage:not([hidden]) .campaign-map');
      assert.equal(await page.$eval('.campaign-rank', (node) => node.textContent), '少将');
    }
    console.log('PASS ' + campaign[id].title + ' 参考程序及全部布置');
  }
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '22');
}

const readLiveTanks = (page) => page.$$eval('#stage [data-contact="tank"]', (nodes) =>
  nodes.map(({ dataset }) => dataset.cell).sort());

async function verifyRadioPractice(page) {
  const practice = '[data-radio-practice]';
  const step = practice + ' [data-radio-step]';
  const records = () => page.$$eval(practice + ' [data-radio-log] li', (rows) => rows.map((row) => row.dataset.event));
  await page.goto(candidate + '#wrong-radio');
  await page.waitForSelector('#taskPage:not([hidden]) ' + practice);
  assert.equal(await page.$eval(step, (button) => button.disabled), true);
  await page.click(practice + ' input[value="tank"]');
  await page.click(step);
  assert.deepEqual(await records(), ['send', 'receive', 'receive']);
  assert.equal((await page.$$(practice + ' [data-state="received"]')).length, 2);
  assert.match(await page.$eval(practice + ' [data-radio-feedback]', (node) => node.textContent), /看看两条接收记录/);
  await page.click(step);
  assert.deepEqual(await records(), ['send', 'receive', 'receive', 'action']);
  await page.click(step);
  assert.deepEqual(await records(), ['send', 'receive', 'receive', 'action', 'action']);
  assert.equal((await page.$$(practice + ' [data-state="acted"]')).length, 2);
  for (let count = 0; count < 8 && !await page.$eval(step, (button) => button.disabled); count++) {
    await page.click(step);
  }
  const replies = await page.$$eval(practice + ' [data-event="receive-all"]', (items) => items.map(({ textContent }) => textContent));
  assert.deepEqual(replies, [
    '士兵收到「坦克2任务完成」，还在等「坦克1任务完成」。',
    '士兵收到「坦克1任务完成」，两条消息齐了，准备出发。',
  ]);
  assert.equal((await records()).at(-1), 'action');
  await page.click(practice + ' [data-radio-reset]');
  assert.deepEqual(await records(), []);
  assert.equal(await page.$eval(step, (button) => button.disabled), true);
  await page.click('#startCode');
  await page.waitForSelector(starterRoot);
  const draftBefore = await savedRootsFor(page, 'wrong-radio');
  await page.click('#btnTaskHelp');
  await page.waitForSelector('dialog.mission-help[open] ' + practice);
  await page.click(practice + ' input[value="both"]');
  await page.click(step);
  assert.match(await page.$eval(practice + ' [data-radio-feedback]', (node) => node.textContent), /猜对了/);
  await page.click('dialog.mission-help .dlg-actions button');
  await page.waitForSelector('dialog.mission-help', { hidden: true });
  assert.deepEqual(await savedRootsFor(page, 'wrong-radio'), draftBefore);
  assert.equal(await page.$eval('#runStatus', (node) => node.dataset.state), 'idle');
  console.log('PASS 教学 2 两处任务说明独立预测、单步收发、动作和再猜，演练不改草稿');
}

async function verifyParallelRadio(page) {
  const id = 'wrong-radio';
  await openMission(page, id, '两岸出击');
  await loadSavedFixture(page, id);
  const south = root('south') + ' > .blocklyPath';
  const bounds = await rect(page, south);
  const southScript = async () => (await savedRootsFor(page, id)).find(({ id }) => id === 'script-south');
  const initialY = (await southScript()).y;
  await dragBlock(page, bounds, bounds.left + 16, bounds.top + 100);
  await page.waitForFunction((initialY) => {
    const progress = JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1'));
    const stacks = progress.drafts['wrong-radio'].blocks.blocks;
    const moved = stacks.find(({ id }) => id === 'script-south');
    return moved?.data === 'tank2' && moved.y > initialY + 50;
  }, {}, initialY);
  const savedY = (await southScript()).y;
  await page.reload();
  await page.waitForSelector(south);
  assert.equal((await southScript()).y, savedY);
  await page.click('#btnRun');
  await page.waitForSelector('#runStatus[data-state="passed"]');
  assert.equal((await checkReward(page)).gain, '本关已获 1 颗星');
  assert.equal((await readEventNames(page, 'send')).filter((message) => message.includes('分头出发')).length, 1);
  assert.deepEqual(await readEventNames(page, 'receive'), ['坦克1收到「分头出发」。', '坦克2收到「分头出发」。']);

  await loadSavedFixture(page, id, (blocks) => { blocks[0].next = blocks[0].next.block.next; });
  await stepToEnd(page, 'failed');
  assert.deepEqual(await readEventNames(page, 'receive'), []);
  assert.deepEqual(await readLiveTanks(page), ['B3', 'D7']);

  for (const [omitted, remaining] of [['north', 'B3'], ['south', 'D7']]) {
    await loadSavedFixture(page, id, (blocks) => { blocks.splice(blocks.findIndex((block) => block.id === 'script-' + omitted), 1); });
    await stepToEnd(page, 'failed');
    assert.equal((await readEventNames(page, 'receive')).length, 1);
    assert.deepEqual(await readLiveTanks(page), [remaining]);
    assert.equal(await actor(page, 'foot'), 'C5');
    assert.equal(await hasFlag(page), false);
  }
  const { broadcast, scopedBlock } = await import('../src/levels/scripts.js');
  const blockOf = (blocks, name) => blocks.find(({ id }) => id === 'script-' + name);
  const send = (message, next) => ({ block: { ...scopedBlock({ id }, broadcast(message)), next } });
  await loadSavedFixture(page, id, (blocks) => {
    const north = blockOf(blocks, 'north');
    const move = north.next.block;
    move.next = send('northReady', { block: { ...move.next.block, next: undefined } });
    const southHit = blockOf(blocks, 'south').next.block;
    southHit.next.block.next = send('southReady');
  });
  await stepToEnd(page, 'failed');
  assert.deepEqual(await readLiveTanks(page), []);
  assert.equal(await actor(page, 'foot'), 'C5');
  assert.match((await readEventNames(page, 'notice')).join(''), /暂不计入报到/);
  assert.deepEqual(await readEventNames(page, 'receive-all'), ['士兵收到「坦克2任务完成」，还在等「坦克1任务完成」。']);

  await loadSavedFixture(page, id, (blocks) => {
    const southHit = blockOf(blocks, 'south').next.block;
    southHit.next.block.next = send('southReady');
  });
  await stepToEnd(page, 'passed');
  assert.equal((await readEventNames(page, 'receive-all')).length, 2);
  assert.equal((await readEventNames(page, 'send')).filter((text) => text.includes('坦克2任务完成')).length, 2);

  await loadSavedFixture(page, id, (blocks) => {
    blockOf(blocks, 'foot-flag').fields.MESSAGE2 = 'northReady';
  });
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /选择两条不同的消息/);
  assert.deepEqual(await readEventNames(page, 'send'), []);

  // The original tutorial program and its original outcome still work after updating.
  await loadSavedFixture(page, id, (blocks) => {
    const originalFlag = blockOf(blocks, 'foot-flag');
    blockOf(blocks, 'foot-start').next.block.next = originalFlag.next;
    blockOf(blocks, 'north').next.block.next.block.next = undefined;
    blockOf(blocks, 'south').next.block.next = undefined;
    blocks.splice(blocks.indexOf(originalFlag), 1);
  });
  await stepToEnd(page, 'passed');
  assert.deepEqual(await readEventNames(page, 'receive-all'), []);

  await loadSavedFixture(page, id, (blocks) => {
    blocks[0].next = blocks[0].next.block.next;
    for (const tank of blocks.slice(1, 3)) {
      tank.type = 'toy_start';
      delete tank.fields;
    }
  });
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /其他角色用「当收到」/);
  assert.ok(await page.$('#locateProblem'));
  assert.deepEqual(await readLiveTanks(page), ['B3', 'D7']);
  await resetProgram(page);
  assert.equal((await savedRootsFor(page, id)).length, 1);
  console.log('PASS 教学 2 一发两收、拖动与刷新、缺报和误报、同名配置、重复回报、旧解与额外开始');
}

async function verifyBroadcastNecessity(page) {
  for (const id of Object.keys(lessonData)) {
    await page.goto(candidate + '#' + id + '/code');
    await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
    await loadSavedFixture(page, id, (blocks) => {
      const start = blocks.find((block) => block.type === 'toy_start');
      if (id === 'first-radio' || id === 'wrong-radio') {
        const beforeRadio = findBlock(start, (block) => block.next?.block.type.startsWith('toy_broadcast_'));
        beforeRadio.next = beforeRadio.next.block.next;
      } else {
        start.next = { block: id === 'two-receivers' || id === 'hill'
          ? { type: 'toy_radar_' + id, fields: { TARGET: id === 'hill' ? 'B7' : 'B6' } }
          : { type: 'toy_go_east', fields: { AMOUNT: 1 } } };
      }
    });
    await stepToEnd(page, 'failed');
    assert.equal(await hasFlag(page), false, id);
    assert.deepEqual(await readEventNames(page, 'send'), [], id);
    if (id === 'first-radio') assert.match(await summary(page), /还有红方棋子/);
    await loadSavedFixture(page, id, (blocks) => {
      const receiver = blocks.find((block) => block.type.startsWith('toy_receive_'));
      receiver.type = 'toy_start';
      delete receiver.fields;
    });
    await stepToEnd(page, 'failed');
    assert.match(await summary(page), id === 'hill' ? /选一位首发角色/ : /其他角色用「当收到」/);
    assert.deepEqual(await readEventNames(page, 'send'), [], id);
  }
  console.log('PASS 十一关从唯一首发去掉广播后均不能夺旗，额外开始在执行前被拒绝');
}

async function verifyCampaignRules(page) {
  const { twoRoutesWithSoldier } = await import('../src/levels/split.js');
  const { chain, go, target, step, broadcast, scopedBlock, typeFor } = await import('../src/levels/scripts.js');
  let currentLevel;
  const originalMedia = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const visit = async (id, edit) => {
    const [file, name] = lessonData[id];
    currentLevel = (await import('../src/levels/' + file + '.js'))[name];
    await page.goto(candidate + '#' + id + '/code');
    await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
    await loadSavedFixture(page, id, edit);
  };
  const script = (blocks, id) => blocks.find((block) => block.id === 'script-' + id);
  const setTail = (blocks, id, ...commands) => {
    script(blocks, id).next = { block: scopedBlock(currentLevel, chain(...commands)) };
  };

  await page.goto(candidate + '#two-orders');
  await page.waitForSelector('#taskPage:not([hidden]) .task-goal');
  assert.match(await page.$eval('#taskPage .task-goal', (node) => node.textContent), /收到「任务1完成」后才发「执行任务2」/);
  assert.match(await page.$eval('#taskPage .task-story', (node) => node.textContent), /直通电台坏了/);
  await visit('two-orders', (blocks) => { script(blocks, 'orders-south-tank').fields.MESSAGE = 'northGo'; });
  await stepToEnd(page, 'failed');
  assert.match((await readEventNames(page, 'notice')).join(''), /只交给坦克1/);
  assert.deepEqual(await readEventNames(page, 'receive'), []);
  await visit('two-orders', (blocks) => setTail(blocks, 'orders-start', broadcast('southGo')));
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /先收到「任务1完成」，再广播「执行任务2」/);
  await visit('two-orders', (blocks) => {
    script(blocks, 'orders-south-tank').fields.MESSAGE = 'northReady';
    blocks.splice(blocks.indexOf(script(blocks, 'orders-south')), 1);
  });
  await stepToEnd(page, 'failed');
  assert.equal(await actor(page, 'tank2'), 'C2');
  assert.match(await summary(page), /直通电台坏了。任务完成回报只交给士兵/);
  assert.match((await readEventNames(page, 'notice')).join(''), /「任务1完成」暂未送达/);
  await visit('two-orders', (blocks) => {
    blocks.splice(blocks.indexOf(script(blocks, 'orders-south')), 1);
    setTail(blocks, 'orders-north-tank', go('east', 2), target('shell', 'east'), broadcast('northReady'), broadcast('southGo'));
  });
  await stepToEnd(page, 'failed');
  assert.equal(await actor(page, 'tank2'), 'C2');
  assert.match((await readEventNames(page, 'notice')).join(''), /请让士兵发送执行口令/);
  await visit('two-orders', (blocks) => {
    setTail(blocks, 'orders-north-tank', go('south', 1), go('east', 3), target('shell', 'north'), broadcast('northReady'));
    setTail(blocks, 'orders-south-tank', go('south', 1), go('east', 3), target('shell', 'north'), broadcast('clear'));
  });
  await stepToEnd(page, 'passed');
  assert.equal(await actor(page, 'tank'), 'B5');
  assert.equal(await actor(page, 'tank2'), 'D5');
  assert.equal(await page.$eval('#stage [data-stage-metric="reports"][data-state="complete"] dd',
    (node) => node.textContent), '1 已收到 · 2 已收到');
  console.log('PASS 攻破双岗的士兵中转、按序发令和直通电台故障提示');

  await visit('two-routes', (blocks) => {
    setTail(blocks, 'north', go('south', 1), go('east', 3), target('shell', 'east'), broadcast('southReady'));
    setTail(blocks, 'south', go('north', 1), go('east', 2), target('shell', 'east'), broadcast('northReady'));
    setTail(blocks, 'foot-flag', go('east', 7), { type: 'toy_flag' }, go('east', 1));
  });
  await stepToEnd(page, 'passed');
  assert.equal(await actor(page, 'foot'), 'D8');
  assert.equal(await hasFlag(page), true);
  assert.deepEqual(await readEventNames(page, 'notice'), []);
  assert.deepEqual(await readEventNames(page, 'blocked'), []);
  await visit('two-routes', (blocks) => {
    const variants = twoRoutesWithSoldier.map(({ id, body }) => ({ ...script(blocks, id), ...scopedBlock(currentLevel, body()) }));
    blocks.splice(0, blocks.length, ...variants);
  });
  await stepToEnd(page, 'passed');
  assert.equal(await actor(page, 'foot'), 'D8');
  assert.equal((await readEventNames(page, 'shell')).length, 1);
  assert.match((await readEventNames(page, 'strike'))[0], /士兵向上打击，清除敌方士兵/);
  assert.match((await readEventNames(page, 'send')).join(''), /坦克1广播「任务1完成」.*士兵广播「任务2完成」/);
  await visit('two-routes', (blocks) => {
    const foot = script(blocks, 'foot-flag');
    foot.type = typeFor(currentLevel, 'toy_receive', true);
    foot.fields = { MESSAGE: 'clear' };
    script(blocks, 'south').fields.MESSAGE = 'northReady';
    const oldBroadcast = { type: 'toy_broadcast', fields: { MESSAGE: 'clear' } };
    setTail(blocks, 'south', go('south', 1), go('east', 2), target('shell', 'east'), oldBroadcast);
    findBlock(script(blocks, 'south'), (block) => block.fields?.MESSAGE === 'clear').type =
      typeFor(currentLevel, 'toy_broadcast', true);
  });
  await stepToEnd(page, 'passed');
  assert.match((await readEventNames(page, 'send')).at(-1), /可以夺旗/);
  await visit('two-routes', (blocks) => {
    setTail(blocks, 'north', broadcast('northReady'), go('north', 1), go('east', 3), target('shell', 'east'));
  });
  await stepToEnd(page, 'failed');
  assert.equal(await hasFlag(page), false);
  assert.match((await readEventNames(page, 'notice')).join(''), /先清除这条路上的守卫/);
  await visit('two-routes', (blocks) => {
    setTail(blocks, 'foot-start', go('east', 7), { type: 'toy_flag' });
  });
  await stepToEnd(page, 'failed');
  assert.equal(await hasFlag(page), false);
  assert.match(await summary(page), /还有红方棋子/);
  console.log('PASS 双路破阵的坦克与士兵解法、旧回报存档及夺旗门槛');

  const canyonBody = (blocks) => script(blocks, 'pass-tank-start').next.block.inputs.DO;
  const verifyCanyon = async (id, message, edit = () => {}) => {
    await visit(id, edit);
    await stepToEnd(page, 'passed');
    assert.equal(await actor(page, 'tank'), 'A6');
    assert.equal(await actor(page, 'foot'), 'B6');
    assert.equal((await readEventNames(page, 'receive')).filter((text) => text === '士兵收到「' + message + '」。').length, 4);
    const moves = await page.$$eval('.bridge-log [data-event="east"], .bridge-log [data-event="north"], .bridge-log [data-event="south"]',
      (items) => items.map((item) => item.textContent));
    const round = ['坦克向上移动 1 格。', '坦克向右移动 1 格。', '士兵向右移动 1 格。', '士兵向上移动 1 格。'];
    assert.deepEqual(moves, [...round, ...round, ...round, ...round, '士兵向下移动 1 格。', '士兵向右移动 1 格。']);
    assert.deepEqual((await readEventNames(page, 'check')).filter((text) => text.startsWith('士兵'))
      .map((text) => text.endsWith('条件成立。')), [false, false, false, true]);
  };
  await verifyCanyon('ridge-pass', '跟上');
  assert.deepEqual((await readEventNames(page, 'check')).filter((text) => text.startsWith('坦克'))
    .map((text) => text.endsWith('条件成立。')), [false, false, false, false, true]);
  await verifyCanyon('canyon-relay', '安全');
  assert.equal((await readEventNames(page, 'send')).filter((text) => text.includes('士兵广播')).length, 4);

  await visit('ridge-pass', (blocks) => setTail(blocks, 'pass-tank-start', go('north', 1), go('east', 1), broadcast('atPosition')));
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /放在同一个「重复到 已出峡谷」里/);
  await visit('ridge-pass', (blocks) => {
    const body = canyonBody(blocks);
    body.block = { ...scopedBlock(currentLevel, broadcast('atPosition')), next: { block: body.block } };
  });
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /走完本段再发通知/);
  await visit('ridge-pass', (blocks) => { delete canyonBody(blocks).block.next.block.next; });
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /先回报本段走完/);
  assert.equal(await actor(page, 'foot'), 'E1');
  await visit('ridge-pass', (blocks) => { blocks.splice(blocks.indexOf(script(blocks, 'pass-foot-follow')), 1); });
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /让士兵用一段「当收到」/);
  const addCanyonTail = (blocks, ...commands) => {
    const branch = script(blocks, 'pass-foot-follow').next.block.next.block.next.block;
    branch.next = { block: chain(...commands) };
  };
  await verifyCanyon('ridge-pass', '跟上', (blocks) => addCanyonTail(blocks, step('no_action')));
  await visit('ridge-pass', (blocks) => addCanyonTail(blocks, step('no_action'), step('no_action')));
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /上一段程序还在运行，没接到这次通知/);
  assert.equal(await actor(page, 'foot'), 'D2');

  await visit('canyon-relay', (blocks) => setTail(blocks, 'relay-start', go('east', 1)));
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /把士兵跟上的两步接在坦克通知的「当收到」下面/);
  await visit('canyon-relay', (blocks) => setTail(blocks, 'relay-tank-follow', go('north', 1), go('east', 1)));
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /还有一段没有走完并回报/);
  await visit('canyon-relay', (blocks) => setTail(blocks, 'relay-foot-follow', go('east', 1), broadcast('advance')));
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /跟完本段的两步/);

  await verifyCanyon('canyon-relay', '安全', (blocks) => {
    const root = script(blocks, 'relay-start');
    root.next = { block: { type: 'toy_no_action', next: root.next } };
  });
  assert.equal((await readEventNames(page, 'no_action')).length, 1);
  console.log('PASS 两关峡谷接力、四次有效回报、缺报、早报、抢走、漏接与替代程序');

  for (const sample of [0, .75]) {
    for (const northFirst of [false, true]) {
      await visit('final-flag', (blocks) => {
        if (!northFirst) return;
        const firstSouthMove = script(blocks, 'final-south').next.block;
        firstSouthMove.next = { block: chain(go('south', 1), go('north', 1), go('south', 1), go('north', 1),
          go('south', 1), go('north', 1), firstSouthMove.next.block) };
        const northCrossing = script(blocks, 'final-north').next.block.next.block;
        northCrossing.fields.AMOUNT = 1;
        northCrossing.next = { block: chain(go('east', 1), northCrossing.next.block) };
      });
      await sampleNextRun(page, sample);
      await stepToEnd(page, 'passed');
      const sends = await readEventNames(page, 'send');
      assert.deepEqual(sends.filter((text) => /「任务[12]完成」/.test(text)).map((text) => text.includes('任务1')), [northFirst, !northFirst]);
      assert.equal(sends[0], '士兵广播「执行任务1和2」。');
      assert.equal(sends.length, 6);
      assert.ok(sends.some((text) => text.includes(sample ? '执行任务3-2' : '执行任务3-1')));
      assert.equal(sends.filter((text) => text.includes('执行任务4')).length, 1);
      assert.equal((await readEventNames(page, 'repeat')).length, 2);
      assert.match((await readEventNames(page, 'missile'))[0], sample ? /E8/ : /D9/);
      assert.equal((await readEventNames(page, 'strike')).length, 1);
    }
  }
  await visit('final-flag', (blocks) => {
    const beforeLoop = script(blocks, 'final-north').next.block.next.block;
    const loop = beforeLoop.next.block;
    beforeLoop.next = { block: chain(go('east', 1), go('north', 1), go('east', 1), go('north', 1), loop.next.block) };
  });
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /「重复」里的同一条移动指令/);
  await visit('final-flag', (blocks) => {
    const beforeChoice = script(blocks, 'final-south').next.block.next.block.next.block;
    beforeChoice.next = { block: beforeChoice.next.block.inputs.DO.block };
  });
  await sampleNextRun(page, 0);
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /用雷达条件判断南路目标/);
  await visit('final-flag', (blocks) => {
    const northReport = findBlock(script(blocks, 'final-north'), (block) => block.next?.block.fields?.MESSAGE === 'northReady');
    northReport.next = undefined;
    script(blocks, 'final-supportMystery2').next.block.next.block.fields.MESSAGE = 'clear';
  });
  await sampleNextRun(page, .75);
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /两路有效回报/);
  assert.equal(await hasFlag(page), false);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: originalMedia ? 'reduce' : 'no-preference' }]);
  console.log('PASS 终关架桥、两轮有效循环、两种敌情与回报顺序，以及缺循环、缺分支和提前放行反馈');
}

async function verifyHillDispatch(page) {
  const id = 'hill';
  const { hill } = await import('../src/levels/hill.js');
  const { branch, broadcast, chain, go, result, scopedBlock, start, target } = await import('../src/levels/scripts.js');
  const conditionBlock = (tank) => findBlock(tank, (block) => block.type === 'toy_if_else');
  const tankBlock = (blocks) => blocks.find(({ id }) => id === 'script-tank');
  const load = (edit) => loadSavedFixture(page, id, edit);
  const run = async (sample, outcome) => { await sampleNextRun(page, sample); await stepToEnd(page, outcome); };
  await openMission(page, id, '环丘攻坚');

  await load((blocks) => { tankBlock(blocks).next = tankBlock(blocks).next.block.next; });
  await run(0, 'failed');
  assert.match(await summary(page), /先呼叫雷达探测.*未知敌人1/);

  await load((blocks) => {
    const before = findBlock(tankBlock(blocks), (block) => block.next?.block.type === 'toy_if_else');
    const conditional = before.next.block;
    const shell = conditional.inputs.DO.block;
    shell.next.block.next = conditional.next;
    before.next = { block: shell };
  });
  await run(0.9, 'failed');
  assert.match(await summary(page), /把开炮积木放进.*未知敌人1.*判断分支/);

  await load((blocks) => { conditionBlock(tankBlock(blocks)).inputs.ELSE.block.fields.MESSAGE = 'supportMystery2'; });
  await run(0, 'failed');
  assert.match(await summary(page), /雷达条件确认未知敌人2是飞机/);
  assert.deepEqual(await readEventNames(page, 'missile'), []);

  await load((blocks) => {
    const launcher = blocks.find(({ id }) => id === 'script-launcher-1');
    launcher.next.block.fields = { COORD_ROW: 'B', COORD_COLUMN: '7' };
  });
  await run(0, 'failed');
  assert.match(await summary(page), /导弹要瞄准口令指定的未知敌人1（D5）/);
  assert.equal(await page.$eval('#stage [data-stage-metric="ammo"] dd', (node) => node.textContent), '1 枚');

  await load((blocks) => {
    const tank = tankBlock(blocks);
    tank.next = { block: { type: 'toy_broadcast_hill', fields: { MESSAGE: 'target1Clear' }, next: tank.next } };
    const launcher = blocks.find(({ id }) => id === 'script-launcher-1');
    delete launcher.next.block.next;
  });
  await run(0, 'failed');
  assert.match((await readEventNames(page, 'notice'))[0], /先清除未知敌人1/);
  assert.equal(await actor(page, 'foot'), 'D1');
  assert.equal((await readEventNames(page, 'receive-all')).length, 1);

  await load((blocks) => {
    const launcher = blocks.find(({ id }) => id === 'script-launcher-1');
    delete launcher.next.block.next;
  });
  await run(0, 'failed');
  assert.match(await summary(page), /请让完成任务的角色广播「任务1完成」/);

  await load((blocks) => {
    const attack = (cell, direction, report, request) => branch(true, result(cell, 'plane'), broadcast(request),
      chain(target('shell', direction), broadcast(report)));
    const alternative = scopedBlock(hill, chain(start(), target('radar', 'B7'), target('radar', 'D5'),
      go('north', 1), go('east', 5), attack('B7', 'north', 'target2Clear', 'supportMystery2'),
      go('west', 2), attack('D5', 'south', 'target1Clear', 'supportMystery1')));
    tankBlock(blocks).next = alternative.next;
  });
  await run(0, 'passed');
  assert.match((await readEventNames(page, 'missile'))[0], /D5/);
  await run(0.9, 'passed');
  assert.deepEqual((await readEventNames(page, 'receive-all')).map((event) => event.match(/收到「任务([12])完成」/)[1]), ['2', '1']);
  assert.equal(await actor(page, 'tank'), 'C5');
  console.log('PASS 环丘攻坚的漏探测、无条件开炮、错口令、错坐标与提前回报，允许反向判断和倒序回报');
}

async function verifyStairHillRules(page) {
  await openMission(page, 'stair-hill', '突破台阶坡');
  assert.equal(await page.$('.blocklyFlyout .toy_missile, .blocklyFlyout .toy_radar_stair-hill'), null);
  assert.deepEqual(await page.$$eval('#stage .board-marker.station', (nodes) => nodes.map((node) => node.textContent)),
    ['1', '2', '3', '4']);
  for (const button of ['#btnStep', '#btnRun']) {
    await loadSavedFixture(page, 'stair-hill', ([tank]) => {
      const loop = tank.next.block;
      let next = loop.next;
      for (let i = 0; i < 4; i++) {
        const east = structuredClone(loop.inputs.DO.block);
        east.next.block.next = next;
        next = { block: east };
      }
      tank.next = next;
    });
    assert.equal(await page.$eval('#stage [data-stage-metric="route-blocks"][data-state="exceeded"] dd',
      (node) => node.textContent), '8 / 3 个');
    await page.click(button);
    await page.waitForSelector('#runStatus[data-state="failed"]');
    assert.match(await summary(page), /用了 8 个行进积木，最多 3 个/);
    assert.equal(await actor(page, 'tank'), 'F1');
    assert.ok(await page.$('#locateProblem'));
  }
  await loadSavedFixture(page, 'stair-hill', ([tank]) => { delete tank.next.block.inputs; });
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /循环里面还没有可以执行的动作/);
  await loadSavedFixture(page, 'stair-hill', ([tank]) => { tank.next.block.fields.N = 3; });
  await stepToEnd(page, 'failed');
  assert.equal(await actor(page, 'tank'), 'C4');
  assert.equal(await hasFlag(page), false);
  await loadSavedFixture(page, 'stair-hill', ([tank]) => {
    const loop = tank.next.block;
    const report = loop.next.block.next.block;
    loop.next.block.next = undefined;
    tank.next = { block: { ...report, next: tank.next } };
  });
  await stepToEnd(page, 'failed');
  assert.equal(await actor(page, 'foot'), 'A1');
  assert.match((await readEventNames(page, 'notice'))[0], /先清除.*守卫/);
  console.log('PASS 突破台阶坡的 3 积木上限、缺少动作、未走完、提前回报');
}

async function verifyLearningFailures(page) {
  const visit = async (id, edit) => {
    await page.goto(candidate + '#' + id + '/code');
    await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
    await loadSavedFixture(page, id, edit);
  };
  await visit('two-routes');
  await page.click('#btnStep');
  const moving = await page.$eval('#btnStep', (button) => {
    button.click();
    const disabled = button.disabled;
    button.click();
    button.click();
    return { disabled, cell: document.querySelector('#stage [data-actor="tank"]').dataset.cell };
  });
  assert.deepEqual(moving, { disabled: true, cell: 'B2' });
  await page.waitForSelector('#stage [data-actor="tank"][data-cell="A2"]');
  assert.equal((await readEventNames(page, 'shell')).length, 0);
  await visit('two-receivers', (blocks) => {
    const launch = blocks.find(({ id }) => id === 'script-launcher-start');
    launch.next = launch.next.block.next;
  });
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /先呼叫雷达/);
  assert.ok(await page.$('#locateProblem'));

  // If both targets are tanks, either can take the missile and the tank can clear the other.
  await visit('two-receivers', (blocks) => {
    const launch = blocks.find(({ id }) => id === 'script-launcher-start');
    findBlock(launch, (block) => block.type === 'toy_missile').fields.COORD_COLUMN = '8';
    blocks.find(({ id }) => id === 'script-tank').next.block.fields.AMOUNT = 4;
  });
  await sampleNextRun(page, 0);
  await stepToEnd(page, 'passed');
  assert.equal(await hasFlag(page), true);

  await visit('two-receivers', (blocks) => {
    blocks.splice(blocks.findIndex(({ id }) => id === 'script-tank'), 1);
  });
  await sampleNextRun(page, 0.75);
  await stepToEnd(page, 'failed');
  assert.ok(await page.$('#stage [data-contact="tank"][data-cell="B8"]'));
  assert.equal(await page.$eval('#stage [data-stage-metric="ammo"] dd', (supply) => supply.textContent), '0 枚');
  assert.equal(await hasFlag(page), false);

  // If the hidden target is a tank, a legal alternative can clear both targets without a missile.
  await visit('two-receivers', (blocks) => {
    const launch = blocks.find(({ id }) => id === 'script-launcher-start');
    const radar = launch.next.block;
    radar.next = radar.next.block.next;
    const tank = blocks.find(({ id }) => id === 'script-tank');
    const move = tank.next.block;
    move.fields.AMOUNT = 4;
    const hit = move.next.block;
    hit.next = { block: { type: 'toy_go_east', fields: { AMOUNT: 2 },
      next: { block: { type: 'toy_shell', fields: { TARGET: 'east' }, next: hit.next } } } };
  });
  await sampleNextRun(page, 0);
  await stepToEnd(page, 'passed');
  assert.equal(await hasFlag(page), true);
  assert.equal((await readEventNames(page, 'shell')).length, 2);
  assert.equal((await readEventNames(page, 'missile')).length, 0);

  // Early notification is legal when the tank still reaches the target after the missile clears the route.
  await visit('two-receivers', (blocks) => {
    const launch = blocks.find(({ id }) => id === 'script-launcher-start');
    const tank = blocks.find(({ id }) => id === 'script-tank');
    const send = { type: 'toy_broadcast_two-receivers', fields: { MESSAGE: 'engage' } };
    const radar = launch.next.block;
    radar.next = { block: { ...send, next: radar.next } };
    tank.next.block.fields.AMOUNT = 5;
    tank.next = { block: { type: 'toy_go_east', fields: { AMOUNT: 1 }, next: tank.next } };
    blocks.push({ ...tank, id: 'script-idle-listener', data: 'tank', y: 295, next: undefined });
  });
  await sampleNextRun(page, 0);
  await stepToEnd(page, 'passed');
  assert.equal(await hasFlag(page), true);

  for (const delayNorth of [false, true]) {
    await visit('summit', (blocks) => {
      if (!delayNorth) return;
      const moving = blocks.find(({ id }) => id === 'script-north').next.block;
      moving.fields.AMOUNT = 2;
      moving.next = { block: { type: 'toy_go_east', fields: { AMOUNT: 2 }, next: moving.next } };
    });
    await stepToEnd(page, 'passed');
    assert.deepEqual((await readEventNames(page, 'send')).flatMap((msg) => msg.match(/任务([12])完成/)?.[1] ?? []),
      delayNorth ? ['2', '1'] : ['1', '2']);
    assert.equal((await readEventNames(page, 'missile')).length, 1);
  }
  const { branch, broadcast, chain, receive, scopedBlock, target } = await import('../src/levels/scripts.js');
  await visit('summit', (blocks) => {
    blocks.splice(blocks.findIndex(({ id }) => id === 'script-dispatch-all'), 1);
    for (const [lane, message] of [['north', 'northReady'], ['south', 'southReady']]) {
      blocks.push({
        ...scopedBlock({ id: 'summit' }, chain(receive(message), branch(false, target('last_report', message),
          chain(target('missile', 'B8'), broadcast('clear'))))),
        id: 'script-dispatch-' + lane, x: 0, y: 42,
      });
    }
  });
  await stepToEnd(page, 'passed');
  assert.equal((await readEventNames(page, 'missile')).length, 1);
  assert.equal((await readEventNames(page, 'receive-all')).length, 0);
  await visit('summit', (blocks) => {
    const launcher = blocks.find(({ id }) => id === 'script-dispatch-all');
    launcher.type = 'toy_receive_summit';
    launcher.fields = { MESSAGE: 'depart' };
    launcher.next = { block: { type: 'toy_missile', fields: { COORD_ROW: 'B', COORD_COLUMN: '8' } } };
  });
  await stepToEnd(page, 'failed');
  assert.match(await summary(page), /还没收到两路有效回报/);
  assert.equal(await page.$eval('#stage [data-stage-metric="ammo"] dd', (supply) => supply.textContent), '1 枚');
  assert.deepEqual(await readEventNames(page, 'missile'), []);
  await visit('summit', (blocks) => {
    const foot = blocks.find(({ id }) => id === 'script-foot-start');
    foot.next = { block: { type: 'toy_broadcast_summit', fields: { MESSAGE: 'northReady' }, next: foot.next } };
  });
  await stepToEnd(page, 'passed');
  assert.match((await readEventNames(page, 'notice'))[0], /暂不计入报到/);
  console.log('PASS 合法替代解、未探明、目标为空、两种回执次序与提前报到提醒');
}

async function verifyLauncherStarterAndLanes(page) {
  await page.goto(candidate + '#two-receivers/code');
  await page.waitForSelector(starterRoot);
  for (const attached of [false, true]) {
    await loadSavedFixture(page, 'two-receivers', (blocks) => {
      const oldStart = { type: 'toy_start', id: 'old-foot-start', data: 'foot', x: 8, y: 12, movable: false, deletable: false };
      if (attached) oldStart.next = { block: { type: 'toy_go_east', fields: { AMOUNT: 1 } } };
      blocks.splice(1, 0, oldStart);
    });
    const roots = await savedRootsFor(page, 'two-receivers');
    assert.equal(roots.filter(({ movable, deletable }) => movable === false && deletable === false).length, 1);
    assert.equal(roots.find(({ id }) => id === 'script-launcher-start').movable, false);
    const old = roots.find(({ id }) => id === 'old-foot-start');
    assert.equal(Boolean(old), attached);
    if (attached) assert.ok(old.next && old.movable !== false && old.deletable !== false);
  }
  await loadSavedFixture(page, 'two-receivers', (blocks) => {
    blocks.splice(0, blocks.length, { type: 'toy_start', id: 'unversioned-foot-start', data: 'foot', x: 8, y: 12,
      movable: false, deletable: false, next: { block: { type: 'toy_go_east', fields: { AMOUNT: 1 } } } });
  }, true);
  const migrated = await savedRootsFor(page, 'two-receivers');
  assert.ok(migrated.some(({ id, data, movable, next }) => id === 'unversioned-foot-start' &&
    data === 'foot' && movable !== false && next?.block.type === 'toy_go_east'));
  assert.ok(migrated.some(({ data, movable }) => data === 'launcher' && movable === false));
  for (const role of ['tank', 'foot']) {
    await loadSavedFixture(page, 'two-receivers', (blocks) => {
      const launcher = blocks.find(({ id }) => id === 'script-launcher-start');
      launcher.next = { block: { type: 'toy_broadcast_two-receivers', fields: { MESSAGE: 'engage' } } };
      blocks.splice(0, blocks.length, launcher, { type: 'toy_receive_two-receivers',
        fields: { MESSAGE: 'engage' }, id: 'wrong-lane-start', data: role, x: 8, y: 45,
        next: { block: { type: 'toy_missile', fields: { COORD_ROW: 'B', COORD_COLUMN: '8' } } } });
    });
    const misplaced = '#ws [data-id="wrong-lane-start"] .toy_missile.missile-wrong-lane';
    await page.waitForSelector(misplaced);
    await page.click(misplaced + ' > .blocklyPath');
    assert.equal((await page.$$('#stage .target-grid:not([hidden])')).length, 0);
    await stepToEnd(page, 'failed');
    assert.match(await summary(page), /只能用在导弹车的泳道/);
    assert.equal(await page.$eval('#stage [data-stage-metric="ammo"] dd', (node) => node.textContent), '1 枚');
    assert.ok(await page.$('#stage [data-contact="tank"][data-cell="B8"]'));
  }
  console.log('PASS 教学 3 导弹车固定开始、旧草稿无损迁移；坦克和士兵的导弹模块标红且禁止发射');
}

async function verifyOpenStarter(page) {
  await openMission(page, 'hill', '环丘攻坚');
  if ((await savedRootsFor(page, 'hill')).length) await resetProgram(page);
  assert.deepEqual(await savedRootsFor(page, 'hill'), []);
  const lane = await rect(page, '.lane-labels [data-actor="launcher"]');
  const canvas = await rect(page, '.editor-canvas');
  await selectEditorCategory(page, 1);
  await dragBlock(page, await rect(page, '.blocklyFlyout .toy_start > .blocklyPath'), lane.left + 32, canvas.top + 24);
  await page.waitForFunction(() => {
    const roots = JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')).drafts.hill?.blocks?.blocks ?? [];
    return roots.some((block) => block.data === 'launcher' && block.type === 'toy_start' && block.movable !== false);
  });
  await page.reload();
  await page.waitForSelector(workspaceRoots + '.toy_start');
  assert.equal((await savedRootsFor(page, 'hill'))[0].data, 'launcher');
  await resetProgram(page);
  assert.deepEqual(await savedRootsFor(page, 'hill'), []);

  for (const actor of ['foot', 'launcher']) {
    await loadSavedFixture(page, 'hill', (blocks) => {
      const start = blocks.find(({ id }) => id === 'script-tank');
      start.type = 'toy_receive_hill';
      start.fields = { MESSAGE: 'engage' };
      blocks.push({ id: 'other-start', type: 'toy_start', data: actor, x: actor === 'foot' ? 8 : 508, y: 270,
        next: { block: { type: 'toy_broadcast_hill', fields: { MESSAGE: 'engage' } } } });
    });
    await sampleNextRun(page, 0);
    await stepToEnd(page, 'passed');
    assert.match((await readEventNames(page, 'send'))[0], actor === 'foot' ? /^士兵/ : /^导弹车/);
    assert.match((await readEventNames(page, 'radar'))[0], /^坦克/);
  }

  await loadSavedFixture(page, 'hill', (blocks) => {
    const first = blocks.find(({ id }) => id === 'script-tank');
    Object.assign(first, { movable: false, deletable: false });
  });
  const first = (await savedRootsFor(page, 'hill')).find(({ id }) => id === 'script-tank');
  assert.equal(first.movable, undefined);
  assert.equal(first.deletable, undefined);
  assert.ok(first.next, '旧固定起点上的程序应保留');
  console.log('PASS 空程序、拖入首发、刷新还原、重置清空；士兵、坦克和导弹车首发均有解');
}

async function verifyMissilePickerAndRun(page) {
  await page.goto(candidate + '#hill/code');
  await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
  await loadSavedFixture(page, 'hill', (blocks) => {
    findBlock(blocks.find(({ id }) => id === 'script-launcher-1'), (block) => block.type === 'toy_missile').fields = { TARGET: 'A1' };
  });
  const aiming = root('launcher-1') + ' .toy_missile';
  assert.deepEqual(await page.$eval(aiming, (block) => [...block.querySelectorAll('.blocklyDropdownField')]
    .filter((field) => field.closest('.blocklyBlock') === block)
    .map((field) => field.textContent.trim())), ['A', '1']);
  const boundsBefore = await rect(page, '#stage .bridge-board');
  assert.equal(await page.$eval('#stage .board-cols', (node) => getComputedStyle(node).display), 'grid');
  assert.equal(await page.$('#stage .stage-instruction'), null);
  await page.click(aiming + ' > .blocklyPath');
  await page.waitForSelector('#stage [data-target-cell="D5"]', { visible: true });
  assert.equal(await page.$eval('#stage .stage-instruction dd', (node) => node.textContent), '点击棋盘选择导弹坐标');
  await page.click('#stage [data-target-cell="D5"]');
  await page.waitForFunction(() => {
    const saved = JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1'));
    const { COORD_ROW, COORD_COLUMN, TARGET } = saved.drafts.hill.blocks.blocks.find(({ id }) => id === 'script-launcher-1').next.block.fields;
    return COORD_ROW === 'D' && COORD_COLUMN === '5' && TARGET === undefined;
  });
  assert.deepEqual(await rect(page, '#stage .bridge-board'), boundsBefore);
  await sampleNextRun(page, 0, '#btnRun');
  await page.click('#btnRun');
  await page.waitForSelector('#stage .toy-missile[data-destination="D5"]', { timeout: 15000 });
  assert.equal(await page.$('#stage .stage-instruction'), null);
  assert.match(await summary(page), /导弹正在飞向 D5/);
  assert.ok(await page.$('#stage [data-contact="plane"][data-cell="D5"]'));
  await page.click('#whoBtn');
  await page.waitForSelector('.dialog[open] .learner-options');
  await page.waitForSelector('#stage [data-contact="cleared"][data-cell="D5"]');
  await page.waitForSelector('#runStatus[data-state="passed"]', { timeout: 15000 });
  assert.ok(await hasFlag(page));
  assert.equal(await page.$('.win-dialog[open]'), null, '等已打开的家长菜单关闭后再展示过关弹窗');
  await page.click('.dialog[open] .dlg-close');
  const runTrace = await trace(page);
  assert.equal((await checkReward(page, 'next')).gain, '本关已获 2 颗星');
  await page.waitForSelector('#taskPage:not([hidden]) #startCode[href="#final-flag/code"]');
  await page.goto(candidate + '#hill/code');
  await page.reload();
  await page.waitForSelector('#codePage:not([hidden]) ' + root('launcher-1'));
  await sampleNextRun(page, 0);
  await stepToEnd(page, 'passed');
  assert.deepEqual(await trace(page), runTrace);
  console.log('PASS 舞台选导弹坐标、运行全部与单步一致、通关弹窗排队和下一关');
}

async function verifyOldProgress(page) {
  await page.goto(candidate + '#wrong-radio/code');
  await page.waitForSelector(starterRoot);
  await loadSavedFixture(page, 'wrong-radio');
  await page.evaluate(() => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    delete saved.drafts['wrong-radio'].levelVersion;
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await page.waitForSelector(starterRoot);
  assert.equal((await savedRootsFor(page, 'wrong-radio')).length, 1);
  const levelMigration = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')));
  assert.equal(levelMigration.drafts['wrong-radio'].levelVersion, 1);
  assert.equal(levelMigration.previousDrafts['wrong-radio'].at(-1).blocks.blocks.length, 4);
  assert.equal(levelMigration.stars['wrong-radio'], 1);
  await page.evaluate(() => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    delete saved.rulesVersion;
    saved.drafts['wrong-radio'] = { oldTutorial: true };
    saved.trials = { 'wrong-radio': { signature: 'old', passed: ['A'] } };
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await page.waitForSelector(starterRoot);
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '22');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')));
  assert.equal(saved.rulesVersion, 1);
  assert.deepEqual(saved.previousDrafts['wrong-radio'].at(-1), { oldTutorial: true });
  assert.equal(saved.trials, undefined);
  assert.equal(saved.drafts['wrong-radio'].blocks.blocks.length, 1);
  assert.ok(saved.drafts['first-radio'].blocks.blocks.length > 1);
  await page.evaluate(() => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    saved.drafts['ridge-pass'] = { blocks: { languageVersion: 0, blocks: [
      { type: 'toy_start', id: 'old-ridge-start', data: 'foot',
        next: { block: { type: 'toy_broadcast_ridge-pass', fields: { MESSAGE: 'advance' } } } },
      { type: 'toy_receive_ridge-pass', fields: { MESSAGE: 'atPosition' },
        next: { block: { type: 'toy_if_else', inputs: { COND: { block: { type: 'toy_tank_at_exit' } } } } } },
    ] } };
    localStorage.setItem(key, JSON.stringify(saved));
    history.replaceState(null, '', '#ridge-pass/code');
  });
  await page.reload();
  await page.waitForSelector(starterRoot);
  const ridgeMigration = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')));
  assert.equal(ridgeMigration.stars['ridge-pass'], 2);
  assert.equal(ridgeMigration.previousDrafts['ridge-pass'].at(-1).blocks.blocks[0].id, 'old-ridge-start');
  assert.equal(ridgeMigration.drafts['ridge-pass'].levelVersion, 3);
  assert.equal((await savedRootsFor(page, 'ridge-pass')).length, 1);
  await verifyOldFinalDraft(page);
  console.log('PASS 换版保留已得星星和兼容草稿，旧关草稿备份，按新版重新验证');
}

async function verifyOldFinalDraft(page) {
  await page.evaluate(() => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    saved.stars['final-flag'] = 3;
    saved.drafts['final-flag'] = { blocks: { languageVersion: 0, blocks: [
      { type: 'toy_start', id: 'old-finale-start', data: 'foot',
        next: { block: { type: 'toy_radar_final-flag', fields: { TARGET: 'C6' } } } },
    ] } };
    localStorage.setItem(key, JSON.stringify(saved));
    history.replaceState(null, '', '#final-flag/code');
  });
  await page.reload();
  await page.waitForSelector(starterRoot);
  const progress = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')));
  assert.equal(progress.stars['final-flag'], 3);
  assert.equal(progress.previousDrafts['final-flag'].at(-1).blocks.blocks[0].id, 'old-finale-start');
  assert.equal(progress.drafts['final-flag'].levelVersion, 1);
  assert.equal(progress.drafts['final-flag'].blocks.blocks.length, 1);
  assert.equal(await page.$eval('.campaign-rank', (node) => node.textContent), '少将');
  assert.equal((await page.$$('#stage .bridge-cell')).length, 54);
  assert.ok(await page.$('.blocklyFlyout .toy_missile_final-flag'));
}

async function verifyReplacedSixth(page) {
  const oldDraft = { blocks: { languageVersion: 0, blocks: [{ type: 'toy_start', id: 'old-sixth', data: 'foot' }] } };
  const previous = await page.evaluate((draft) => {
    const key = 'toy-brigade-u1-03-v1';
    const previous = localStorage.getItem(key);
    localStorage.setItem(key, JSON.stringify({
      rulesVersion: 1, last: 'switched-targets', stars: { 'switched-targets': 3 }, drafts: { 'switched-targets': draft },
    }));
    history.replaceState(null, '', '#switched-targets/code');
    return previous;
  }, oldDraft);
  await page.reload();
  await page.waitForSelector('#mapPage:not([hidden]) .campaign-map');
  assert.equal(new URL(page.url()).hash, '#map');
  assert.equal(await page.$('#mapPage a[href="#switched-targets"]'), null);
  assert.equal(await page.$eval('.campaign-card[data-level="canyon-relay"]', (card) => card.dataset.earned), 'false');
  assert.equal(await page.$eval('.campaign-rank', (node) => node.textContent), '上校');
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '3');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')));
  assert.equal(saved.drafts['switched-targets'], undefined);
  assert.deepEqual(saved.previousDrafts['switched-targets'], [oldDraft]);

  await page.goto(candidate + '#canyon-relay/code');
  await loadSavedFixture(page, 'canyon-relay');
  const reward = await stepToEnd(page, 'passed');
  assert.equal(reward.gain, '本关已获 3 颗星');
  assert.equal(reward.rank, '当前军衔 上校');
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '3');
  await page.goto(candidate + '#map');
  await page.waitForSelector('.campaign-card[data-level="canyon-relay"][data-earned="true"]');
  await page.evaluate((previous) => localStorage.setItem('toy-brigade-u1-03-v1', previous), previous);
  await page.reload();
  console.log('PASS 旧突击双卡岗草稿归档，旧星和军衔保留，峡谷接力独立通关、奖励只计一次');
}

async function verifyRetiredMission(page) {
  await page.goto(candidate + '#map');
  await page.waitForSelector('#mapPage:not([hidden]) .campaign-map');
  const archivedDraft = { blocks: { languageVersion: 0, blocks: [{ type: 'toy_start', id: 'old-harbor-start' }] } };
  await page.evaluate((draft) => {
    const key = 'toy-brigade-u1-03-v1';
    const saved = JSON.parse(localStorage.getItem(key));
    saved.last = 'harbor';
    saved.stars.harbor = 1;
    saved.drafts.harbor = draft;
    localStorage.setItem(key, JSON.stringify(saved));
    history.replaceState(null, '', '#harbor/code');
  }, archivedDraft);
  await page.reload();
  await page.waitForSelector('#mapPage:not([hidden]) .campaign-map');
  assert.equal(new URL(page.url()).hash, '#map');
  assert.equal(await page.$('#mapPage a[href="#harbor"]'), null);
  assert.equal((await page.$$('#mapPage .campaign-card[data-earned="true"]')).length, 11);
  assert.equal(await page.$eval('#totalCount', (node) => node.textContent), '22');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1')));
  assert.equal(saved.stars.harbor, 1);
  assert.deepEqual(saved.drafts.harbor, archivedDraft);

  await page.goto(candidate + '#harbor');
  await page.waitForFunction(() => location.hash === '#map');
  await page.click('.campaign-card[href="#two-routes"]');
  await page.waitForSelector('#crumbBtn');
  await page.click('#crumbBtn');
  const picker = 'dialog.grouped-picker[open]';
  await page.waitForSelector(picker);
  assert.equal(await page.$(picker + ' [data-level="harbor"]'), null);
  assert.deepEqual(await page.$$eval(picker + ' [data-chapter="mission"] [data-level]', (cards) =>
    cards.map((card) => [card.dataset.level, card.querySelector('.picker-level-order').textContent])), [
    ['two-routes', '第 1 关'], ['two-orders', '第 2 关'], ['stair-hill', '第 3 关'], ['ridge-pass', '第 4 关'],
    ['canyon-relay', '第 5 关'], ['summit', '第 6 关'], ['hill', '第 7 关'], ['final-flag', '第 8 关'],
  ]);
  console.log('PASS 打通渡口旧链接回到地图，选关已移除并重新编号，旧星星和草稿保留在存档');
}

async function verifySummitLayout(page) {
  await page.goto(candidate + '#summit/code');
  await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
  await loadSavedFixture(page, 'summit');
  const ids = [['foot-start', 'foot-flag'], ['north'], ['south'], ['dispatch-all']];
  for (const [width, height] of [[981, 768], [1024, 768], [1268, 859], [1536, 1024]]) {
    await page.setViewport({ width, height });
    for (const open of [false, true]) {
      const expanded = await page.$eval('#btnPalette', (node) => node.getAttribute('aria-expanded') === 'true');
      if (expanded !== open) await page.click('#btnPalette');
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const lanes = await rect(page, '.lane-labels');
      const workspace = await rect(page, '#programViewport');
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

async function verifyRadarLayout(page) {
  await page.goto(candidate + '#two-receivers/code');
  await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
  await loadSavedFixture(page, 'two-receivers', (blocks) => {
    const soldier = blocks.find(({ id }) => id === 'script-foot-flag');
    soldier.next = { block: { type: 'toy_if_else', inputs: {
      COND: { block: { type: 'toy_radar_result_two-receivers', fields: { TARGET: 'B6', VALUE: 'tank' } } },
      DO: soldier.next,
      ELSE: { block: { type: 'toy_broadcast_two-receivers', fields: { MESSAGE: 'engage' } } },
    } } };
  });
  for (const [width, height] of [[1024, 768], [1268, 859], [1536, 1024]]) {
    await page.setViewport({ width, height });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const divider = await rect(page, '.lane-divider');
    const first = await rect(page, root('foot-flag'));
    const palette = await rect(page, '.blocklyFlyoutBackground');
    const example = await rect(page, '.blocklyFlyout .toy_radar_two-receivers');
    const board = await rect(page, '#stage .bridge-board');
    assert.ok(first.right < divider.left, width + ' 雷达条件挤到下一条泳道');
    assert.ok(example.right < palette.right, width + ' 模块栏雷达动作截断');
    const boardWidth = board.right - board.left;
    const boardHeight = board.bottom - board.top;
    assert.ok(boardWidth >= 200 && Math.abs(boardWidth - boardHeight * 2) < 4 && board.bottom < height,
      width + ' 雷达关棋盘走样');
  }
  await sampleNextRun(page, 0);
  await stepToEnd(page, 'passed');
  console.log('PASS 雷达动作在三个横屏尺寸内完整显示，含旧雷达条件的草稿可打开并通关');
}

async function main() {
  await verifyRules();
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    const network = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => { if (/^https?:/.test(request.url())) network.push(request.url()); });
    await page.setViewport({ width: 1024, height: 768 });
    await page.goto(candidate);
    await page.waitForSelector('.campaign-map');
    await verifyCampaignMapLayout(page);
    await verifyLessonHeaderLayout(page);
    await verifyRunbarLayout(page);
    await verifyEditorHeaderLayout(page);
    await verifyTaskPages(page);
    await verifyRadioPractice(page);
    await verifyFreshDrag(page);
    await verifyPlayableLevels(page);
    await verifyHillDispatch(page);
    await verifyStairHillRules(page);
    await verifyParallelRadio(page);
    await verifyBroadcastNecessity(page);
    await verifyCampaignRules(page);
    await verifyLearningFailures(page);
    await verifyLauncherStarterAndLanes(page);
    await verifyOpenStarter(page);
    await verifyRadarLayout(page);
    await verifySummitLayout(page);
    await verifyMissilePickerAndRun(page);
    await verifyOldProgress(page);
    await verifyReplacedSixth(page);
    await verifyRetiredMission(page);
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
