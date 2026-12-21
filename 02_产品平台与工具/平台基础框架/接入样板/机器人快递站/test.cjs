const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { puppeteer, chrome } = require('../../构建与验证/test-browser.cjs');
const url = pathToFileURL(process.argv[2] || path.join(__dirname, 'dist/parcel.html')).href;
const start = '#ws .blocklyBlockCanvas > .parcel_start';

async function addAction(page, type) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const tail = await page.$eval(start, (root) => {
    const stack = [root, ...root.querySelectorAll('.blocklyBlock')];
    const { left, bottom } = stack.at(-1).querySelector('.blocklyPath').getBoundingClientRect();
    return { left, bottom };
  });
  const source = await page.$eval('.blocklyFlyout .' + type + ' > .blocklyPath', (node) => {
    const { left, top } = node.getBoundingClientRect();
    return { left, top };
  });
  const before = await page.$$eval(start + ' .' + type, items => items.length);
  await page.mouse.move(source.left + 29, source.top + 20);
  await page.mouse.down();
  await page.mouse.move(tail.left + 29, tail.bottom + 8, { steps: 18 });
  await page.mouse.up();
  try {
    await page.waitForFunction((selector, before) => document.querySelectorAll(selector).length === before + 1,
      { timeout: 3600 }, start + ' .' + type, before);
  } catch {
    const roots = await page.$$eval('#ws .blocklyBlockCanvas > .blocklyBlock', nodes => nodes.map(node => node.getAttribute('class')));
    throw new Error(JSON.stringify({ type, roots, source, tail }));
  }
}

async function run() {
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  try {
    const page = await browser.newPage();
    const failures = [];
    page.on('pageerror', error => failures.push(error.message));
    page.on('request', request => { if (/^https?:/.test(request.url())) failures.push(request.url()); });
    await page.setViewport({ width: 1024, height: 768 });
    await page.goto(url);
    await page.waitForSelector('.green-route');
    assert.deepEqual(await page.$eval('#topbar', header => [
      getComputedStyle(header).backgroundColor, header.getBoundingClientRect().height,
    ]), ['rgb(255, 255, 255)', 60]);
    assert.equal(await page.$('#dishArt'), null);
    await page.click('.course-card[href="#next-door"]');
    await page.waitForSelector('#taskPage:not([hidden]) #startCode');
    assert.ok(await page.$('#taskStage .parcel-route'));
    await page.waitForSelector('#sampleModules .blocklySvg');
    assert.equal(await page.$eval('.task-reference', details => details.open), false);

    await page.click('#startCode');
    await page.waitForSelector(start);
    assert.deepEqual(await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const outline = getComputedStyle(document.querySelector('.editor-head'), '::after');
      return {
        heading: [box('.editor-head').height, box('.editor-subhead').height],
        frameAboveFooter: Number(outline.zIndex) > Number(getComputedStyle(document.querySelector('.program-footer')).zIndex),
        fullHeight: Math.abs(parseFloat(outline.height) - box('.code-main').height) < 1,
        hitThroughFrame: outline.pointerEvents === 'none',
        stageBesideEditor: box('.stage-col').left >= box('.code-main').right,
        buttons: [box('#btnRun').height, box('#btnStep').height],
        singleLane: document.querySelector('.lane-scroll').hidden,
        statusVisible: box('#runStatus').height >= 20 && box('#runStatus').right <= box('#btnClear').left,
      };
    }), {
      heading: [48, 48],
      frameAboveFooter: true, fullHeight: true, hitThroughFrame: true,
      stageBesideEditor: true, buttons: [44, 44], singleLane: true, statusVisible: true,
    });
    for (const type of ['parcel_pick', 'parcel_move', 'parcel_deliver']) await addAction(page, type);
    await page.click('#btnClear');
    await page.waitForSelector('.dialog[open] [value="cancel"]');
    await page.click('.dialog[open] [value="cancel"]');
    await page.waitForSelector('.dialog', { hidden: true });
    await page.click('#btnStep');
    await page.waitForSelector('.parcel-route [aria-current="step"]');
    assert.match(await page.$eval('#resultBody', node => node.textContent), /已取件/);
    await page.click('#btnRun');
    await page.waitForSelector('.win-dialog[open]');
    await page.click('.win-dialog [value="continue"]');
    await page.waitForSelector('.win-dialog', { hidden: true });
    await page.reload();
    await page.waitForSelector(start + ' .parcel_deliver');
    assert.equal(await page.$eval('#totalCount', node => node.textContent), '1');
    await page.goto(url + '#map');
    await page.click('.course-card[href="#far-desk"]');
    await page.waitForSelector('#taskPage:not([hidden]) #startCode');

    await page.click('#startCode');
    await page.waitForSelector('.blocklyFlyout .parcel_repeat');
    await page.click('#btnStep');
    assert.match(await page.$eval('#resultBody', node => node.textContent), /先把动作积木接到/);
    for (const type of ['parcel_pick', 'parcel_move', 'parcel_move', 'parcel_move', 'parcel_deliver']) await addAction(page, type);
    await page.click('#btnRun');
    await page.waitForSelector('#runStatus[data-state="running"]');
    await page.click('#btnRun');
    await page.waitForSelector('#runStatus[data-state="paused"]');
    await page.click('#btnRun');
    await page.waitForSelector('.win-dialog[open]');
    assert.equal(await page.$eval('#totalCount', node => node.textContent), '3');
    assert.match(await page.$eval('.win-dialog .win-gain', node => node.textContent), /2 颗星/);
    await page.click('.win-dialog [value="next"]');
    await page.waitForSelector('#mapPage:not([hidden])');
    assert.equal(await page.$$('#mapPage .course-stars.earned').then(nodes => nodes.length), 2);
    await page.goto(url + '#far-desk/code');
    for (const width of [390, 320]) {
      await page.setViewport({ width, height: 844 });
      await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
      assert.ok(await page.$$eval('#crumbBtn, #whoBtn, .lesson-nav button, #btnRun', nodes =>
        nodes.every(node => { const box = node.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth; })));
    }
    assert.deepEqual(failures, []);
    console.log('PASS 两关离线地图、真实拖拽、单步与连跑、过关与刷新恢复，零网络请求');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
