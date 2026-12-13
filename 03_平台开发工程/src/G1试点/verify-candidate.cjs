/* G1 V0.1.0，断网验证实际交付的 HTML。独立接手者可传入自己的四组积木序列。 */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { puppeteer, chrome } = require('../../../02_产品平台与工具/平台基础框架/构建与验证/test-browser.cjs');

const candidate = process.env.G1_CANDIDATE_DIR || path.resolve(__dirname, '../../../02_产品平台与工具/少儿编程教学平台/dist/G1-课程开发试点-V0.1.0');
const storageKey = 'robot-kitchen.u1-02.v2';
const prefix = ['kc_start', 'kc_pour_oil', 'kc_add_egg'];
const egg = { type: 'kc_repeat_until', condition: 'kc_egg_golden', body: ['kc_stir_egg'] };
const tomato = { type: 'kc_repeat_until', condition: 'kc_tomato_soft', body: ['kc_stir_tomato'] };
const pan = ['kc_plate_egg', 'kc_add_tomato'];
const finish = ['kc_pour_back', 'kc_mix', 'kc_serve'];
const defaults = {
  partial: prefix,
  early: [...prefix, ...pan, tomato, ...finish],
  flat: [...prefix, egg, ...pan, ...Array(4).fill('kc_stir_tomato'), ...finish],
  success: [...prefix, egg, ...pan, tomato, ...finish],
};

function chain(items) {
  return items.reduceRight((next, item) => {
    const block = typeof item === 'string' ? { type: item } : {
      type: item.type,
      inputs: { COND: { block: { type: item.condition } }, DO: { block: chain(item.body) },
        ...(item.otherwise ? { ELSE: { block: chain(item.otherwise) } } : {}) },
    };
    if (next) block.next = { block: next };
    return block;
  }, null);
}
async function loadDraft(page, items, level = 'l04') {
  const root = chain(items);
  const ids = [];
  function mark(block) {
    block.id = 'g1-draft-' + ids.length;
    ids.push(block.id);
    for (const input of Object.values(block.inputs || {})) mark(input.block);
    if (block.next) mark(block.next.block);
  }
  mark(root);
  const program = { blocks: { languageVersion: 0, blocks: [root] } };
  const seed = await page.evaluateOnNewDocument((key, draft, id) => {
    const progress = JSON.parse(localStorage.getItem(key)) || { levels: {} };
    progress.levels[id] = { ...progress.levels[id], program: draft };
    localStorage.setItem(key, JSON.stringify(progress));
  }, storageKey, program, level);
  await page.reload();
  await page.removeScriptToEvaluateOnNewDocument(seed.identifier);
  if (!await page.$eval('#taskPage', e => e.hidden)) await page.click('#startCode');
  await page.waitForSelector('#codePage:not([hidden]) #ws [data-id="g1-draft-0"]');
  return ids;
}
async function run(page, good) {
  await page.click('#btnRun');
  const head = good ? '.res-head.ok' : '.res-head.bad';
  await page.waitForSelector('#resultBody .feedback', { visible: true, timeout: 35000 }).catch(async error => {
    throw new Error('试跑未结束：' + await page.$eval('#resultBody', e => e.innerText), { cause: error });
  });
  assert.ok(await page.$(head), await page.$eval('#resultBody', e => e.innerText));
  return (await page.$eval('#resultBody', e => e.innerText)).trim();
}

async function verifyG1(candidateDirectory = candidate, programFile) {
  const programs = programFile ? JSON.parse(await fs.readFile(programFile, 'utf8')) : defaults;
  const started = Date.now();
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  try {
    const page = await browser.newPage();
    const errors = [], network = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) network.push(req.url()); });
    await page.setOfflineMode(true);
    await page.setViewport({ width: 1280, height: 800 });
    await page.goto(pathToFileURL(path.join(candidateDirectory, 'index.html')).href);
    await page.click('[data-href="U1-2.html"]');
    await page.waitForSelector('.course-card[href="#l04"]');
    await page.click('.course-card[href="#l04"]');
    await page.waitForSelector('#taskPage:not([hidden]) #taskTitle');
    assert.match(await page.$eval('#taskPage .task-goal', e => e.innerText), /两段“重复到”/);
    const ref = '#taskPage details.task-reference';
    assert.equal(await page.$eval(ref, e => e.open), false);
    await page.click(ref + ' summary');
    await page.waitForFunction(s => document.querySelector(s + ' img')?.naturalWidth > 0, {}, ref);
    await page.click(ref + ' summary');
    await page.click('#startCode');
    const partial = await loadDraft(page, programs.partial);
    const idsOnCanvas = () => page.$$eval('#ws g.blocklyBlock[data-id^="g1-draft-"]', nodes =>
      nodes.map(node => node.dataset.id).sort());
    assert.deepEqual(await idsOnCanvas(), [...partial].sort());
    const partialCount = partial.length;
    await page.reload();
    if (!await page.$eval('#taskPage', e => e.hidden)) await page.click('#startCode');
    await page.waitForSelector('#ws .blocklyBlockCanvas .kc_add_egg');
    assert.deepEqual(await idsOnCanvas(), [...partial].sort());
    const stars = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).levels.l04.stars || 0, storageKey);
    const results = {};
    for (const [name, hint] of [['early', /盛|鸡蛋/], ['flat', /西红柿/]]) {
      await loadDraft(page, programs[name]);
      results[name] = await run(page, false);
      assert.match(results[name], hint);
      assert.equal(await stars(), 0);
    }
    const repair = await loadDraft(page, [...programs.success, 'kc_add_tomato']);
    results.beforeRepair = await run(page, false);
    const tail = '#ws [data-id="' + repair.at(-1) + '"]';
    // 用实际编辑器删除出错的末块，核对修正后的程序从原画布重新起跑。
    await page.$eval(tail + ' > .blocklyPath', path =>
      path.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })));
    await page.waitForSelector(tail, { hidden: true });
    results.success = await run(page, true);
    assert.equal(await stars(), 2);
    await page.waitForSelector('.win-dialog[open]');
    if (process.env.G1_RESULT_IMAGE) await page.screenshot({ path: process.env.G1_RESULT_IMAGE });
    results.firstAward = await page.$eval('.win-gain', e => e.innerText);
    await page.click('.win-dialog button[value="continue"]');
    await run(page, true);
    await page.waitForSelector('.win-dialog[open]');
    results.repeatAward = await page.$eval('.win-gain', e => e.innerText);
    assert.match(results.repeatAward, /已获/);
    assert.equal(await stars(), 2);
    assert.deepEqual(network, []);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ level: 'l04', partialCount, results, network, errors, elapsedMs: Date.now() - started }));
  } finally { await browser.close(); }
}
if (require.main === module) verifyG1(candidate, process.argv[2]).catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { verifyG1, loadDraft, defaults, run };
