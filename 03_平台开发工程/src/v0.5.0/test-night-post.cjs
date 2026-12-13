// 针对 D 的交接实例，只从解压的 HTML 和浏览器接口观察结果。
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const [framework, html] = process.argv.slice(2).map(p => path.resolve(p));
const { puppeteer, chrome } = require(path.join(framework, '构建与验证/test-browser.cjs'));
const key = 'night-post.v1';

function chain(items) {
  return items.reduceRight((next, action) => {
    const block = typeof action === 'string' ? { type: 'post_' + action } :
      { type: 'post_repeat', fields: { N: action.count }, inputs: action.body.length ? { DO: { block: chain(action.body) } } : {} };
    if (next) block.next = { block: next };
    return block;
  }, null);
}

async function main() {
  const browser = await puppeteer.launch({executablePath: chrome, headless: true});
  try {
    const page = await browser.newPage();
    const failures = [];
    page.on('pageerror', error => failures.push(error.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) failures.push(req.url()); });
    await page.setOfflineMode(true);
    await page.setViewport({width: 1280, height: 800});
    await page.goto(pathToFileURL(html).href);
    const ids = await page.$$eval('.course-card', cards => cards.map(card => card.hash));
    assert.deepEqual(ids, ['#first-letter','#moon-desk']);
    async function enter(id) {
      await page.click('.course-card[href="#' + id + '"]');
      await page.waitForSelector('#taskPage:not([hidden])');
      const title = await page.$eval('#taskPage', el => el.textContent);
      assert.ok(title.includes(id === 'first-letter' ? '一格' : '第二格'));
      await page.click('#taskPage .np-reference summary');
      await page.waitForFunction(()=>document.querySelector('#taskPage .np-reference img')?.naturalWidth > 0);
      const paper = await page.$eval('#taskPage .np-print a', a=>a.href);
      const paperPage = await browser.newPage();
      try {
        await paperPage.setOfflineMode(true);
        await paperPage.goto(paper);
        assert.match(await paperPage.$eval('section:nth-of-type(2)',s=>s.innerText),/家长页/);
      } finally { await paperPage.close(); }
      await page.click('#startCode');
      await page.waitForSelector('#ws .blocklySvg');
    }
    async function draft(id, actions, resetStar = false) {
      const root = chain(['start', ...actions]);
      const inject = await page.evaluateOnNewDocument((key, id, root, resetStar) => {
        const saved = JSON.parse(localStorage.getItem(key)) || {drafts:{}, stars:{}};
        if (resetStar) delete saved.stars[id];
        saved.drafts[id] = {blocks:{languageVersion:0,blocks:[root]}};
        localStorage.setItem(key, JSON.stringify(saved));
      }, key,id,root,resetStar);
      await page.reload();
      await page.waitForSelector('#ws .blocklyBlockCanvas .post_pick');
      await page.removeScriptToEvaluateOnNewDocument(inject.identifier);
    }
    async function run(ok) {
      await page.click('#btnRun');
      await page.waitForSelector('#runStatus[data-state="' + (ok?'passed':'failed') + '"]');
      const result = await page.$eval('#resultBody', el=>el.innerText);
      if (ok) {
        await page.waitForSelector('.win-dialog[open]');
        await page.click('.win-dialog [value="continue"]');
      }
      return result;
    }
    const stars = id => page.evaluate((key,id)=>JSON.parse(localStorage.getItem(key)).stars[id] || 0,key,id);
    async function checkCases(id, cases) {
      for (const [label, actions, shouldPass] of cases) {
        await draft(id, actions, true);
        const feedback = await run(shouldPass);
        assert.equal(await stars(id), shouldPass ? 1 : 0);
        console.log(id, label, feedback);
      }
    }
    await enter('first-letter');
    await checkCases('first-letter', [
      ['K01', ['pick','move','deliver'], true],
      ['K02', ['pick','look','move','look','deliver'], true],
      ['K03', ['deliver','pick','move'], false],
      ['K04', ['move','pick','deliver'], false],
      ['K05', ['pick','move','move','deliver'], false],
      ['K06', ['pick','move','move','move','move'], false],
      ['K07', ['pick','move'], false],
    ]);
    await draft('first-letter',['pick','move','deliver']);
    console.log('first-letter 参考解', await run(true));
    assert.equal(await stars('first-letter'),1);
    await draft('first-letter',['look','pick','move','look','deliver']);
    console.log('first-letter 插入观察', await run(true));
    assert.equal(await stars('first-letter'),1);
    await page.goto(pathToFileURL(html).href+'#map');
    await enter('moon-desk');
    await checkCases('moon-desk', [
      ['K01', ['pick',{count:2,body:['move']},'deliver'], true],
      ['K02', ['pick','move','move','deliver'], true],
      ['K03', ['pick','move','deliver'], false],
      ['K04', ['pick',{count:2,body:['move']},'move','deliver'], false],
      ['K05', [{count:2,body:['move']},'pick','deliver'], false],
      ['K06', ['pick',{count:2,body:['deliver']},'move'], false],
      ['K07', ['pick',{count:2,body:[]},'deliver'], false],
      ['K08', ['pick',{count:3,body:['move']},'deliver'], false],
    ]);
    await draft('moon-desk',['pick','move','deliver']);
    console.log('moon-desk 早放', await run(false));
    assert.equal(await stars('moon-desk'),0);
    await draft('moon-desk',['pick','move','move','deliver','deliver']);
    console.log('moon-desk 重复放空信', await run(false));
    const drops = '#ws .blocklyBlockCanvas .post_start .post_deliver';
    await page.$$eval(drops, nodes => nodes.at(-1).querySelector('.blocklyPath')
      .dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true})));
    await page.waitForFunction(s=>document.querySelectorAll(s).length===1,{},drops);
    await page.reload();
    await page.waitForFunction(s=>document.querySelectorAll(s).length===1,{},drops);
    console.log('moon-desk 双击删除重复放信、刷新、平铺重试', await run(true));
    assert.equal(await stars('moon-desk'),1);
    await draft('moon-desk',['pick',{count:2,body:['move']},'deliver']);
    console.log('moon-desk 重复两次', await run(true));
    assert.equal(await stars('moon-desk'),1);
    await draft('moon-desk',['pick',{count:3,body:['move']},'deliver']);
    console.log('moon-desk 多走一格', await run(false));
    assert.equal(await stars('moon-desk'),1);
    await draft('moon-desk',['pick',{count:2,body:[]},'deliver']);
    assert.match(await run(false),/还没有动作/);
    await draft('moon-desk',['pick',{count:2,body:['look','move']},'deliver']);
    console.log('moon-desk 框内观察与移动',await run(true));
    assert.equal(await stars('moon-desk'),1);
    assert.deepEqual(failures,[]);
    console.log('PASS 地图、两关、反馈、草稿恢复、合法变体、失败后修改、首通和重复计奖，零 HTTP 请求及页面异常');
  } finally { await browser.close(); }
}
main().catch(error=>{ console.error(error); process.exitCode=1; });
