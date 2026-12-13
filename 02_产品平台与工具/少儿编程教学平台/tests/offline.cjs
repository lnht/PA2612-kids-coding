const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { defaultOutput, name, version } = require('../build/offline.cjs');
const { verifyPlatform } = require('./verify-platform.cjs');
const { verifyG1, loadDraft, defaults, run } = require('../../../03_平台开发工程/src/v0.4.0/verify-candidate.cjs');

async function checkCourseActions(page, extracted, home) {
  const failed = [];
  page.on('requestfailed', req => failed.push(req.url()));
  await page.setViewport({ width: 1280, height: 850 });
  await page.goto(home);
  await Promise.all([page.waitForNavigation(), page.click('a[href="design-system.html"]')]);
  assert.ok((await page.title()).includes('组件样板'));
  await page.goto(home);
  await Promise.all([page.waitForNavigation(), page.click('[data-href="U1-1.html"]')]);
  await page.click('.st[title^="第 3 关"]');
  await page.click('#nums button:nth-child(3)');
  await page.click('#run');
  await page.waitForFunction(() => !running && pos[0] === 0 && pos[1] === 1 && !passed[2]);
  await page.click('[data-a="right"]');
  await page.click('#nums button:nth-child(3)');
  await page.click('#run');
  await page.waitForFunction(() => passed[2] && pos[0] === 3 && pos[1] === 1);
  console.log('PASS 小车第 3 关从 (0,4) 先走到 (0,1)，补上右转和前进 3 格，重跑后抵达 (3,1) 并过关');

  await verifyG1(extracted);
  await page.goto(home);
  await Promise.all([page.waitForNavigation(), page.click('[data-href="U1-2.html"]')]);
  await page.click('.course-card[href="#l04"]');
  const varied = defaults.success.map(item => typeof item === 'string' ? item : { ...item, body: [...item.body, ...item.body] });
  await loadDraft(page, varied);
  await run(page, true);
  await page.waitForSelector('.win-dialog[open]');
  console.log('PASS 厨房 l04 两个循环体各翻炒两次也通过');
  await page.goto(home);
  await Promise.all([page.waitForNavigation(), page.click('[data-href="U1-2.html"]')]);
  await page.click('.course-card[href="#l06"]');
  const eggLoop = defaults.success.find(item => item.condition === 'kc_egg_golden');
  const order = { type: 'kc_if_else', condition: 'kc_order_sweet', body: ['kc_add_sugar'], otherwise: ['kc_add_salt'] };
  await loadDraft(page, ['kc_start', 'kc_pour_oil', 'kc_add_egg', eggLoop, order, 'kc_serve'], 'l06');
  for (const [choice, expected] of [['sweet', '甜口订单做好了'], ['salty', '咸口订单做好了']]) {
    await page.click('#btnRun');
    await page.waitForSelector('.order-dialog[open]');
    await page.click('.order-dialog button[value="' + choice + '"]');
    await page.waitForSelector('.win-dialog[open]');
    assert.ok((await page.$eval('#resultBody', e => e.textContent)).includes(expected), choice);
    await page.click('.win-dialog button[value="continue"]');
    console.log('PASS 厨房 l06 同一程序实际选择订单：' + expected);
  }
  assert.deepEqual(failed, [], '断网课程运行有请求失败');
}

async function main() {
  const output = path.join(path.resolve(process.argv[2] || defaultOutput), name);
  execFileSync('python3', [path.join(__dirname, '../build/archive.py'), 'check', output], { stdio: 'inherit' });
  await verifyPlatform(output, version, checkCourseActions);
}

module.exports = { checkCourseActions };
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
