// Pass a built lesson HTML and a level ID, e.g. bp-i02.html concert.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { puppeteer, chrome } = require('./test-browser.cjs');

const sizes = [[1280,800],[1024,768],[961,720],[960,720],[844,390],[840,670],[839,700],[768,1024],
  [761,760],[520,820],[430,920],[390,844],[375,812],[360,780],[320,680]];

async function check(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.$eval('.run-actions', el => el.scrollIntoView({block: 'nearest'}));
  const layout = await page.evaluate(() => {
    const one = selector => document.querySelector(selector);
    const rect = element => element.getBoundingClientRect();
    const row = rect(one('.program-footer'));
    const main = rect(one('.code-main'));
    const outline = getComputedStyle(one('.editor-head'), '::after');
    const labels = [...one('.lane-labels').children].map(rect);
    const lines = [...document.querySelectorAll('.lane-divider')].map(rect);
    const view = one('#programViewport');
    const paper = getComputedStyle(one('.editor-canvas'), '::before');
    const border = ['Top', 'Right', 'Bottom', 'Left'].every(side =>
      outline['border' + side + 'Width'] === '1px' && outline['border' + side + 'Style'] === 'solid');
    const divider = [...document.querySelectorAll('.lane-divider')].every(el => {
      const style = getComputedStyle(el);
      return rect(el).height > 0 && style.width === '1px' && style.pointerEvents === 'none' &&
        style.visibility === 'visible' && Number(style.opacity) > 0 &&
        Number(style.zIndex) > Number(paper.zIndex) && Number(style.zIndex) < 0;
    });
    return {
      paper: paper.backgroundImage.includes('radial-gradient') && paper.backgroundColor !== 'rgba(0, 0, 0, 0)',
      heading: parseFloat(getComputedStyle(one('.editor-head')).getPropertyValue('--lesson-compact-header')) === 48,
      divider,
      lanes: labels.length, overflow: view.scrollWidth - view.clientWidth > 1,
      track: rect(one('.lane-scroll')).height,
      frame: border && outline.visibility === 'visible' && Number(outline.opacity) > 0 &&
        outline.borderBottomColor !== 'rgba(0, 0, 0, 0)' && parseFloat(outline.borderBottomRightRadius) === 26 &&
        Math.abs(parseFloat(outline.width) - row.width) < 1 && Math.abs(row.bottom - main.bottom) < 1 &&
        Math.abs(parseFloat(outline.height) - main.height) < 1 &&
        Math.abs(main.left + parseFloat(outline.left) - row.left) < 1 &&
        Number(outline.zIndex) > Number(getComputedStyle(one('.program-footer')).zIndex) &&
        outline.pointerEvents === 'none' && outline.borderBottomWidth === '1px',
      controls: ['btnClear','btnStep','btnRun'].every(id => one('.run-actions #' + id)) &&
        [...one('.run-actions').children].every(button => {
        const r = rect(button);
        return r.left >= row.left && r.right <= row.right && r.height >= 44 && r.width >= 44 &&
          button.scrollWidth <= button.clientWidth + 1 &&
          button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }),
      aligned: lines.length === labels.length - 1 && lines.every((r, i) =>
        Math.abs(r.x + r.width / 2 - (labels[i].right + labels[i + 1].left) / 2) <= 2),
      pageFits: document.documentElement.scrollWidth <= innerWidth,
      status: rect(one('#runStatus')).height >= 20 && rect(one('#runStatus')).width > 1,
    };
  });
  assert(layout.frame, page.viewport().width + 'px 我的程序外框缺失、被遮挡或未对齐');
  assert(layout.controls, page.viewport().width + 'px 运行按钮缺失、被遮挡或超出运行栏');
  assert(layout.lanes > 0 && layout.paper && layout.heading && layout.divider && layout.frame && layout.controls && layout.aligned && layout.pageFits && layout.status,
    page.viewport().width + 'px ' + JSON.stringify(layout));
  assert.equal(layout.track, layout.lanes === 1 ? 0 : layout.overflow ? 36 : 18);
  if (layout.overflow) {
    const offset = () => page.$eval('#programViewport', el => el.scrollLeft);
    await page.click('.lane-scroll-arrow:last-child');
    assert(await offset() > 0);
    await page.click('.lane-scroll-arrow:first-child');
    assert.equal(await offset(), 0);
  }
}

async function checkLayout(page, level) {
  await page.waitForSelector('#codePage:not([hidden]) .program-footer', { visible: true });
  assert.equal(new URL(page.url()).hash, '#' + level + '/code');
  for (const [width, height] of sizes) {
    await page.setViewport({ width, height });
    for (let state = 0; state < 2; state++) {
      await check(page);
      const open = () => page.$eval('#codePage', el => el.classList.contains('palette-visible'));
      const wasOpen = await open();
      await page.click('#btnPalette');
      assert.notEqual(await open(), wasOpen, '积木栏未切换');
    }
  }
  console.log('PASS', level, sizes.length, '种窗口，积木栏展开与收起');
}

async function run() {
  const [file, level] = process.argv.slice(2);
  assert(file && level, '请传入本地课程 HTML 路径和关卡 ID');
  const browser = await puppeteer.launch({ executablePath: chrome, args: ['--mute-audio'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setOfflineMode(true);
    const url = pathToFileURL(file).href;
    await page.goto(url);
    if (await page.$('.name-cast .primary')) await page.click('.name-cast .primary');
    await page.goto(url + '#' + level + '/code');
    await checkLayout(page, level);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

module.exports = { checkLayout, sizes };
if (require.main === module) run().catch(error => { console.error(error); process.exitCode = 1; });
