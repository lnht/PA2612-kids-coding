// Test the rendered platform entry, never a mock topbar or a component preview.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { puppeteer, chrome } = require('./test-browser.cjs');
const { checkLayout, sizes } = require('./test-program-layout.cjs');

async function header(page, view, home) {
  const result = await page.evaluate(async expected => {
    const q = sel => document.querySelector(sel);
    const house = q('#topbar a.platform-home'), logo = q('#topbar .course-brand');
    const line = q('#topbar .topbar-divider');
    if (!house || !logo || !line) return { missing: 'Home / 课程 Logo / 分隔线' };
    const images = [house.querySelector('img'), logo.querySelector('img')];
    await Promise.all(images.map(img => img.decode()));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const box = el => el.getBoundingClientRect();
    const a = box(house), b = box(logo), d = box(line);
    const hits = el => {
      const r = box(el);
      return r.width >= 44 && r.height >= 44 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    };
    const visible = el => el.checkVisibility({checkOpacity:true, checkVisibilityCSS:true}) && box(el).width > 0;
    const others = ['#crumbBtn','.lesson-nav','.topbar-end'].map(k => q('#topbar '+k)).filter(Boolean);
    // The loading overlay's recovery link is unreachable once the lesson is ready.
    const recovery = location.pathname === '/bp-i04.html' && document.documentElement.classList.contains('ready')
      ? q('#bandOpening a[href="/index.html"]') : null;
    const unique = [...document.querySelectorAll('a[href]')].filter(link =>
      link.href === expected && (link !== recovery || visible(link)));
    const extra = [...document.querySelectorAll('button,[role="button"]')].some(el =>
      visible(el) && /^(回到|返回)?(教学)?平台首页$/.test((el.getAttribute('aria-label') || el.textContent).trim()));
    return {
      unique: !extra && unique.length === 1 && unique[0] === house && document.querySelectorAll('.platform-home,.route-home').length === 1,
      order: house.nextElementSibling === logo && box(images[0]).right < d.left && d.right < b.left && a.right <= b.left,
      visible: [house,logo,line,...images].every(visible) && d.height >= 25 && images.every(i=>box(i).height >= 28),
      named: !!house.getAttribute('aria-label') && !!images[1].alt,
      fits: a.left >= 0 && b.right <= innerWidth && q('#topbar').scrollWidth <= innerWidth &&
        others.every(el => !visible(el) || box(el).left >= b.right || box(el).top >= b.bottom),
      hits: hits(house) && hits(logo),
      target: house.href === expected && (logo.tagName === 'A' ? logo.hash === '#map' : !q('#mapPage').hidden),
    };
  }, home);
  assert(Object.values(result).every(v => v === true),
    '顶栏 ' + view + ' ' + page.viewport().width + 'px ' + JSON.stringify(result));
}

async function verify(page, url, home, levels = []) {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(10000);
  // The music quiz has two real pages but deliberately no Blockly editor.
  const isClub = id => new URL(url).pathname.endsWith('/bp-i04.html') && id === 'b17';
  const visit = async (hash, view) => {
    await page.goto(url + '#' + hash);
    if (await page.$('.name-cast .primary')) await page.click('.name-cast .primary');
    const selector = isClub(hash.split('/')[0])
      ? (view === 'task' ? 'body.at-club .disc-row' : 'body.at-club #mystery')
      : '#' + view + 'Page:not([hidden])';
    await page.waitForSelector(selector, {visible:true});
    if (url.startsWith('http')) {
      assert.equal(await page.$('[data-pa-program-demo], #codePage #demo'), null, '线上存在载入示范入口');
    }
    await page.evaluate(() => scrollTo(0, 0));
  };
  await visit('map','map');
  const ids = await page.$$eval('#mapPage a.course-card[href^="#"]', links => links.map(a=>a.hash.slice(1)));
  assert(ids.length && ids.every(id=>/^[\w-]+$/.test(id)), '地图中找不到有效关卡');
  // Always include the ends of the map, plus each distinct number of lanes.
  const editors = ids.filter(id => !isClub(id));
  const selected = new Set([...levels, editors[0], editors.at(-1)]);
  const counts = new Set();
  for (const id of ids) {
    await visit(id, 'task');
    await header(page, 'task ' + id, home);
    // Some tasks require two choices before opening the editor (picture and quantity).
    if (await page.$('#startCode[aria-disabled="true"]')) {
      const pick = '#taskStage .order-pick button';
      assert(await page.$(pick), id + ' 有前置操作，请在验收脚本中补充操作步骤');
      await page.click(pick + ':first-child');
      await page.click(pick + ':last-child');
      await page.waitForSelector('#startCode:not([aria-disabled="true"])');
    }
    await visit(id+'/code','code');
    await header(page,'code ' + id, home);
    if (isClub(id)) {
      assert.equal(await page.$$eval('[data-pick]', els=>els.length), 6);
      assert(await page.$('#codePage[hidden]'));
      for (const [width, height] of sizes) {
        await page.setViewport({ width, height });
        await header(page, 'music quiz', home);
        assert(await page.$eval('#mystery', el=>el.getBoundingClientRect().width > 0));
      }
      await page.setViewport({width:1280,height:800});
      console.log('PASS', id, '听歌会和六选项挑战');
      continue;
    }
    await page.waitForSelector('#codePage:not([hidden]) .lane-labels > *', {visible:true});
    const count = await page.$$eval('.lane-labels > *', els => els.length);
    if (!counts.has(count)) selected.add(id);
    counts.add(count);
  }
  levels = [...selected];
  assert(levels.every(id => ids.includes(id)), '验收关卡不在地图上 ' + levels);
  const level = levels.find(id=>!isClub(id));
  for (const [view, hash] of [['map','map'],['task',level],['code',level+'/code']]) {
    await visit(hash, view);
    for (const [width,height] of sizes) {
      await page.setViewport({width,height});
      await header(page, view, home);
    }
    if (view !== 'map') {
      await page.focus('#topbar a.course-brand');
      await page.keyboard.press('Enter');
      await page.waitForSelector('#mapPage:not([hidden])',{visible:true});
      assert.equal(page.url(), url+'#map');
      await visit(hash,view);
    }
    await Promise.all([page.waitForNavigation(),page.click('#topbar .platform-home')]);
    assert.equal(page.url(),home);
    assert(await page.evaluate(()=>document.body.childElementCount > 0), '平台首页未打开');
    console.log('PASS',view, sizes.length,'种窗口，实际返回首页');
    await page.setViewport({width:1280,height:800});
  }
  for (const id of levels.filter(id=>!isClub(id))) {
    await visit(id+'/code','code');
    await header(page, 'code', home);
    await checkLayout(page,id);
    await page.setViewport({width:1280,height:800});
  }
  assert.deepEqual(errors, []);
}

async function run(file, index, ...levels) {
  assert(file && index && fs.statSync(index).isFile(), '需要课程 HTML 和平台首页 HTML');
  const browser = await puppeteer.launch({executablePath:chrome,args:['--mute-audio']});
  try {
    const page = await browser.newPage();
    await page.setOfflineMode(true);
    await verify(page,pathToFileURL(file).href,pathToFileURL(index).href,levels);
  } finally { await browser.close(); }
}
module.exports = { verify, run };
if (require.main === module) run(...process.argv.slice(2)).catch(e=>{ console.error(e);process.exitCode=1; });
