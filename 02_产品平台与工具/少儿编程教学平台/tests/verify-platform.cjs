const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const { puppeteer, chrome } = require('../../平台基础框架/构建与验证/test-browser.cjs');

async function verifyPlatform(output, version, extraChecks) {
  const { programDisplay, blockScale } = await import('../../平台基础框架/积木引擎/program-display.js');
  for (const [oldSize, size, scale] of [['standard', 'large', 1], ['compact', 'medium', .88]]) {
    assert.equal(programDisplay({ programDisplay: { blocks: oldSize } }).blocks, size);
    assert.equal(blockScale(1, { blocks: oldSize }), scale);
  }
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'pa2612-design-'));
  const errors = [];
  let browser;
  try {
    const extract = 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])';
    execFileSync('python3', ['-c', extract, output + '.zip', temp]);
    const course = path.join(temp, path.basename(output));
    for (const name of ['index.html', 'U1-1.html', 'U1-2.html', 'U1-3.html', 'design-system.html',
      'manifest.json', 'favicon.svg', 'licenses/Blockly/LICENSE', '候选说明.md']) {
      assert.deepEqual(await fs.readFile(path.join(course, name)), await fs.readFile(path.join(output, name)), name);
    }
    assert.deepEqual(await fs.readFile(path.join(course, 'U1-1.html')), await fs.readFile(
      path.resolve(__dirname, '../../../_archived/release/少儿编程教学平台/V0.3.6/少儿编程平台_V0.3.6/U1-1.html')));
    console.log('PASS ZIP 九文件与候选目录逐字节一致，第一课沿用 V0.3.6');

    browser = await puppeteer.launch({ executablePath: chrome, headless: true });
    const page = await browser.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (!/^(file:|data:|about:)/.test(request.url())) errors.push('network: ' + request.url());
    });
    await page.setOfflineMode(true);
    await page.setViewport({ width: 1280, height: 850 });
    await page.evaluateOnNewDocument(() => {
      window.startedSounds = [];
      window.stoppedSounds = [];
      window.decodeStarts = [];
      window.decodeFinishes = 0;
      window.starStarts = [];
      window.starFinishes = [];
      document.addEventListener('animationend', (event) => {
        if (event.target.matches('.win-stars .icon')) window.starFinishes.push(performance.now());
      }, { capture: true });
      const decode = BaseAudioContext.prototype.decodeAudioData;
      BaseAudioContext.prototype.decodeAudioData = function (...args) {
        window.decodeStarts.push(performance.now());
        return decode.apply(this, args).then((buffer) => {
          window.decodeFinishes++;
          return buffer;
        });
      };
      document.addEventListener('animationstart', (event) => {
        if (event.target.matches('.win-stars .icon')) window.starStarts.push(performance.now());
      }, { capture: true });
      const stop = AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.stop = function (...args) {
        window.stoppedSounds.push(this.buffer.duration);
        return stop.apply(this, args);
      };
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.startedSounds.push({ duration: this.buffer.duration, rate: this.playbackRate.value, at: performance.now() });
        return start.apply(this, args);
      };
    });
    const home = pathToFileURL(path.join(course, 'index.html')).href;
    const open = (filename, hash = '') => page.goto(pathToFileURL(path.join(course, filename)).href + hash);
    const soundCount = () => page.evaluate(() => window.startedSounds.length);
    const assertData = (key, value) => page.$eval('#codePage', (node, [key, val]) => {
      if (node.dataset[key] !== val) throw new Error(key + ': ' + node.dataset[key] + ' != ' + val);
    }, [key, value]);
    const accessibleTop = () => page.$eval('#topbar', (bar) => {
      const items = ['.platform-home', '#crumbBtn', '[data-page="task"]', '[data-page="code"]',
        '[data-sound-toggle]', '#totalStars', '#whoBtn'].map((selector) => bar.querySelector(selector)?.getBoundingClientRect()).filter(Boolean);
      const area = bar.getBoundingClientRect();
      return items.every(({ left, right, top, bottom, width, height }, i) =>
        left >= area.left && right <= area.right && top >= area.top && bottom <= area.bottom &&
        width > 0 && height > 0 && (!i || items[i - 1].right <= left));
    });

    for (const [number, expected] of [20, 18, 11].entries()) {
      const file = 'U1-' + (number + 1) + '.html';
      await page.goto(home);
      assert.equal(await page.$eval('meta[name="version"]', (node) => node.content), version);
      await Promise.all([page.waitForNavigation(), page.click('[data-href="' + file + '"]')]);
      assert.equal(await page.evaluate((number) => number === 0 ? window.LEVELS.length :
        document.querySelectorAll(number === 1 ? '#mapPage .course-grid .course-card' : '#mapPage a[data-level]').length, number), expected);
      if (number) await Promise.all([page.waitForNavigation(), page.click('.platform-home')]);
      else await page.goBack();
      assert.equal(page.url(), home);
    }
    console.log('PASS 断网从统一首页进入三课并返回，实际关卡为 20／18／11');

    await open('U1-3.html', '#wrong-radio');
    await page.waitForSelector('#taskPage:not([hidden])');
    assert.match(await page.$eval('.pilot-help', (node) => node.innerText), /坦克怎么没动/);
    const parentSummary = '.pilot-help .radio-guide details:nth-of-type(2) summary';
    assert.ok(await page.$eval(parentSummary, (node) => node.getBoundingClientRect().height >= 48 && !node.parentElement.open));
    await page.click(parentSummary);
    assert.equal(await page.$eval(parentSummary, (node) => node.parentElement.open), true);
    for (const width of [625, 390, 320]) {
      await page.setViewport({ width, height: 820 });
      assert.ok(await accessibleTop(), '任务顶栏 ' + width);
    }
    await page.click('#startCode');
    await page.waitForSelector('#codePage:not([hidden]) .blocklySvg');
    assert.ok(await accessibleTop(), '320 编程顶栏');
    console.log('PASS 单关可选广播引导和折叠家长提示，625／390／320 顶栏可达');

    await page.setViewport({ width: 1280, height: 850 });
    for (const [file, hash, layout, density, blocks] of [
      ['U1-2.html', '#l04', 'balanced', 'comfort', 'large'],
      ['U1-2.html', '#l18', 'code-first', 'compact', 'medium'],
      ['U1-3.html', '#first-radio/code', 'stage-first', 'comfort', 'large'],
      ['U1-3.html', '#canyon-relay/code', 'code-first', 'compact', 'medium'],
    ]) {
      await open(file, hash);
      if (file === 'U1-2.html') {
        if (hash === '#l18') {
          for (const value of ['大颗', '双排摆盘']) await page.click('.recipe-options input[value="' + value + '"] + span');
        }
        await page.click('#startCode');
      }
      await page.waitForSelector('#codePage:not([hidden]) .blocklySvg', { timeout: 5000 });
      await assertData('programLayout', layout);
      await assertData('pageDensity', density);
      await assertData('blockSize', blocks);
      assert.ok(await accessibleTop(), hash);
      const sharedSizes = await page.evaluate(() => [
        ...['.palette-title h2', '#programTitle', '#stageTitle', '#resultTitle']
          .map((selector) => getComputedStyle(document.querySelector(selector)).fontSize),
        ...['#btnStep', '#btnRun'].map((selector) => document.querySelector(selector).getBoundingClientRect().height),
      ]);
      assert.deepEqual(sharedSizes, ['18px', '18px', '18px', '18px', 44, 44], hash);
    }
    console.log('PASS 第二课单泳道和第三课多泳道、宽棋盘接线，三类配置独立生效');
    for (const width of [390, 1024, 1280]) {
      await page.setViewport({ width, height: 850 });
      for (const [hash, flag, metrics] of [
        ['two-orders', '选关，第 2/8 关', [['reports', '任务回报：', '1 待收到 · 2 待收到']]],
        ['summit', '选关，第 6/8 关', [['ammo', '导弹：', '1 枚'], ['reports', '任务回报：', '1 待收到 · 2 待收到']]],
      ]) {
        await open('U1-3.html', '#' + hash + '/code');
        await page.waitForSelector('#stage [data-stage-metric="reports"]');
        await page.waitForFunction(() => [...document.querySelectorAll('#stage .stage-status-icon')]
          .every((image) => image.complete && image.naturalWidth));
        const presentation = await page.evaluate(() => {
          const size = (node) => [getComputedStyle(node).fontSize, getComputedStyle(node).lineHeight];
          const by = (selector) => document.querySelector(selector);
          const status = by('#stage .stage-status-bar');
          const entries = [...status.querySelector('.stage-metrics').children];
          return {
            place: by('#crumbBtn').getAttribute('aria-label'),
            heading: [size(by('#stageTitle')), size(by('#resultTitle'))],
            icons: entries.every((entry) => {
              const image = entry.querySelector('dt img');
              return image.complete && image.naturalWidth === 64 && image.width === 18 && image.alt === '';
            }),
            flat: getComputedStyle(status).backgroundColor === 'rgba(0, 0, 0, 0)' &&
              getComputedStyle(status).borderTopWidth === '0px' && getComputedStyle(status).paddingTop === '0px' &&
              getComputedStyle(status).paddingInlineStart === '2px',
            omitted: !status.querySelector('[data-stage-metric="mission"], [data-stage-metric="recon"]'),
            centered: getComputedStyle(status.querySelector('.stage-metrics')).justifyContent,
            metrics: entries.map(({ dataset, children }) =>
              [dataset.stageMetric, children[0].textContent, children[1].textContent]),
            metricSizes: [...status.querySelectorAll('dt, dd')].map(size),
            numericVariant: [...status.querySelectorAll('dd')].map((node) => getComputedStyle(node).fontVariantNumeric),
            coordinate: size(by('#stage .stage-coordinate')),
            teams: /绿队|红队/.test(status.textContent),
            fits: status.scrollWidth <= status.clientWidth,
            summary: size(by('#resultBody strong')),
          };
        });
        assert.equal(presentation.place, flag);
        assert.deepEqual(presentation.heading, [['18px', '24px'], ['18px', '24px']]);
        assert.ok(presentation.icons);
        assert.equal(presentation.centered, 'center');
        assert.deepEqual(presentation.metrics, metrics);
        assert.ok(presentation.flat && presentation.omitted);
        assert.ok(presentation.metricSizes.every(([font, line]) => font === '14px' && line === '20px'));
        assert.ok(presentation.numericVariant.every((variant) => variant === 'tabular-nums'));
        assert.deepEqual(presentation.coordinate, width <= 650 ? ['12px', '18px'] : ['14px', '20px']);
        assert.equal(presentation.teams, false);
        assert.ok(presentation.fits);
        assert.deepEqual(presentation.summary, ['16px', '24px']);
      }
    }
    console.log('PASS 正式第 2／6 关跨三种宽度，标题、状态、数据、棋盘坐标和反馈字号遵守共享规范');
    const required = 'required-blocks';
    const servings = 'servings';
    const maps = [
      ['U1-2.html', {
        l01: [], l02: ['rice-stirs', required], l03: [required], l04: [required], l05: [required], l06: [required],
        l07: ['lunchbox-count', required], l08: ['ingredients-ready'], l09: [servings, required], l10: [servings, required],
        l11: ['pan-heat', servings, required], l12: [servings, required], l13: [required],
        l14: [required], l15: [required], l16: ['mash', servings, required],
        l17: [servings, required], l18: ['dough-count', 'oven-heat', servings, required],
      }],
      ['U1-3.html', {
        'first-radio': [], 'wrong-radio': [], 'two-receivers': ['ammo'], 'two-routes': [],
        'two-orders': ['reports'], 'stair-hill': ['route-blocks', required], 'ridge-pass': [required],
        'canyon-relay': [], summit: ['ammo', 'reports'], hill: ['ammo', 'reports', required],
        'final-flag': ['ammo', 'reports', required],
      }],
    ];
    for (const [file, levels] of maps) {
      for (const [id, expected] of Object.entries(levels)) {
        const chooses = file === 'U1-2.html' && ['l16', 'l18'].includes(id);
        await open(file, '#' + id + (chooses ? '' : '/code'));
        if (chooses) {
          await page.waitForSelector('#tripChallenge fieldset');
          for (const option of await page.$$('#tripChallenge fieldset label:first-of-type input')) await option.evaluate((input) => input.click());
          await page.click('#startCode');
        }
        await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
        const status = await page.$eval('#stage .stage-status-bar', (node) => ({
          hidden: node.hidden,
          height: node.getBoundingClientRect().height,
          items: [...node.querySelectorAll('[data-stage-metric]')].map((item) => item.dataset.stageMetric),
        }));
        assert.deepEqual(status.items, expected, file + '#' + id);
        assert.equal(status.hidden, expected.length === 0, id);
        if (!expected.length) assert.equal(status.height, 0, id);
      }
    }
    await open('design-system.html');
    await page.waitForFunction(() => [...document.querySelectorAll('#previewStageStatus img')].length === 6 &&
      [...document.querySelectorAll('#previewStageStatus img')].every((image) => image.complete && image.naturalWidth === 64));
    const icons = await page.$$eval('#previewStageStatus img', (images) => images.map(({ src, width }) => [src.startsWith('data:image/webp'), width]));
    assert.deepEqual(icons, Array(6).fill([true, 18]));
    console.log('PASS 两课 29 关初始状态白名单、空状态高度归零、六枚彩色图标离线加载');
    const assertStatusEmphasis = async (id, current, text) => {
      const actual = await page.$eval(`#stage [data-stage-metric="${id}"]`, (metric) => {
        const value = metric.querySelector('dd');
        const highlights = [...value.querySelectorAll('.stage-metric-current')];
        const brand = getComputedStyle(metric).getPropertyValue('--brand-primary').trim();
        const reference = document.createElement('span');
        reference.style.color = brand;
        metric.append(reference);
        const color = getComputedStyle(reference).color;
        reference.remove();
        return {
          value: value.textContent,
          current: highlights.map((part) => part.textContent),
          onlyCurrentUsesBrand: highlights.every((part) => getComputedStyle(part).color === color) &&
            getComputedStyle(value).color !== color && getComputedStyle(metric.querySelector('dt')).color !== color,
        };
      });
      assert.deepEqual(actual, { value: text, current, onlyCurrentUsesBrand: true }, id);
    };
    for (const [id, current, text] of [
      ['ammo', ['1'], '1 枚'],
      ['route-blocks', ['2'], '2 / 3 个'],
      ['temperature', ['正好'], '正好'],
      ['reports', ['1', '2'], '1 已收到 · 2 待收到'],
      ['servings', ['1'], '1 / 2 份'],
      ['target', ['点击棋盘选择格子'], '点击棋盘选择格子'],
    ]) await assertStatusEmphasis(id, current, text);
    await open('U1-2.html', '#l02/code');
    await page.waitForSelector('#stage .stage-metric-current');
    await assertStatusEmphasis('rice-stirs', ['0'], '0 / 8 下');
    await assertStatusEmphasis('required-blocks', [], '重复');
    await open('U1-3.html', '#summit/code');
    await page.waitForSelector('#stage .stage-metric-current');
    await assertStatusEmphasis('ammo', ['1'], '1 枚');
    await assertStatusEmphasis('reports', ['1', '2'], '1 待收到 · 2 待收到');
    assert.match(await page.$eval('#stage .bridge-board', (board) => board.getAttribute('aria-label')), /导弹 1 枚.*任务回报 1 待收到 · 2 待收到/);
    console.log('PASS 六项状态示例及两课真实关卡仅强调当前值，固定文字与无障碍内容保持完整');
    for (const hash of ['#first-radio/code', '#canyon-relay/code']) {
      await open('U1-3.html', hash);
      await page.waitForSelector('#ws .blocklySvg');
      for (const [width, height] of [[960, 720], [1024, 768], [1101, 768], [1194, 834], [1280, 850]]) {
        await page.setViewport({ width, height });
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.ok(await accessibleTop(), hash + ' 顶栏 ' + width);
        const usable = await page.evaluate(() => {
          const bounds = (selector) => document.querySelector(selector).getBoundingClientRect();
          const card = bounds('.stage-card');
          const board = bounds('.stage-card .board-frame');
          const editor = bounds('.code-main');
          const canvas = bounds('.editor-canvas');
          const controls = [...document.querySelectorAll('.run-actions button')].map((node) => node.getBoundingClientRect());
          return [bounds('.program-footer').top - canvas.top >= 390, board.left >= card.left && board.right <= card.right && board.bottom <= card.bottom,
            controls.every((r) => r.left >= editor.left && r.right <= editor.right && r.bottom <= innerHeight),
            new Set(controls.map((r) => Math.round(r.top + r.height / 2))).size === 1];
        });
        assert.deepEqual(usable, [true, true, true, true], hash + ' ' + width + 'x' + height);
      }
    }
    console.log('PASS 舞台优先与编程优先在 960／1024／1101／1194／1280 横屏下棋盘完整、运行同排可达');

    await page.setViewport({ width: 1280, height: 850 });
    await open('U1-3.html', '#final-flag/code');
    await page.waitForSelector('#ws .blocklySvg');
    const resultSpace = await page.evaluate(() => {
      const bounds = (selector) => document.querySelector(selector).getBoundingClientRect();
      return {
        result: bounds('.result-panel').height,
        stageBlank: bounds('.stage-card').bottom - bounds('#stage').bottom,
        board: bounds('.stage-card .board-frame').bottom < bounds('.stage-card').bottom,
      };
    });
    assert.ok(resultSpace.result >= 300 && resultSpace.stageBlank <= 3 && resultSpace.board, JSON.stringify(resultSpace));
    console.log('PASS 决战总旗台舞台随内容收高，棋盘完整，结果至少 300px');

    await page.setViewport({ width: 390, height: 844, hasTouch: true });
    await open('U1-3.html', '#final-flag/code');
    await page.waitForSelector('.lane-scroll-track[data-scrollable]');
    const layout = () => page.evaluate(() => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      const viewport = document.querySelector('#programViewport');
      const filters = document.querySelector('#moduleFilters');
      const buttons = [...filters.querySelectorAll('button')].map((button) => button.getBoundingClientRect());
      const rowSizes = Object.values(buttons.reduce((rows, button) => {
        rows[button.top] = (rows[button.top] ?? 0) + 1;
        return rows;
      }, {}));
      return {
        rowSizes, categoryScroll: filters.scrollWidth - filters.clientWidth,
        controls: ['#topbar', '#btnTaskHelp', '#btnStep', '#btnRun', '.stage-card',
          '#moduleFilters', '#ws .blocklyFlyout'].map((selector) => box(selector).left),
        labels: box('.lane-labels > div:last-child').left,
        divider: box('.lane-divider:last-child').left,
        scroll: viewport.scrollLeft,
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
      };
    });
    const beforeScroll = await layout();
    assert.deepEqual(beforeScroll.rowSizes, [3, 3]);
    assert.equal(beforeScroll.categoryScroll, 0);
    assert.equal(beforeScroll.pageWidth, beforeScroll.viewportWidth);
    const laneStep = await page.$$eval('.lane-labels > div', ([first, next]) =>
      next.getBoundingClientRect().left - first.getBoundingClientRect().left);
    await page.click('.lane-scroll-arrow:last-child');
    assert.ok(Math.abs((await layout()).scroll - laneStep) < 1);
    await page.click('.lane-scroll-arrow:first-child');
    assert.equal((await layout()).scroll, 0);
    const swipe = await page.$eval('.lane-labels > div', (node) => {
      const { left, top } = node.getBoundingClientRect();
      return { x: left + 74, y: top + 18 };
    });
    await page.touchscreen.touchStart(swipe.x, swipe.y);
    await page.touchscreen.touchMove(swipe.x - 30, swipe.y);
    await page.touchscreen.touchMove(swipe.x - 75, swipe.y);
    await page.touchscreen.touchEnd();
    await page.waitForFunction(() => document.querySelector('#programViewport').scrollLeft > 0);
    await page.focus('.lane-scroll-track');
    await page.keyboard.press('End');
    await page.waitForFunction(() => {
      const viewport = document.querySelector('#programViewport');
      const categories = document.querySelector('.module-categories');
      return viewport.scrollLeft > 0 && viewport.scrollLeft === viewport.scrollWidth - viewport.clientWidth &&
        viewport.scrollLeft === parseFloat(getComputedStyle(categories).translate);
    });
    const afterScroll = await layout();
    assert.deepEqual(afterScroll.controls, beforeScroll.controls);
    assert.equal(beforeScroll.labels - afterScroll.labels, afterScroll.scroll);
    assert.equal(beforeScroll.divider - afterScroll.divider, afterScroll.scroll);
    assert.ok(Math.abs(afterScroll.labels - afterScroll.divider - 4) < 1, '标签与泳道边界对齐');
    await page.click('.lane-scroll-arrow:first-child');
    const lastAligned = Math.floor((afterScroll.scroll - 1) / laneStep) * laneStep;
    assert.ok(Math.abs((await layout()).scroll - lastAligned) < 1, '从末端回到上一个对齐的泳道');
    await page.click('.lane-scroll-arrow:last-child');
    assert.equal((await layout()).scroll, afterScroll.scroll);
    const scrollbar = await page.$eval('.lane-scroll-thumb', (node) => {
      const thumb = node.getBoundingClientRect();
      const track = node.parentElement.getBoundingClientRect();
      return { at: [thumb.left + thumb.width / 2, thumb.top + thumb.height / 2], left: track.left + 1 };
    });
    await page.mouse.move(...scrollbar.at);
    await page.mouse.down();
    await page.mouse.move(scrollbar.left, scrollbar.at[1], { steps: 8 });
    await page.mouse.up();
    assert.equal((await layout()).scroll, 0, '拖动普通滑块回到左端');
    await page.focus('.lane-scroll-track');
    await page.keyboard.press('End');
    await page.waitForFunction(() => document.querySelector('.lane-scroll-arrow:last-child').disabled);
    await page.click('#moduleFilters [data-category="2"]');
    const drag = await page.evaluate(() => {
      const block = document.querySelector('.blocklyFlyout .toy_go_east > .blocklyPath').getBoundingClientRect();
      const lane = document.querySelector('.lane-labels > div:last-child').getBoundingClientRect();
      const canvas = document.querySelector('.editor-canvas').getBoundingClientRect();
      return { from: [block.left + 16, block.top + 14], to: [lane.left + lane.width / 2, canvas.top + 100] };
    });
    await page.mouse.move(...drag.from);
    await page.mouse.down();
    await page.mouse.move(...drag.to, { steps: 18 });
    await page.mouse.up();
    await page.waitForFunction(() => {
      const progress = JSON.parse(localStorage.getItem('toy-brigade-u1-03-v1'));
      return progress.drafts['final-flag'].blocks.blocks.some((block) => block.type === 'toy_go_east' && block.data === 'launcher');
    }, { timeout: 4000 });
    await page.focus('.lane-scroll-track');
    await page.keyboard.press('Home');
    await page.waitForFunction(() => document.querySelector('#programViewport').scrollLeft === 0);
    await page.$eval('#moduleFilters', (filters) => {
      filters.append(...[...filters.children].map((button) => button.cloneNode(true)));
      window.dispatchEvent(new Event('resize'));
    });
    await page.waitForFunction(() => {
      const filters = document.querySelector('#moduleFilters');
      return filters.scrollWidth > filters.clientWidth;
    });
    assert.deepEqual((await layout()).rowSizes, [6, 6]);
    assert.ok(await page.$eval('#moduleFilters', (node) => {
      node.scrollLeft = 0;
      node.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }));
      return node.scrollLeft > 0;
    }));
    assert.equal((await layout()).scroll, 0);

    await page.setViewport({ width: 1676, height: 829 });
    await page.reload();
    await page.waitForSelector('#ws .blocklySvg');
    await page.waitForFunction(() => !document.querySelector('.lane-scroll').hidden &&
      [...document.querySelectorAll('.lane-scroll-arrow')].every((button) => button.disabled));
    assert.deepEqual((await layout()).rowSizes, [6]);
    await page.setViewport({ width: 390, height: 844, hasTouch: false });
    await open('U1-2.html', '#l04');
    await page.click('#startCode');
    await page.waitForSelector('#codePage:not([hidden]) .blocklySvg');
    assert.ok(await page.$eval('.lane-scroll', (node) => node.hidden));
    assert.equal(await page.$eval('#programViewport', (node) => node.scrollWidth - node.clientWidth), 0);
    console.log('PASS 390px 两行分类，12 类时独立滚动，触屏及键盘抵达末泳道，分类和运行区固定，能把积木拖入末泳道');

    await page.setViewport({ width: 1280, height: 850 });
    const cold = await page.createCDPSession();
    await cold.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    try {
      await open('design-system.html');
      await page.waitForSelector('#ws .blocklySvg');
      await page.waitForFunction(() => window.decodeFinishes === 3 && !window.startedSounds.length);
      // Exceed the watchdog budget while preserving CSS animation events.
      await page.addStyleTag({ content: '.win-stars .icon { animation-delay: calc(var(--star-delay) + 340ms) !important; }' });
      await page.click('#btnRun');
      await page.waitForFunction(() => window.startedSounds.some((sound) => sound.duration > 1.6));
      const timing = await page.evaluate(() => ({
        starStarts: window.starStarts, decodeStarts: window.decodeStarts,
        starFinishes: window.starFinishes,
        finale: window.startedSounds.find(({ duration }) => duration > 1.6).at,
        ticks: window.startedSounds.filter(({ duration }) => duration > .14 && duration < .25),
      }));
      assert.equal(timing.starStarts.length, 3);
      assert.equal(timing.ticks.length, 3);
      assert.equal(timing.starFinishes.length, 3);
      assert.ok(timing.finale >= timing.starFinishes[2], '礼花音效早于第三颗星结束');
      assert.equal(timing.decodeStarts.length, 3);
      assert.ok(timing.decodeStarts.every((time) => time < timing.starStarts[0]));
      timing.ticks.forEach(({ at, rate }, index) => {
        assert.ok(Math.abs(rate - (1 + index * .12)) < .001);
        assert.ok(at >= timing.starStarts[index] && at - timing.starStarts[index] < 120,
          '首次亮星与音效相差 ' + (at - timing.starStarts[index]) + 'ms');
      });
      await page.click('.win-dialog .dlg-close');
      console.log('PASS 6 倍降速下冷启动提前解码，三颗星的声音均随实际动画启动');
    } finally {
      await cold.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await cold.detach();
    }

    for (const fault of ['stalled-preload', 'missing-animation-events', 'paused-animation']) {
      const probe = await browser.newPage();
      try {
        await probe.setOfflineMode(true);
        await probe.evaluateOnNewDocument((fault) => {
          window.cueDurations = [];
          window.preloadAttempts = 0;
          const decode = BaseAudioContext.prototype.decodeAudioData;
          BaseAudioContext.prototype.decodeAudioData = function (...args) {
            if (this instanceof OfflineAudioContext) {
              window.preloadAttempts++;
              if (fault === 'stalled-preload') return new Promise(() => {});
            }
            return decode.apply(this, args);
          };
          const start = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function (...args) {
            window.cueDurations.push(this.buffer.duration);
            return start.apply(this, args);
          };
        }, fault);
        await probe.goto(pathToFileURL(path.join(course, 'design-system.html')).href);
        await probe.waitForFunction(() => window.preloadAttempts === 3);
        if (fault === 'missing-animation-events') {
          await probe.addStyleTag({ content: '.win-stars .icon { animation: none !important; }' });
        } else if (fault === 'paused-animation') {
          await probe.addStyleTag({ content: '.win-stars .icon { animation-play-state: paused !important; }' });
        }
        await probe.click('#btnRun');
        await probe.waitForFunction(() => window.cueDurations.some((duration) => duration > 1.6),
          { timeout: 4000 });
        assert.equal(await probe.evaluate(() => window.cueDurations.filter((duration) => duration > .14 && duration < .25).length),
          3, fault);
        assert.equal(await probe.evaluate(() => window.cueDurations.filter((duration) => duration > 1.6).length), 1, fault);
        assert.deepEqual(await probe.$$eval('.win-stars .icon', (nodes) =>
          nodes.map((node) => getComputedStyle(node).opacity)), ['1', '1', '1'], fault);
      } finally {
        await probe.close();
      }
    }
    console.log('PASS 预解码挂起、动画事件缺失或动画暂停时，亮星与礼花音效仍各播放一次');

    await open('design-system.html');
    await page.waitForSelector('#codePage:not([hidden]) #ws .blocklySvg');
    for (const [layout, program, stageLimit] of [['balanced', .55, .65], ['code-first', .65, .64], ['stage-first', .45, .72]]) {
      await page.select('#previewLayout', layout);
      const actual = await page.evaluate(() => {
        const bounds = (selector) => document.querySelector(selector).getBoundingClientRect();
        return [
          bounds('.code-main').width / (bounds('.code-main').width + bounds('.stage-col').width),
          bounds('.stage-card').height / bounds('.stage-col').height,
          bounds('.stage-card').bottom - bounds('#stage').bottom,
        ];
      });
      assert.ok(Math.abs(actual[0] - program) < .005 && actual[1] <= stageLimit + .005 && actual[2] <= 3, layout + ' ' + actual);
    }
    assert.deepEqual(await page.$$eval('#previewBlocks option', (options) => options.map((option) => option.text)), ['大', '中', '小']);
    for (const [blocks, scale] of [['large', .78], ['medium', .6864], ['small', .624]]) {
      await page.select('#previewBlocks', blocks);
      await assertData('blockSize', blocks);
      const actual = await page.$eval('#ws .blocklyBlockCanvas', (node) => node.getCTM().a);
      assert.ok(Math.abs(actual - scale) < .001, blocks + ' 缩放为 ' + actual);
      assert.ok(await page.$('#ws .blocklyBlockCanvas [data-id="preview-repeat"]'));
    }
    const readDensity = () => page.evaluate(() => {
      const headings = ['.palette-title h2', '#programTitle', '#stageTitle', '#resultTitle'];
      const font = (selector) => getComputedStyle(document.querySelector(selector)).fontSize;
      const height = (selector) => document.querySelector(selector).getBoundingClientRect().height;
      return {
        headings: headings.map(font), body: font('#stage p'),
        runButtons: ['#btnStep', '#btnRun'].map(height),
      };
    });
    const stable = { headings: Array(4).fill('18px'), runButtons: [44, 44] };
    assert.deepEqual(await readDensity(), { ...stable, body: '16px' });
    await page.select('#previewDensity', 'compact');
    assert.deepEqual(await readDensity(), { ...stable, body: '14px' });
    console.log('PASS 三套布局、双档正文和积木缩放，四区标题稳定且两个运行按钮同为 44px');
    const editorChrome = await page.evaluate(() => {
      const measure = (selector) => {
        const button = document.querySelector(selector);
        const outer = button.getBoundingClientRect().height;
        const face = getComputedStyle(button, '::before');
        return [outer, outer - Number.parseFloat(face.top) - Number.parseFloat(face.bottom)];
      };
      const filters = [...document.querySelectorAll('#moduleFilters .filter')];
      return {
        help: measure('#btnTaskHelp'), palette: measure('#btnPalette'), category: measure('#moduleFilters .filter'),
        radii: ['#btnRun', '#btnStep', '#btnTaskHelp', '#moduleFilters .filter', '#btnPalette'].map((selector, index) =>
          getComputedStyle(document.querySelector(selector), index >= 2 ? '::before' : null).borderTopLeftRadius),
        depth: filters.every((button) => getComputedStyle(button, '::before').boxShadow.includes('0px 2px 0px')),
        selected: filters.filter((button) => button.getAttribute('aria-pressed') === 'true').length,
      };
    });
    assert.deepEqual(editorChrome, {
      help: [44, 32], palette: [44, 32], category: [44, 36], radii: ['12px', '12px', '12px', '8px', '999px'],
      depth: true, selected: 1,
    });
    await page.click('#btnTaskHelp');
    await page.waitForSelector('dialog[open]');
    await page.click('dialog .dlg-close');
    console.log('PASS 任务说明与收起按钮可见面同高 32px、点击区 44px，分类有立体底边且保留选中态');
    await page.waitForFunction(() => window.startedSounds.length >= 2);
    const beforeAuditions = await soundCount();

    for (const name of ['btn-press', 'block-snap', 'block-delete', 'step-tick', 'goal-check', 'error-bump', 'star-pop', 'level-win']) {
      await page.select('#previewSound', name);
      const before = await soundCount();
      await page.click('#previewPlaySound');
      await page.waitForFunction((count) => window.startedSounds.length === count + 1, { timeout: 3000 }, before);
    }
    const durations = await page.evaluate((offset) =>
      window.startedSounds.slice(offset).map(({ duration }) => duration), beforeAuditions);
    assert.ok(new Set(durations).size >= 6);
    assert.ok(durations[7] > 1.6 && durations[7] < 2);
    await page.select('#previewStars', '1');
    const prior = await soundCount();
    await page.click('#btnRun');
    await page.waitForSelector('.win-confetti');
    await page.waitForFunction(([count, duration]) => window.startedSounds.slice(count)
      .some((item) => item.duration === duration), {}, [prior, durations[7]]);
    const priorStops = await page.evaluate(() => window.stoppedSounds.length);
    await page.click('.win-dialog .dlg-close');
    await page.waitForFunction(([count, duration]) => window.stoppedSounds.slice(count).includes(duration),
      {}, [priorStops, durations[7]]);
    console.log('PASS 礼花触发更长的庆祝音效，关闭结算后停止播放');
    await page.click('[data-sound-toggle]');
    assert.equal(await page.$eval('[data-sound-toggle]', (node) => node.getAttribute('aria-pressed')), 'true');
    for (const [stars, pieces] of [[1, 10], [2, 20], [3, 32]]) {
      await page.select('#previewStars', String(stars));
      await page.click('#btnRun');
      await page.waitForSelector('.win-dialog[open]');
      assert.equal(await page.$('.win-confetti'), null);
      const delays = await page.$$eval('.win-stars .icon', (nodes) =>
        nodes.map((node) => Number.parseFloat(getComputedStyle(node).animationDelay) * 1000));
      assert.deepEqual(delays, Array.from({ length: stars }, (_, index) => 120 + 380 * index));
      await page.waitForSelector('.win-confetti');
      assert.deepEqual(await page.$$eval('.win-stars .icon', (nodes) =>
        nodes.map((node) => getComputedStyle(node).opacity)), Array(stars).fill('1'));
      assert.equal((await page.$$('.win-confetti > i')).length, pieces);
      await page.click('.win-dialog .dlg-close');
      await page.waitForSelector('.win-dialog', { hidden: true });
    }
    console.log('PASS 1／2／3 星按 380ms 间隔点亮，全部可见后播放对应规模的礼花');
    await page.reload();
    assert.equal(await page.$eval('[data-sound-toggle]', (node) => node.getAttribute('aria-pressed')), 'true');
    for (const target of ['#previewPlaySound', '#btnStep', '#previewGoal', '#previewError', '#btnRun']) await page.click(target);
    await page.waitForSelector('.win-dialog[open]');
    await page.waitForSelector('.win-confetti');
    assert.equal(await soundCount(), 0);
    await page.click('.win-dialog .dlg-close');
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.click('#previewError');
    assert.equal(await page.$eval('.feedback-shake', (node) => getComputedStyle(node).animationName), 'none');
    await page.click('#btnRun');
    assert.equal(await page.$eval('.win-dialog', (node) => getComputedStyle(node).animationName), 'none');
    assert.deepEqual(await page.$$eval('.win-stars .icon', (nodes) =>
      nodes.map((node) => getComputedStyle(node).opacity)), ['1', '1', '1']);
    await new Promise((resolve) => setTimeout(resolve, 1250));
    assert.equal(await page.$('.win-confetti'), null);
    console.log('PASS 八枚离线 MP3、静音及减少动效模式，后者即时显示星级并跳过礼花');
    // Use the real archived program format and course entry to verify feedback event timing.
    await page.click('.win-dialog .dlg-close');
    await page.click('[data-sound-toggle]');
    const haveSound = (duration, rate = 1) => page.waitForFunction(
      ([length, pitch]) => window.startedSounds.some((item) =>
        Math.abs(item.duration - length) < .001 && Math.abs(item.rate - pitch) < .001),
      { timeout: 6000 }, [duration, rate],
    );
    await open('U1-2.html', '#l04');
    await page.evaluate(() => localStorage.removeItem('pa2612.sound.muted'));
    await page.reload();
    await page.click('#startCode');
    await page.waitForSelector('#codePage #ws .blocklySvg');
    const { from, to } = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('.blocklyFlyout .blocklyDraggable')];
      const there = tiles.find((tile) => tile.textContent.includes('倒油') || tile.textContent.includes('放油'));
      if (!there) throw new Error('找不到油积木: ' + tiles.map((tile) => tile.textContent).join('|'));
      const source = there.getBoundingClientRect();
      const start = [...document.querySelectorAll('.blocklyBlockCanvas .blocklyBlock')]
        .find((tile) => tile.textContent === '开始');
      const target = start.getBoundingClientRect();
      return { from: [source.left + 29, source.top + 20], to: [target.left + 29, target.bottom + 9] };
    });
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 12 });
    await page.mouse.up();
    await haveSound(durations[1]);
    await page.click('#btnStep');
    await page.waitForSelector('#resultBody .feedback.bad');
    await haveSound(durations[5]);
    await page.click('#btnClear');
    await page.click('[value="clear"]');
    await haveSound(durations[2]);
    console.log('PASS 第二课真实拖接、错误和确认清空，播放对应音效');
    const courseSources = path.resolve(__dirname, '../../../04_官方课程工程/U1-03-玩具兵团/src');
    const { firstRadio } = await import(pathToFileURL(path.join(courseSources, 'levels/first-radio.js')).href);
    const { scopedBlock } = await import(pathToFileURL(path.join(courseSources, 'levels/scripts.js')).href);
    const blocks = firstRadio.scripts.map((script) => ({
      ...scopedBlock(firstRadio, script.body()), id: 'script-' + script.id,
      x: 8 + firstRadio.roles.indexOf(script.actor) * 250, y: script.y,
    }));
    const oldCourseFile = path.join(temp, 'baseline-U1-3.html');
    await fs.copyFile(path.resolve(__dirname, '../../../_archived/release/少儿编程教学平台/V0.3.6/少儿编程平台_V0.3.6/U1-3.html'), oldCourseFile);
    await page.goto(pathToFileURL(oldCourseFile).href + '#first-radio/code');
    await page.waitForSelector('#ws .blocklySvg');
    await page.evaluate((blocks) => {
      const key = 'toy-brigade-u1-03-v1';
      const saved = JSON.parse(localStorage.getItem(key));
      saved.drafts['first-radio'] = { blocks: { languageVersion: 0, blocks } };
      localStorage.setItem(key, JSON.stringify(saved));
    }, blocks);
    await page.reload();
    await page.waitForSelector('#ws [data-id="script-tank"]');
    const oldSave = await page.evaluate(() => localStorage.getItem('toy-brigade-u1-03-v1'));
    assert.ok(JSON.parse(oldSave).drafts['first-radio'].blocks.blocks.length >= 3);
    await open('U1-3.html', '#first-radio/code');
    await page.evaluate((saved) => {
      localStorage.removeItem('pa2612.sound.muted');
      localStorage.setItem('toy-brigade-u1-03-v1', saved);
    }, oldSave);
    await page.reload();
    await page.waitForSelector('#ws [data-id="script-tank"]');
    const restoredIds = await page.$$eval('#ws .blocklyBlockCanvas [data-id^="script-"]', nodes =>
      nodes.map(node => node.dataset.id).sort());
    const oldIds = JSON.parse(oldSave).drafts['first-radio'].blocks.blocks.map(block => block.id).sort();
    assert.deepEqual(restoredIds, oldIds, '恢复后的角色程序入口与旧草稿一致');
    await page.click('#btnStep');
    await haveSound(durations[3]);
    await page.click('#btnRun');
    await page.waitForSelector('.win-dialog[open]', { timeout: 20000 });
    await haveSound(durations[4]);
    await haveSound(durations[7]);
    await haveSound(durations[6]);
    const events = await page.$$eval('.bridge-log li', rows => rows.map(row => row.textContent));
    assert.ok(events.some(message => /广播/.test(message)) && events.some(message => /收到|接收/.test(message)), '运行日志须包含发送与接收');
    console.log('first-radio ' + oldIds.join(', ') + '；恢复后日志 ' + events.length + ' 条');
    console.log('PASS V0.3.6 写回的草稿在候选中完成单步、连跑及结算，确认目标和奖励音效');
    if (extraChecks) await extraChecks(page, course, home);
    assert.deepEqual(errors, []);
    console.log('PASS 候选无外网请求和页面 JavaScript 异常');
  } finally {
    await browser?.close();
    await fs.rm(temp, { recursive: true, force: true });
  }
}
module.exports = { verifyPlatform };
