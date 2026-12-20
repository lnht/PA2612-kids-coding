const { chromium } = require(process.env.PWAY || 'playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path'),
  assert = require('node:assert/strict');
const folder = path.resolve(process.argv[2] || path.join(__dirname, 'online'));
const spec = require('./src/levels.json');
const start = '#ws .blocklyBlockCanvas > .dance_start';
async function verify(browser, width, height) {
  const context = await browser.newContext({ offline: true, viewport: { width, height } });
  const p = await context.newPage();
  await p.addInitScript(() => {
    window.beats = [];
    document.addEventListener('lesson-sound', ({ detail }) => window.beats.push(detail));
  });
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  const click = (s) => p.locator(s).click();
  const wait = (t) => p.waitForTimeout(t);
  const snap = async (name) => {
    if (process.env.TRIAL_SHOTS)
      await p.screenshot({ path: path.join(process.env.TRIAL_SHOTS, name + width + '.png') });
  };
  const read = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), spec.storageKey);
  const status = () => p.locator('#runStatus').getAttribute('data-state');
  const assertResult = async (expected) =>
    assert.equal(await status(), expected, await p.locator('#resultBody').innerText());
  async function drag(key, after, actor, occurrence = -1) {
    const start = '#ws .blocklyBlockCanvas > .dance_start' + (actor ? '[data-lane="' + actor + '"]' : '');
    await wait(60);
    const src = await p.locator('.blocklyFlyout .dance_' + key + ' > .blocklyPath').boundingBox();
    const dest = await p
      .locator(start + (after ? ' .dance_' + after : '') + ' > .blocklyPath')
      .nth(occurrence)
      .boundingBox();
    const before = await p.locator(start + ' .dance_' + key).count();
    await p.mouse.move(src.x + 22, src.y + 18);
    await p.mouse.down();
    await p.mouse.move(dest.x + 22, dest.y + dest.height + 9, { steps: 14 });
    await p.mouse.up();
    await wait(130);
    assert.equal(
      await p.locator(start + ' .dance_' + key).count(),
      before + 1,
      'drag ' + key + ' after ' + after,
    );
  }
  const events = () => p.evaluate(() => window.beats);
  const clear = () =>
    p.evaluate(() => {
      window.beats = [];
    });
  await p.goto(pathToFileURL(path.join(folder, process.argv[2] && process.argv[2] !== 'online' ? 'bp-i02.html' : 'bp-i02-V0.8.6.html')).href);
  await click('.name-cast .primary');
  const levels = require('./src/festival.json');
  async function fill(l) {
    if (l.number===6) {
      for (const key of ['jump','kick']) {
        const path=p.locator(start+'[data-lane=p] .dance_'+key+' > .blocklyPath');
        const r=await path.boundingBox();
        await p.mouse.dblclick(r.x+20,r.y+15);
        await wait(250);
        assert.equal(await path.count(),0);
      }
      await drag('jump','wave','p');
      await drag('clap','crouch','p');
      return;
    }
    for (const [i, row] of l.model.entries()) {
      let k = 0;
      for (const [j, key] of row.entries()) {
        if (l.seeds[i][k] === key) {
          k++;
          continue;
        }
        const after = row[j - 1];
        await drag(key, after, l.roles[i], row.slice(0, j).filter((v) => v === after).length - 1);
      }
      assert.equal(k, l.seeds[i].length);
    }
  }
  const go = async (id) => {
    await p.goto(pathToFileURL(path.join(folder, process.argv[2] && process.argv[2] !== 'online' ? 'bp-i02.html' : 'bp-i02-V0.8.6.html')).href + '#' + id);
    await wait(250);
  };
  for (const l of levels) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(l.id)) continue;
    console.log('testing', width, l.id);
    await go(l.id);
    assert.ok((await p.locator('#taskPage').innerText()).includes(l.title));
    await snap(l.id + '-task');
    if ([7, 14].includes(l.number)) {
      await click('#castButtons .view-list');
      await wait(560);
      await snap(l.id + '-example');
      await click('#castButtons .view-list');
      assert.match(await p.locator('#castButtons .view-list').innerText(), /看/);
      assert.equal((await read()).stars[l.id], undefined);
    }
    if (l.number === 7) {
      assert.equal(await p.locator('.lag-demo span img').count(), 8);
      await click('#castButtons button:first-child');
      await p.fill('.name-cast input:first-of-type >> nth=0', '小鼠奇奇');
      await click('.name-cast .primary');
      assert.match(await p.locator('.task-goal').innerText(), /小鼠奇奇/);
    }
    await click('#startCode');
    await wait(310);
    if (l.number === 7) {
      await click('.lane-labels [data-actor="p"]');
      await p.locator('.name-cast input').nth(1).fill('小熊');
      await click('.name-cast .primary');
      await wait(300);
      assert.ok((await p.locator('.lane-labels').innerText()).includes('小熊'));
    }
    if (l.number === 9) {
      await click('#stage .show-line button:first-of-type');
      await click('.part-list button:first-of-type');
      await wait(1700);
      await assertResult('failed');
      assert.equal((await read()).stars[l.id], undefined);
    }
    await snap(l.id + '-start');
    if (l.swapRule) {
      await click('#stage .show-dots button:last-child');
      assert.match(await p.locator('#resultBody').innerText(), /少了一块/);
      assert.equal((await read()).stars[l.id], undefined);
    }
    await fill(l);
    await p.reload();
    await p.waitForSelector('#stage svg');
    await wait(330);
    if (l.swapRule) {
      const standing = () => p.locator('#stage [data-badge]').evaluateAll(els =>
        els.sort((a,b) => a.transform.baseVal.getItem(0).matrix.e - b.transform.baseVal.getItem(0).matrix.e)
           .map(el => el.textContent));
      const actors = await p.locator('#stage [data-badge]').allTextContents();
      await click('#stage .show-dots button:nth-child(3)');
      const order = l.model.map(lane => lane[1] === 'swap');
      const indices = [0,1,2].filter(i => order[i]);
      assert.deepEqual(await standing(), actors.map((name,i) =>
        order[i] ? actors[indices.find(j => j !== i)] : name));
      assert.match(await p.locator('#resultBody').innerText(), /第3拍开始前/);
      await snap(l.id + '-preview');
      await click('#beatRail span:nth-child(' + (2 + l.swaps) + ')');
      assert.deepEqual(await standing(), l.goalOrder.map(i => actors[i]));
      assert.equal(await p.locator('.live-formation').count(), 0);
      if (l.number === 16) {
        await click('#stage .show-dots button:nth-child(8)');
        assert.deepEqual(await standing(), l.goalOrder.map(i => actors[i]));
      }
      assert.equal((await read()).stars[l.id], undefined);
    }
    if (l.festival) {
      const y = await p.evaluate(() => {
        const rail = [...document.querySelectorAll('#beatRail span')].map((e) => e.getBoundingClientRect());
        const list = [
          ...document.querySelectorAll(
            '#ws .blocklyBlockCanvas > .dance_start[data-lane=m] .act > .blocklyPath',
          ),
        ];
        const last = rail.at(-1);
        return [
          last.bottom - document.querySelector('.program-footer').getBoundingClientRect().top,
          ...list.map((el, i) => Math.abs(el.getBoundingClientRect().top - rail[i].top)),
        ];
      });
      assert(y[0] <= 2 && y.slice(1).every((n) => n < 3), JSON.stringify(y));
    }
    await snap(l.id + '-full');
    if ([9, 16].includes(l.number)) {
      await click('#stage .show-line button:first-of-type');
      await click('.part-list button:nth-child(3)');
      await wait(l.number === 9 ? 1750 : 2600);
      await assertResult('passed');
      assert.deepEqual(await p.locator('.beat-log .beat-entry').evaluateAll(els => els.map(el=>Number(el.dataset.beat))),
        Array.from({length:l.parts[2][0]-l.parts[1][0]},(_,k)=>l.parts[1][0]+k+1));
      assert.equal((await read()).stars[l.id], undefined);
    }
    if (l.number === 11) {
      await click('#btnRun');
      await p.waitForSelector('#runStatus[data-state=failed]', { timeout: 10000 });
      assert.match(await p.locator('#resultBody').innerText(), /重播补拍/);
      assert.equal((await read()).stars[l.id], undefined);
      await click('#btnRun');
      await p.waitForSelector('.live-camera.ready-now', { timeout: 6500 });
      await click('.live-camera');
      await click('#btnRun');
      await assertResult('paused');
      assert.equal(await p.locator('#stage .shots [data-state=hit]').count(), 1);
      await drag('rest', 'pose', 'm');
      assert.equal(await p.locator('#stage .shots [data-state=hit]').count(), 0);
      const pos = await p
        .locator(start + '[data-lane="m"] .dance_rest > .blocklyPath')
        .last()
        .boundingBox();
      await p.mouse.dblclick(pos.x + 22, pos.y + 17);
      await wait(250);
      assert.equal(await p.locator(start + '[data-lane="m"] .dance_rest').count(), 1);
      await wait(1600);
    }
    if (l.number === 15) {
      for (let n = 1; n <= 10; n++) {
        await click('#btnStep');
        if (n === 9) assert.equal(await p.locator('.beat-log [data-kind=missed]').count(),0);
      }
      await assertResult('failed');
      assert.match(await p.locator('.beat-summary').innerText(),/未通过.*第9拍没有拍照/);
      const row = p.locator('.beat-log [data-kind=missed][data-beat="9"]');
      assert.match(await row.innerText(),/漏拍/);
      assert.equal(await row.evaluate(el=>getComputedStyle(el).borderTopColor),'rgb(182, 29, 38)');
      await wait(350);
      await snap('missed');
      await click('.expand-record');
      await wait(200);
      assert.equal(await p.locator('.full-record [data-kind=missed][data-beat="9"]').count(),1);
      await snap('missed-full');
      await click('dialog[open] .primary');
    }
    await clear();
    const watch = async (beat) => {
      await click('#btnStep');
      await wait(110);
      if (l.swapRule && beat === 2) {
        assert.equal(await p.locator('#stage [data-swap-arrow]').getAttribute('visibility'), 'visible');
        assert.match(await p.locator('#resultBody').innerText(), /号位）和.+号位）互换/);
        await wait(620);
        await snap(l.id + '-swap');
      }
      if (l.number === 14 && beat === 5) {
        assert.equal(await p.locator('#stage .beats .camera').count(), 0);
        assert.deepEqual(await p.locator('#stage .shots [data-state=snapshot] strong').allTextContents(),
          ['自动拍照 · 第4拍', '自动拍照 · 第5拍']);
        await wait(400);
        await snap('places-snapshot');
      }
      if ([11, 16].includes(l.number) && beat === (l.number === 11 ? 5 : 6))
        assert(await p.locator('.live-camera.ready-next').count());
      if (l.number === 11 && beat === 3) {
        await click('.live-camera');
        assert(await p.locator('#stage .shots [data-state=miss]').count());
      }
      if (l.manual && beat === (l.number === 11 ? 6 : l.number === 15 ? 9 : 7)) {
        await wait(330);
        await snap(l.id + '-cue');
        await click('.live-camera');
        await wait(260);
        assert(await p.locator('#stage .shots [data-state=hit]').count());
      }
      if (
        (l.number === 14 && beat === 4) ||
        (l.number === 10 && beat === 4) ||
        (l.number === 9 && beat === 7)
      ) {
        await wait(660);
        await snap(l.id + '-performance');
      }
    };
    for (let n = 1; n <= l.beats; n++) await watch(n);
    if (l.number === 16) {
      await click('#btnStep');
      await assertResult('failed');
      assert.equal(await p.locator('#stage .shots [data-state=hit]').count(), 1);
      await click('#btnRun');
      await p.waitForSelector('.live-camera.ready-now', { timeout: 8000 });
      await p.waitForSelector('.live-camera.ready-next', { timeout: 6000 });
      await p.waitForSelector('.live-camera.ready-now');
      await click('.live-camera');
      await wait(250);
      assert.equal(await p.locator('#stage .shots [data-state=hit]').count(), 2);
      await snap('concert-album');
    }
    await assertResult('passed');
    if (process.env.TRIAL_SHOTS) await snap(l.id + '-guide');
    assert.equal(await p.locator('.beat-log [data-kind=ok]').count(),l.beats,l.id);
    await wait(130);
    const sounds = await events();
    assert.equal(
      sounds.filter((e) => e.name.startsWith('dance')).length,
      l.beats * (l.number === 16 ? 2 : 1),
    );
    assert.equal((await read()).stars[l.id], require('./src/awards.json')[l.id].stars);
    await p.waitForSelector('.win-dialog[open]');
    if (l.number !== 16) {
      await click('.win-dialog[open] [value=next]');
      await wait(180);
      assert.equal(p.url().split('#')[1], levels[levels.indexOf(l) + 1].id);
    }
  }
  assert.deepEqual(errors, []);
  await context.close();
  console.log('PASS offline drag and play', width);
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    await Promise.all([verify(browser, 1280, 800), verify(browser, 1024, 768)]);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
