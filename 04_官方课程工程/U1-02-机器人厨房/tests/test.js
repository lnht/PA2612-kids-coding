const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { pathToFileURL } = require('node:url');
const { buildHtml } = require('../build.js');
const { verifyCourse } = require('./test-course.js');
const { verifyExpedition, verifyOfflineExpedition } = require('./test-expedition.js');
const puppeteer = require('puppeteer-core');

const shots = process.env.QA_SHOTS;
const chrome = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const eggLoop = { type: 'kc_repeat_until', condition: 'kc_egg_golden', action: 'kc_stir_egg' };
const tomatoLoop = { type: 'kc_repeat_until', condition: 'kc_tomato_soft', action: 'kc_stir_tomato' };
const opening = ['kc_start', 'kc_pour_oil', 'kc_add_egg', eggLoop, 'kc_plate_egg', 'kc_add_tomato'];
const finish = ['kc_pour_back', 'kc_mix', 'kc_serve'];
const correct = [...opening, tomatoLoop, ...finish];

async function loadProgram(page, program) {
  await page.evaluate((items) => {
    const { Blockly, workspace, fitProgram, resetRun, toggleWsHint } = window.__P1__;
    function serialize(items) {
      return items.reduceRight((next, item) => {
        const block = typeof item === 'string' ? { type: item } : {
          type: item.type,
          ...(item.count === undefined ? {} : { fields: { N: item.count } }),
          inputs: {
            ...(item.condition ? { COND: { block: { type: item.condition } } } : {}),
            ...(item.action || item.body ? { DO: { block: serialize(item.body ?? [item.action]) } } : {}),
            ...(item.otherwise ? { ELSE: { block: serialize(item.otherwise) } } : {}),
          },
        };
        if (next) block.next = { block: next };
        return block;
      }, null);
    }
    const chain = serialize(items);
    Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [chain] } }, workspace);
    fitProgram();
    resetRun();
    toggleWsHint();
    window.__P1__.persistProgram();
  }, program);
  await page.waitForFunction(() => !window.__P1__.state.playback);
}

async function capture(page, name) {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: path.join(shots, name + '.png'), fullPage: true });
}

const text = (page, selector) => page.$eval(selector, (element) => element.textContent);

async function openEditor(page) {
  const title = await text(page, '#taskTitle');
  await page.click('#startCode');
  await page.waitForSelector('.blocklyFlyout .blocklyDraggable', { visible: true });
  assert.equal(await text(page, '#stageTitle'), title);
}

