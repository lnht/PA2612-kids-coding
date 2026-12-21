// Compile a second theme in a temporary folder. No change to the published sample or its progress.
const fs = require('node:fs/promises');
const os = require('node:os');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { puppeteer, chrome } = require('./test-browser.cjs');
const { buildGreenLessonHtml } = require('./build.cjs');
const kit = path.resolve(__dirname, '..');
const sample = path.join(kit, '接入样板/机器人快递站/src');
const write = async (tmp, name, data) => fs.writeFile(path.join(tmp, name), data);

async function test(tmp) {
  const source = await fs.readFile(path.join(sample, 'app.js'), 'utf8');
  // Keep the sample world, task, action definitions and editor. Only replace the registration data.
  const fixture = source
    .replace("from '../../../index.js'", "from '" + kit + "/index.js'")
    .replaceAll("from './", "from '" + sample + '/')
    .replace(
      'mountMappedCourse({ brandWordmark, courseMap,',
      `
      const [near,far]=levels;
      near.group='teach';
      far.group='main';
      const mode=localStorage.getItem('fixture');
      const inserted={...near,id:'middle',group:'main',title:'请把这份非常非常长的包裹名称完整地交给下一位伙伴',stars:3};
      const registered=mode ? [inserted,far,near] : [far,near];
      window.validate=(patch)=>orderCourseLevels([near,{...far,...patch}]);
      mountMappedCourse({ brandWordmark,
        homeHref:'../home.html', courseMap:{story:'今天有两件包裹，请把它们交给等在走廊里的小伙伴。',image:mode==='no-art'?null:mode==='broken'?'data:image/png;base64,QQ==':robot,alt:mode==='no-alt'?'':'快递机器人在等包裹'},
      `,
    )
    .replace('definitions, levels, world:', 'definitions, levels:registered, world:');
  await write(tmp, 'home.html', '<h1>Home</h1>');
  await fs.mkdir(path.join(tmp, 'courses'));
  const file = path.join(tmp, 'courses/parcel.html');
  await write(
    tmp,
    'test.js',
    "import {orderCourseLevels} from '" + kit + "/课程框架/course-map.js';\n" + fixture,
  );
  await write(
    tmp,
    'courses/parcel.html',
    await buildGreenLessonHtml({
      entryPoint: path.join(tmp, 'test.js'),
      title: '机器人快递站',
      platform: true,
    }),
  );
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
  try {
    const page = await browser.newPage();
    const errors = [],
      warnings = [];
    page.on('console', (msg) => {
      if (['warn', 'warning'].includes(msg.type())) warnings.push(msg.text());
    });
    page.setDefaultTimeout(5500);
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push(req.url());
    });
    await page.setOfflineMode(true);
    await page.setViewport({ width: 1024, height: 768 });
    const url = pathToFileURL(file).href;
    await page.goto(url + '#map');
    await page.waitForSelector('.route-order');
    const ids = () => page.$$eval('.route-order', (links) => links.map((a) => a.hash));
    assert.deepEqual(await ids(), ['#next-door', '#far-desk']);
    assert.equal(await page.$eval('.route-art', (el) => el.naturalWidth > 0), true);
    assert.equal(await page.$eval('.challenge .route-empty', (el) => el.textContent), '暂时没有挑战关。');
    assert.equal(await page.$$('.route-mark svg').then((x) => x.length), 2);
    for (const patch of [
      { group: 'bad' },
      { id: 'map' },
      { id: 'next-door' },
      { groupIndex: 2 },
      { index: 1 },
    ]) {
      await assert.rejects(
        page.evaluate((data) => window.validate(data), patch),
        /关卡|序号/,
      );
    }
    const far = 'a[href="#far-desk"]';
    await page.focus('.route-order');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.hash), '#far-desk');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#taskPage:not([hidden]) #startCode');
    await page.click('#startCode');
    await page.waitForSelector('#ws .parcel_start');
    await page.goto(url + '#map');
    await page.waitForSelector('#mapPage:not([hidden])');
    const key = 'pa2612-parcel-sample.v1';
    const before = await page.evaluate((k) => {
      const record = JSON.parse(localStorage.getItem(k));
      record.stars = { 'far-desk': 2, removed: 3 };
      localStorage.setItem(k, JSON.stringify(record));
      localStorage.setItem('fixture', 'insert');
      return record.drafts['far-desk'].blocks.blocks[0].id;
    }, key);
    await page.reload();
    assert.deepEqual(await ids(), ['#next-door', '#middle', '#far-desk']);
    assert.equal(await page.$eval('.route-overall', (n) => n.textContent), '已通过 1 / 3 关');
    assert.equal(await page.$eval(far + ' .route-index', (n) => n.textContent), '03');
    assert.equal(await page.$$(far + ' .won').then((x) => x.length), 2);
    for (const width of [1366, 1024, 851, 390, 320]) {
      await page.setViewport({ width, height: 820 });
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth + 1 &&
            [...document.querySelectorAll('.route-order')].every((a) => a.scrollWidth <= a.clientWidth + 1),
        ),
        'overflow ' + width,
      );
    }
    await page.setViewport({ width: 1024, height: 768 });
    await page.goto(url + '#far-desk/code');
    await page.waitForSelector('#ws .parcel_start');
    assert.equal(await page.$eval('#ws .parcel_start', (el) => el.getAttribute('data-id')), before);
    assert.match(await page.$eval('#crumbBtn', (el) => el.getAttribute('aria-label')), /3\/3/);
    await page.click('#crumbBtn');
    await page.waitForSelector('dialog[open] [data-level]');
    assert.deepEqual(
      await page.$$eval('dialog[open] [data-level]', (els) => els.map((el) => el.dataset.level)),
      ['next-door', 'middle', 'far-desk'],
    );
    await page.goto(url + '#map');
    await page.waitForSelector('#mapPage:not([hidden])');
    assert.deepEqual(
      await page.evaluate((k) => {
        const r = JSON.parse(localStorage.getItem(k));
        return [r.drafts['far-desk'].blocks.blocks[0].id, r.stars['far-desk']];
      }, key),
      [before, 2],
    );
    await page.evaluate(() => localStorage.setItem('fixture', 'broken'));
    await page.reload();
    await page.waitForSelector('.route-fallback');
    assert.ok(warnings.some((t) => t.includes('请核对课程背景图')));
    await page.evaluate(() => localStorage.setItem('fixture', 'no-art'));
    await page.reload();
    await page.waitForSelector('.route-fallback');
    assert.deepEqual(await ids(), ['#next-door', '#middle', '#far-desk']);
    await page.click(far);
    await page.waitForSelector('#taskPage:not([hidden]) #startCode');
    assert.match(await page.$eval('#crumbBtn', (el) => el.getAttribute('aria-label')), /3\/3/);
    await page.evaluate(() => localStorage.setItem('fixture', 'no-alt'));
    await page.goto(url + '#map');
    await page.reload();
    assert.equal(await page.$eval('.route-art', (el) => el.naturalWidth > 0 && !!el.alt), true);
    assert.ok(warnings.some((t) => t.includes('请补充背景图替代说明')));
    await page.click('.platform-home');
    await page.waitForSelector('h1');
    assert.equal(page.url(), pathToFileURL(path.join(tmp, 'home.html')).href);
    await require('./test-course-ui.cjs').verify(page, url, pathToFileURL(path.join(tmp, 'home.html')).href);
    assert.deepEqual(errors, []);
    console.log('PASS 快递站换主题、键盘、空类、校验、长标题、插关、存档、直达、选关器、缺图、离线');
  } finally {
    await browser.close();
  }
}
(async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'test-course-map-'));
  try {
    await test(tmp);
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
