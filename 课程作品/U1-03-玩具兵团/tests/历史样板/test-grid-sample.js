const assert = require('node:assert/strict');
const path = require('node:path');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');

const kitchenRequire = createRequire(require.resolve('../../../U1-02-机器人厨房/package.json'));
const puppeteer = kitchenRequire('puppeteer-core');
const chrome = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const candidate = pathToFileURL(path.join(__dirname, '../../../../_archived/本地构建/玩具兵团预览/u1-03-parallel-sample-grid.html')).href;

const script = (actor) => '#ws [data-id="script-' + actor + '"]';
const blockPath = (selector) => selector + ' > .blocklyPath';
const step = (page) => page.click('#btnStep');
const coords = (page, actor) => page.$eval('.bridge-board [data-actor=' + actor + ']', (sprite) => [
  Number(sprite.dataset.row) + 1,
  Number(sprite.dataset.col) + 1,
  sprite.querySelector('.heading').textContent,
]);
const trace = (page) => page.$$eval('.bridge-log li', (items) => items.map((item) => item.dataset.actor + ':' + item.dataset.event));
const expected = [
  'foot:move', 'foot:build', 'foot:move', 'foot:send', 'tank:receive', 'heli:receive',
  'tank:move', 'heli:move', 'tank:left', 'heli:move', 'tank:cross', 'tank:move',
];

async function run(page, result) {
  await page.click('#btnRun');
  await page.waitForSelector('#runStatus[data-state=' + result + ']', { timeout: 10000 });
  return trace(page);
}

async function removeBlock(page, selector) {
  await page.click(blockPath(selector), { clickCount: 2, offset: { x: 17, y: 14 } });
  await page.waitForFunction((query) => !document.querySelector(query), { timeout: 3000 }, selector);
}

async function verifySteps(page) {
  await step(page);
  assert.deepEqual(await coords(page, 'foot'), [3, 3, '→']);
  await step(page);
  assert.ok(await page.$('.bridge-deck:not([hidden])'));
  await step(page);
  assert.deepEqual(await coords(page, 'foot'), [3, 6, '→']);
  await step(page);
  assert.deepEqual(await trace(page), expected.slice(0, 6));
  assert.deepEqual(await coords(page, 'tank'), [2, 3, '↓']);
  assert.deepEqual(await coords(page, 'heli'), [1, 1, '→']);
  assert.equal(await page.$$eval('.lane-labels [data-received=true]', (lanes) => lanes.length), 2);

  await step(page);
  assert.deepEqual(await coords(page, 'tank'), [3, 3, '↓']);
  await step(page);
  assert.deepEqual(await coords(page, 'heli'), [1, 3, '→']);
  await step(page);
  assert.deepEqual(await coords(page, 'tank'), [3, 3, '→']);
  assert.match(await page.$eval('.bridge-log [data-event=left]', (item) => item.textContent), /原地左转/);
  await step(page);
  assert.deepEqual(await coords(page, 'heli'), [1, 7, '→']);
  await step(page);
  assert.deepEqual(await coords(page, 'tank'), [3, 5, '→']);
  await step(page);
  assert.deepEqual(await coords(page, 'tank'), [3, 7, '→']);
  assert.deepEqual(await coords(page, 'foot'), [3, 6, '→']);
  assert.match(await page.$eval('.bridge-log li:last-child', (item) => item.textContent), /前进 2 格，经过士兵所在格/);
  await page.waitForSelector('#runStatus[data-state=passed]');
  return trace(page);
}

async function moveTankScriptAboveSoldier(page) {
  const rect = (actor) => page.$eval(blockPath(script(actor)), (el) => {
    const { left, top } = el.getBoundingClientRect();
    return { left, top };
  });
  const foot = await rect('foot');
  const tank = await rect('tank');
  await page.mouse.move(tank.left + 22, tank.top + 18);
  await page.mouse.down();
  await page.mouse.move(tank.left + 22, foot.top + 2, { steps: 16 });
  await page.mouse.up();
  assert.ok((await rect('tank')).top < foot.top - 10);
}

async function main() {
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewport({ width: 1024, height: 768 });
    await page.goto(candidate);
    await page.waitForSelector(script('tank') + ' .toy_left');
    assert.equal(await page.$eval('.bridge-board', (board) => board.dataset.columns), '8');

    assert.deepEqual(await verifySteps(page), expected);
    await moveTankScriptAboveSoldier(page);
    assert.deepEqual(await run(page, 'passed'), expected);
    console.log('PASS 向下一格、原地左转、同行过桥、经过士兵以及换位后的单步和连跑一致');

    const blocked = [
      { remove: script('tank') + ' > .toy_move', hint: /先到桥头/, tank: [2, 3, '→'] },
      { remove: script('tank') + ' .toy_left', hint: /先转向对岸/, tank: [3, 3, '↓'] },
      { remove: script('foot') + ' .toy_build .toy_move', hint: /落点已经有角色/, tank: [2, 3, '↓'] },
    ];
    for (const { remove, hint, tank } of blocked) {
      await page.click('#btnClear');
      await removeBlock(page, remove);
      const events = await run(page, 'failed');
      assert.ok(events.includes('tank:blocked'));
      assert.ok(!events.includes('tank:cross'));
      assert.match(await page.$eval('#resultBody .res-head', (item) => item.textContent), hint);
      assert.deepEqual(await coords(page, 'tank'), tank);
      assert.deepEqual(await coords(page, 'heli'), [1, 7, '→']);
    }
    console.log('PASS 漏下移、漏左转和桥头被占均阻止过桥，直升机仍到观察点');

    await page.click('#btnClear');
    await removeBlock(page, script('foot') + ' .toy_broadcast');
    assert.deepEqual(await run(page, 'failed'), expected.slice(0, 3));
    assert.deepEqual(await coords(page, 'tank'), [2, 3, '↓']);
    assert.deepEqual(await coords(page, 'heli'), [1, 1, '→']);
    assert.deepEqual(errors, []);
    console.log('PASS 漏发广播会让两位接收角色留在起点，离线页无运行错误');
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