async function run() {
  const debugHtml = await buildHtml({ debug: true, platform: true });
  const server = http.createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(debugHtml);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/u1-02.html`;
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true }).catch((error) => {
    server.close();
    throw error;
  });
  const errors = [];
  const open = async (width, height, touch = false, hash = '#l04') => {
    const page = await browser.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (!/^(file:|data:|http:\/\/127\.0\.0\.1:)/.test(request.url())) errors.push('unexpected network request: ' + request.url());
    });
    await page.setViewport({ width, height, hasTouch: touch, isMobile: touch });
    await page.goto(base + hash);
    await page.waitForFunction(() => window.__P1__, { timeout: 10000 }).catch((error) => {
      if (errors.length) throw new Error(errors.join("\n"), { cause: error });
      throw error;
    });
    return page;
  };
  try {
    if (process.argv.includes('--expedition')) {
      await verifyExpedition({ open, loadProgram, openEditor, capture });
      await verifyOfflineExpedition(browser);
      assert.deepEqual(errors, []);
      return;
    }
    const page = await open(1280, 800, false, '?sharecode=test%20class#l04');
    assert.equal(await text(page, 'h1'), '西红柿炒蛋');
    assert.equal(await text(page, '#taskPage > .stage-story h2'), '欢迎来到 Yummy 餐厅');
    assert.match(await text(page, '#taskPage > .stage-story p'), /烹饪学校毕业.*见习厨师.*小厨星/);
    assert.equal(await page.$('.pilot-brief .stage-story'), null);
    assert.match(await text(page, '.pilot-brief .pilot-context'), /第一张订单是西红柿炒蛋/);
    assert.deepEqual(await page.$$eval('#taskPage .task-frame-heading .pilot-section-label > svg', (icons) =>
      icons.map((svg) => [svg.parentElement.textContent.trim(), svg.getAttribute('aria-hidden')])),
    [['本关任务', 'true'], ['任务帮助', 'true']]);
    assert.equal(await page.$eval('#topbar', (bar) => bar.getBoundingClientRect().height), 60);
    assert.deepEqual(await page.$$eval('.lesson-nav button', (buttons) =>
      buttons.map((button) => button.textContent.trim())), ['任务', '编程']);
    assert.equal((await page.$eval('#crumbBtn > span:first-child', (el) => el.textContent)).trim(), '第 4/18 关');
    const headerOrder = await page.$$eval('.topbar-start > *', (nodes) =>
      nodes.map((node) => node.querySelector('img')?.alt || node.getAttribute('aria-label')));
    assert.deepEqual(headerOrder, ['返回教学平台首页', '机器人厨师', '选关，第 4/18 关']);
    assert.equal(await page.$eval('.platform-home', (link) => link.getAttribute('href')), 'index.html?sharecode=test%20class');
    assert.ok(await page.$eval('.platform-home img', (img) => img.src.startsWith('data:image/webp') && img.naturalWidth > 0));
    assert.equal(await page.$eval('a.wordmark', (link) => link.getAttribute('href')), '#');
    assert.ok(await page.$eval('.wordmark img', (img) => img.src.startsWith('data:image/webp') && img.naturalWidth > 0));
    assert.equal(await page.$$eval('#crumbBtn .icon', (icons) => icons.length), 1);
    assert.equal(await text(page, '#totalCount'), '0');
    assert.equal(await page.$$eval('#levelStars .icon', (stars) => stars.length), 2);
    assert.equal(await page.$('#levelStars.earned'), null);
    const learnerName = (await text(page, '#whoBtn')).trim();
    assert.ok(learnerName);
    await page.click('#crumbBtn');
    assert.match(await text(page, 'dialog .dlg-title'), /选一关/);
    assert.equal(await page.$$eval('.lv-item', (items) => items.length), 18);
    assert.equal(await page.$$eval('.lv-item:disabled', (items) => items.length), 0);
    assert.equal(await page.$$eval('.lv-item:not(:disabled)', (items) => items.length), 18);
    await page.click('.lv-item.cur');
    await page.waitForSelector('dialog', { hidden: true });
    await page.click('#whoBtn');
    assert.equal((await text(page, 'dialog .dlg-title')).trim(), '家长 · ' + learnerName);
    assert.doesNotMatch(await text(page, 'dialog'), /回到地图/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog', { hidden: true });
    assert.ok(await page.$('#taskPage #designTitle'));
    const heroHeight = await page.$eval('.task-hero', (img) => img.getBoundingClientRect().height);
    assert.ok(heroHeight > 120 && heroHeight < 260);
    await page.click('[data-page="code"]');
    assert.equal(await page.evaluate(() => window.__P1__.topBlock()?.type), 'kc_start');
    assert.equal((await text(page, '#btnRun')).trim(), '运行全部');
    assert.equal(await text(page, '#btnStep'), '执行一步');
    assert.equal(await text(page, '#ptrLabel'), '等待试跑');
    assert.deepEqual(await page.$$eval('.run-actions button', (buttons) => buttons.map((button) => button.id)),
      ['btnClear', 'btnStep', 'btnRun']);
    assert.ok(await page.$('.result-header #hintToggle'));
    const idleColor = await page.$eval('.status-dot', (dot) => getComputedStyle(dot).backgroundColor);
    await page.click('[data-page="task"]');
    assert.equal(await page.$eval('.reference', (element) => element.open), false);
    await page.click('[data-choice="tomato"]');
    assert.match(await text(page, '.choice-feedback'), /鸡蛋留在锅里/);
    await page.click('[data-choice="egg"]');
    assert.match(await text(page, '.choice-feedback'), /不会在锅里继续变老/);
    await page.type('.plan input', '先炒蛋');
    await page.click('.reference summary');
    assert.equal(await page.$eval('.reference', (element) => element.open), true);
    const panelScroll = await page.$eval('#taskPage', (task) => {
      const brief = task.querySelector('.pilot-brief');
      const help = task.querySelector('.pilot-help');
      const intro = task.querySelector(':scope > .stage-story').getBoundingClientRect();
      const left = brief.querySelector('.task-frame-body');
      const right = help.querySelector('.task-frame-body');
      const before = [left.scrollTop, window.scrollY];
      right.scrollTop = right.scrollHeight;
      const { width, bottom } = brief.getBoundingClientRect();
      return {
        ratio: width / (width + help.getBoundingClientRect().width),
        bottomAligned: bottom === help.getBoundingClientRect().bottom,
        introAboveBoth: intro.bottom <= Math.min(brief.getBoundingClientRect().top, help.getBoundingClientRect().top),
        leftUnchanged: left.scrollTop === before[0] && window.scrollY === before[1],
        rightScrolled: right.scrollTop > 0,
      };
    });
    assert.ok(Math.abs(panelScroll.ratio - 0.4) < 0.001);
    assert.ok(panelScroll.introAboveBoth && panelScroll.bottomAligned && panelScroll.leftUnchanged && panelScroll.rightScrolled);
    await page.click('.reference summary');
    await capture(page, '01-task');
    await page.click('#startCode');
    await page.waitForSelector('.blocklyFlyout .blocklyDraggable', { visible: true });
    assert.match(await text(page, '#resultTitle'), /运行结果/);
    assert.match(await text(page, '#resultBody'), /还没试跑/);
    await page.waitForSelector('#wsHint', { visible: true });
    await capture(page, '02-empty-editor');
    await page.click('#btnTaskHelp');
    assert.match(await text(page, 'dialog .dlg-title'), /任务说明/);
    assert.match(await text(page, '.task-help'), /两样食材都要用「重复到」/);
    await page.click('.task-help .pilot-reference summary');
    assert.match(await text(page, '.task-help .pilot-reference ol'), /翻炒西红柿一次/);
    assert.equal(await page.$$('.task-help .pilot-flow .flow-decision').then((nodes) => nodes.length), 2);
    await capture(page, '02-task-help');
    await page.keyboard.press('Escape');
    await page.click('[data-page="task"]');
    assert.equal(await page.$eval('.plan input', (input) => input.value), '先炒蛋');
    await page.click('[data-page="code"]');
    assert.equal(await page.$$eval('.blocklyFlyout .blocklyDraggable', (blocks) => blocks.length), 12);
    const appearance = await page.evaluate(() => {
      const { workspace, topBlock } = window.__P1__;
      const blocks = [...workspace.getFlyout().getWorkspace().getTopBlocks(false), topBlock()];
      return blocks.map((block) => ({
        type: block.type,
        label: block.getField('TXT').getText(),
        textSpace: block.getField('TXT').getSize().width,
        iconSize: block.getField('IC').getSize().width,
        icon: block.getFieldValue('IC').startsWith('data:image/webp;base64,'),
        width: block.getHeightWidth().width,
      }));
    });
    assert.equal(appearance.length, 13);
    assert.ok(appearance.every(({ textSpace, iconSize, icon, width }) =>
      textSpace >= 80 && iconSize >= 30 && width >= 110 && icon), JSON.stringify(appearance));
    assert.equal(appearance.find(({ type }) => type === 'kc_egg_golden').label, '蛋变金黄色');
    assert.equal(appearance.find(({ type }) => type === 'kc_tomato_soft').label, '西红柿变软');

    const layout = () => page.evaluate(() => {
      const { workspace, topBlock } = window.__P1__;
      const flyout = document.querySelector('.blocklyFlyout');
      const panel = document.querySelector('.palette-head');
      const startBlock = topBlock();
      const position = startBlock.getRelativeToSurfaceXY();
      const rect = startBlock.getSvgRoot().getBoundingClientRect();
      return {
        flyout: flyout.getBoundingClientRect().width,
        panel: panel.getBoundingClientRect().width,
        gap: parseFloat(getComputedStyle(panel.parentElement).columnGap),
        start: [rect.left, rect.top, position.x, position.y],
        movable: startBlock.isMovable(),
        deletable: startBlock.isDeletable(),
        scroll: [workspace.scrollX, workspace.scrollY],
      };
    });
    const baseline = await layout();
    const spacing = await page.$$eval('.blocklyFlyout .blocklyDraggable', (blocks) =>
      blocks[1].getBoundingClientRect().top - blocks[0].getBoundingClientRect().bottom);
    assert.ok(spacing >= 4 && spacing <= 11, 'flyout gap ' + spacing);
    assert.ok(Math.abs(baseline.flyout - baseline.panel - baseline.gap) <= 1);
    assert.equal(baseline.movable, false);
    assert.equal(baseline.deletable, false);
    const filterColors = new Set();
    for (const index of [1, 2, 3, 0]) {
      await page.click('[data-category="' + index + '"]');
      assert.deepEqual(await layout(), baseline);
      filterColors.add(await page.$eval('.filter[aria-pressed="true"]', (button) => getComputedStyle(button, '::before').backgroundColor));
    }
    assert.equal(filterColors.size, 4);

    const { from, to } = await page.evaluate(() => {
      const { workspace } = window.__P1__;
      const block = workspace.getToolbox().getFlyout().getWorkspace().getTopBlocks(true)
        .find(({ type }) => type === 'kc_pour_oil');
      const start = workspace.getTopBlocks(true)[0];
      const source = block.getSvgRoot().getBoundingClientRect();
      const target = start.getSvgRoot().getBoundingClientRect();
      return { from: [source.left + 29, source.top + 20], to: [target.left + 29, target.bottom + 9] };
    });
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 12 });
    await page.mouse.up();
    await page.waitForFunction(() => window.__P1__.topBlock().getNextBlock()?.type === 'kc_pour_oil');
    await page.click('#btnStep');
    assert.match(await text(page, '#resultBody'), /鸡蛋还没下锅/);
    assert.equal(await text(page, '#ptrLabel'), '试跑未通过');
    assert.notEqual(await page.$eval('.status-dot', (dot) => getComputedStyle(dot).backgroundColor), idleColor);
    console.log('PASS merged task, plan retained, fixed-width color-coded filters and real mouse drag');

    await page.click('[data-category="3"]');
    const looseSource = await page.$eval('.blocklyFlyout .blocklyDraggable', (element) => {
      const bounds = element.getBoundingClientRect();
      return [bounds.left + 43, bounds.top + 17];
    });
    await page.mouse.move(...looseSource);
    await page.mouse.down();
    await page.mouse.move(540, 324, { steps: 12 });
    await page.mouse.up();
    await page.waitForFunction(() => window.__P1__.workspace.getTopBlocks(false).some((block) =>
      block.type === 'kc_egg_golden' && block.getRelativeToSurfaceXY().x > 120));
    assert.deepEqual((await layout()).start, baseline.start);
    await page.click('[data-category="0"]');

    const flyoutHeight = await page.$eval('.blocklyFlyoutBackground', (element) => element.getBoundingClientRect().height);
    await page.setViewport({ width: 1280, height: 520 });
    await page.waitForFunction((previousHeight) => {
      const flyout = document.querySelector('.blocklyFlyoutBackground').getBoundingClientRect();
      const area = document.querySelector('#ws').getBoundingClientRect();
      return flyout.height < previousHeight && Math.abs(flyout.height - area.height) <= 1;
    }, {}, flyoutHeight);
    await page.setViewport({ width: 1280, height: 800 });
    await page.waitForFunction((originalHeight) => {
      const flyout = document.querySelector('.blocklyFlyoutBackground').getBoundingClientRect();
      const viewHeight = window.__P1__.workspace.getMetrics().viewHeight;
      const footer = document.querySelector('.program-footer').getBoundingClientRect();
      return Math.abs(flyout.height - originalHeight) <= 1 &&
        Math.abs(viewHeight + footer.height - originalHeight) <= 1;
    }, {}, flyoutHeight);

    const longStack = [...correct, ...Array(5).fill('kc_mix')];
    await loadProgram(page, longStack);
    const limits = await page.evaluate(() => {
      const { workspace } = window.__P1__;
      const metrics = workspace.getMetrics();
      const bounds = document.querySelector('#ws').getBoundingClientRect();
      return { left: metrics.scrollLeft, top: metrics.scrollTop,
        horizontal: metrics.scrollWidth - metrics.viewWidth,
        vertical: metrics.scrollHeight - metrics.viewHeight,
        pointer: [bounds.right - 90, bounds.top + metrics.viewHeight / 2] };
    });
    assert.equal(limits.left, 0);
    assert.equal(limits.top, 0);
    assert.equal(limits.horizontal, 0);
    assert.ok(limits.vertical > 30);
    await page.mouse.move(...limits.pointer);
    await page.mouse.wheel({ deltaX: 400, deltaY: -300 });
    await page.waitForFunction(() => window.__P1__.workspace.scrollX === 0 && window.__P1__.workspace.scrollY === 0);
    await page.mouse.wheel({ deltaY: 10000 });
    await page.waitForFunction((bottom) => Math.abs(window.__P1__.workspace.scrollY + bottom) < 2,
      { timeout: 4000 }, limits.vertical).catch(async (error) => {
      const view = await page.evaluate(() => {
        const { workspace } = window.__P1__;
        const metrics = workspace.getMetrics();
        return { y: workspace.scrollY, currentBottom: metrics.scrollHeight - metrics.viewHeight };
      });
      throw new Error('Expected scroll bottom ' + limits.vertical + ', viewport was ' + JSON.stringify(view), { cause: error });
    });
    await page.mouse.wheel({ deltaX: -500 });
    const beforeCategory = await layout();
    await page.click('[data-category="2"]');
    assert.deepEqual(await layout(), beforeCategory);
    await page.click('[data-category="0"]');
    await page.mouse.move(...limits.pointer);
    await page.mouse.wheel({ deltaY: -10000 });
    await page.waitForFunction(() => window.__P1__.workspace.scrollY === 0);
    assert.deepEqual((await layout()).start, baseline.start);
    const [canvasX, canvasY] = limits.pointer;
    await page.mouse.move(canvasX, canvasY);
    await page.mouse.down();
    await page.mouse.move(canvasX - 60, canvasY - 80, { steps: 8 });
    await page.mouse.up();
    await page.waitForFunction(() => window.__P1__.workspace.scrollY < 0);
    assert.equal((await layout()).scroll[0], 0);
    await page.mouse.wheel({ deltaY: -10000 });
    await page.waitForFunction(() => window.__P1__.workspace.scrollY === 0);
    assert.deepEqual((await layout()).start, baseline.start);
    assert.equal(await page.$('#ws .blocklyHorizontalScrollbar'), null);
    console.log('PASS bounded vertical scroll, scroll back to Start, zero horizontal range and no category shift');
    await loadProgram(page, correct);
    await capture(page, '03-editor');
    let eggExited = false;
    let continued = false;
    let exited = false;
    for (let step = 0; step < 45 && !exited; step++) {
      await page.click('#btnStep');
      const message = await text(page, '#resultBody');
      if (message.includes('鸡蛋变金黄了') && message.includes('跳出循环')) eggExited = true;
      if (message.includes('西红柿还没软') && message.includes('再翻炒一次')) {
        if (!continued) await capture(page, '04-loop-continue');
        continued = true;
      }
      if (message.includes('西红柿变软了') && message.includes('跳出循环')) exited = true;
    }
    assert.ok(eggExited && continued && exited);
    assert.equal(await text(page, '#ptrLabel'), '单步试跑');
    await page.click('#btnRun');
    assert.equal(await text(page, '#ptrLabel'), '运行中');
    await page.waitForSelector('.served-dish', { visible: true });
    assert.match(await text(page, '#resultBody'), /可以上桌了/);
    assert.match(await text(page, '.res-stars'), /★★/);
    await page.waitForSelector('.win-dialog[open]', { visible: true });
    assert.match(await text(page, '.win-dialog .dlg-title'), /过关啦/);
    assert.match(await text(page, '.win-gain'), /获得 2 颗星/);
    assert.equal(await page.$$eval('.win-stars .icon', (stars) => stars.length), 2);
    assert.equal(await text(page, '#ptrLabel'), '试跑通过');
    assert.equal(await text(page, '#totalCount'), '2');
    assert.ok(await page.$('#levelStars.earned'));
    await capture(page, '05-finish');
    await page.click('.win-dialog button[value="continue"]');
    await page.waitForSelector('.win-dialog', { hidden: true });
    console.log('PASS loop feedback, plated result and a difficulty-based success dialog');

    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await openEditor(page);
    await loadProgram(page, correct.slice(0, -1));
    for (let step = 0; step < 45 && !await page.$('.feedback'); step++) await page.click('#btnStep');
    assert.match(await text(page, '#resultBody'), /还差最后一步/);
    assert.equal(await page.$('.win-dialog'), null);

    const attached = await page.evaluate(() => {
      const { workspace, resetRun, runner, fingerprint } = window.__P1__;
      const serve = workspace.newBlock('kc_serve');
      serve.initSvg();
      serve.render();
      serve.moveBy(220, 390);
      resetRun();
      const oldFingerprint = fingerprint();
      const before = runner.state.code.at(-1)?.type;
      const mix = workspace.getAllBlocks(false).find((block) => block.type === 'kc_mix');
      mix.nextConnection.connect(serve.previousConnection);
      const fingerprintChanged = fingerprint() !== oldFingerprint;
      document.querySelector('#btnRun').click();
      return { before, fingerprintChanged, id: serve.id, compiled: runner.state.code.at(-1)?.id };
    });
    assert.equal(attached.before, 'kc_mix');
    assert.equal(attached.fingerprintChanged, true);
    assert.equal(attached.compiled, attached.id);
    await page.waitForSelector('.win-dialog[open]', { visible: true, timeout: 15000 });
    assert.deepEqual(await page.evaluate(() => window.__P1__.runner.state.trace.filter(({ key }) => key === 'serve').map(({ id }) => id)), [attached.id]);
    assert.equal(await text(page, '#totalCount'), '2');
    assert.match(await text(page, '.win-gain'), /获得 2 颗星/);
    await page.click('.win-dialog button[value="continue"]');
    await page.waitForSelector('.win-dialog', { hidden: true });
    console.log('PASS attach the last block and run immediately, first run executes it and awards two stars');

    await loadProgram(page, ['kc_start', { type: 'kc_repeat_until', action: 'kc_stir_egg' }]);
    await page.click('#btnStep');
    assert.match(await text(page, '#resultBody'), /还没有说什么时候停/);
    assert.ok(await page.$('.kc-blamed'));
    assert.match(await text(page, '.res-guide'), /右边空着的六边形/);
    await page.click('#hintToggle');
    assert.equal(await page.$('.kc-blamed'), null);
    await page.click('#hintToggle');
    await loadProgram(page, [...opening, ...finish]);
    await page.click('#btnRun');
    await page.waitForFunction(() => Boolean(window.__P1__.state.verdict), { timeout: 15000 });
    assert.match(await text(page, '#resultBody'), /西红柿还是硬的/);
    assert.ok(await page.$('.res-where'));
    await capture(page, '06-error');

    await loadProgram(page, [...opening.filter((item) => item !== eggLoop), tomatoLoop, ...finish]);
    for (let step = 0; step < 45 && !await page.$('.feedback'); step++) await page.click('#btnStep');
    assert.match(await text(page, '#resultBody'), /鸡蛋还是稀的/);
    assert.match(await text(page, '.res-where'), /盛得太早/);
    assert.match(await text(page, '.kc-blamed'), /盛出鸡蛋/);

    await loadProgram(page, [...opening, { ...tomatoLoop, condition: 'kc_egg_golden' }, ...finish]);
    for (let step = 0; step < 45 && !await page.$('.feedback'); step++) await page.click('#btnStep');
    assert.match(await text(page, '#resultBody'), /锅里的状态还是一样/);

    await loadProgram(page, correct);
    await page.click('#btnRun');
    await page.click('#btnRun');
    assert.equal(await page.evaluate(() => window.__P1__.state.playback), null);
    assert.equal(await text(page, '#ptrLabel'), '已暂停');
    assert.equal(await page.$eval('#ws', (area) => area.inert), false);
    const startBeforeClear = await page.evaluate(() => window.__P1__.topBlock().id);
    await page.click('#btnClear');
    assert.equal(await text(page, 'dialog .dlg-title'), '清空你的程序？');
    assert.equal(await page.$('dialog .dlg-text'), null);
    assert.equal(await page.evaluate(() => document.activeElement.value), 'cancel');
    await page.click('button[value="clear"]');
    await page.waitForFunction(() => window.__P1__.workspace.getAllBlocks(false).length === 1);
    assert.equal(await page.evaluate(() => window.__P1__.topBlock().id), startBeforeClear);
    assert.equal(await text(page, '#ptrLabel'), '等待试跑');
    assert.equal(await text(page, '#totalCount'), '2');
    assert.ok(await page.$('#levelStars.earned'));
    console.log('PASS missing condition, wrong ingredient timing, show/hide written location, pause and safe clear');

    for (const [width, height] of [[1024, 768], [1180, 820], [1440, 900], [834, 1112], [390, 844], [844, 390]]) {
      const responsive = await open(width, height, true);
      await openEditor(responsive);
      const sizes = await responsive.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        width: innerWidth,
        canvas: document.querySelector('#ws').getBoundingClientRect().width,
        palette: document.querySelector('.blocklyFlyout').getBoundingClientRect().width,
        sharedPalette: parseFloat(getComputedStyle(document.querySelector('#codePage')).getPropertyValue('--palette-open-width')),
        helpRight: document.querySelector('#btnTaskHelp').getBoundingClientRect().right,
      }));
      assert.ok(sizes.scroll <= sizes.width && sizes.helpRight <= sizes.width && sizes.canvas - sizes.palette > 145, JSON.stringify(sizes));
      for (const index of [2, 3, 0]) {
        await responsive.click('[data-category="' + index + '"]');
        assert.equal(await responsive.$eval('.blocklyFlyout', (node) => node.getBoundingClientRect().width), sizes.palette);
      }
      assert.ok(await responsive.$('.palette-head #btnPalette svg'));
      assert.equal(await responsive.$eval('#btnPalette', (el) => el.textContent.trim()), '');
      assert.equal(sizes.palette, sizes.sharedPalette);
      await responsive.click('#btnPalette');
      await responsive.waitForFunction(() => document.querySelector('.blocklyFlyout').getBoundingClientRect().width === 0);
      assert.equal(await responsive.$eval('#btnPalette', (el) => el.getAttribute('aria-label')), '展开积木栏');
      await responsive.click('#btnPalette');
      await responsive.waitForFunction((original) => document.querySelector('.blocklyFlyout').getBoundingClientRect().width === original, {}, sizes.palette);
      if (width < 650) {
        await loadProgram(responsive, correct);
        await responsive.click('#btnPalette');
        await responsive.waitForFunction(() => document.querySelector('.blocklyFlyout').getBoundingClientRect().width === 0);
        assert.equal(await responsive.evaluate(() => {
          const { workspace } = window.__P1__;
          const area = document.querySelector('#ws').getBoundingClientRect();
          return workspace.getAllBlocks(false).every((block) =>
            block.getSvgRoot().getBoundingClientRect().right < area.right);
        }), true);
        await responsive.click('#btnPalette');
        await responsive.waitForSelector('.blocklyFlyout .blocklyDraggable', { visible: true });
        assert.equal(await responsive.$eval('.blocklyFlyout', (node) => node.getBoundingClientRect().width), sizes.palette);
        await loadProgram(responsive, ['kc_start', { type: 'kc_repeat_until', action: 'kc_stir_tomato' }]);
        await responsive.evaluate(() => {
          const { workspace } = window.__P1__;
          const loop = workspace.getTopBlocks(false)[0].getNextBlock();
          const condition = workspace.newBlock('kc_tomato_soft');
          condition.initSvg();
          condition.render();
          loop.getInput('COND').connection.connect(condition.outputConnection);
        });
        await responsive.waitForFunction(() => document.querySelector('#btnPalette').getAttribute('aria-expanded') === 'false');
        await responsive.click('#btnPalette');
        await loadProgram(responsive, ['kc_start']);
      }
      if (width >= 1024) {
        await loadProgram(responsive, correct);
        assert.equal(await responsive.evaluate(() => {
          const { workspace } = window.__P1__;
          const area = document.querySelector('#ws').getBoundingClientRect();
          return workspace.getAllBlocks(false).every((block) =>
            block.getSvgRoot().getBoundingClientRect().right < area.right);
        }), true);
      }
      if (width === 844) assert.equal(await responsive.evaluate(() => {
        const run = document.querySelector('#btnRun').getBoundingClientRect();
        const kitchen = document.querySelector('.stage-col').getBoundingClientRect();
        return Math.max(run.bottom, kitchen.bottom) <= innerHeight;
      }), true);
      await capture(responsive, 'responsive-' + width);
      await responsive.close();
    }
    assert.deepEqual(errors, []);
    console.log('PASS desktop, portrait tablet and phone layout, inline asset and zero page JavaScript errors');
    await page.close();
    await verifyCourse({
      open, loadProgram, openEditor, capture, text, correct, eggLoop, tomatoLoop, browser,
      offline: pathToFileURL(path.join(__dirname, '../dist/u1-02.html')).href,
    });
    await verifyExpedition({ open, loadProgram, openEditor, capture });
    await verifyOfflineExpedition(browser);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
