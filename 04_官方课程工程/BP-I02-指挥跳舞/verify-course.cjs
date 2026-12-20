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
    await wait(130);
    const src = await p.locator('.blocklyFlyout .dance_' + key + ' > .blocklyPath').boundingBox();
    const dest = await p
      .locator(start + (after ? ' .dance_' + after : '') + ' > .blocklyPath')
      .nth(occurrence)
      .boundingBox();
    const before = await p.locator(start + ' .dance_' + key).count();
    await p.mouse.move(src.x + 22, src.y + 18);
    await p.mouse.down();
    await p.mouse.move(dest.x + 22, dest.y + dest.height + 9, { steps: 22 });
    await p.mouse.up();
    await wait(180);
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
  const remove = async (key) => {
    const r = await p.locator(start + ' .dance_' + key + ' > .blocklyPath').boundingBox();
    await p.mouse.dblclick(r.x + 20, r.y + 15);
    await wait(230);
    assert.equal(await p.locator(start + ' .dance_' + key).count(), 0);
  };
  await p.goto(pathToFileURL(path.join(folder, process.argv[2] && process.argv[2] !== 'online' ? 'bp-i02.html' : 'bp-i02-V0.8.6.html')).href);
  await click('.name-cast .primary');
  for (const l of [...spec.levels.slice(0,5),...require("./src/festival.json")]) assert.equal(await p.locator('a[href="#' + l.id + '"]').count(), 1);
  await click('a[href="#entrance"]');
  for (const l of spec.levels.slice(0,5)) {
    console.log('Testing', l.id);
    const prefix = 'dance' + String(l.number).padStart(2, '0');
    await p.locator('#taskPage').waitFor();
    assert.ok((await p.locator('#taskPage').innerText()).includes(l.title));
    assert.equal(await p.locator('.listen-song, .score-strip').count(), 0);
    assert.equal(await p.locator('#taskStage .show-demo').count(), Number(Boolean(l.demo)));
    await click('#startCode');
    await wait(300);
    assert.equal(await p.locator(start).count(), l.roles.length);
    assert.equal(await p.locator('.listen-song, .score-strip').count(), 0);
    assert.equal(await p.locator('#stage .show-demo').count(), Number(Boolean(l.demo)));
    switch (l.number) {
      case 1: {
        await click('[data-sound-toggle]');
        await click('#btnStep');
        await wait(200);
        assert.ok(!(await events()).some((e) => e.group === 'music'));
        await click('[data-sound-toggle]');
        await click('#btnStep');
        await assertResult('failed');
        const box = (k) => p.locator(start + (k ? ' .dance_' + k : '') + ' > .blocklyPath').boundingBox();
        const r = await box('clap'),
          d = await box('');
        await p.mouse.move(r.x + 18, r.y + 17);
        await p.mouse.down();
        await p.mouse.move(r.x + 90, r.y + 52, { steps: 10 });
        await p.mouse.move(d.x + 18, d.y + d.height + 8, { steps: 20 });
        await p.mouse.up();
        await wait(270);
        break;
      }
      case 2:
        await drag('jump');
        await drag('clap', 'crouch');
        break;
      case 3:
        await drag('right');
        await drag('wave', 'right');
        await drag('left', 'wave');
        await drag('pose', 'left');
        break;
      case 4:
      case 5:
        assert.equal(
          await p.locator('#stage .dance-order-beats').innerText(),
          l.number === 4 ? '1 → 2 → 3 → 4' : '4 → 3 → 2 → 1',
        );
        await click('#stage .show-demo');
        await wait(4150);
        assert.equal(await p.locator('#stage .show-demo').getAttribute('aria-pressed'), 'false');
        assert.equal((await read()).stars[l.id], undefined);
        assert.ok(await p.locator('#stage .dance-order').isVisible());
        assert.equal(await p.locator('#stage .shots [data-state=hit]').count(), 0);
        const seq = l.number === 4 ? l.demo : l.demo.slice().reverse();
        for (const [i, k] of seq.entries()) await drag(k, seq[i - 1]);
        break;
    }
    await clear();
    for (let i = 1; i <= l.beats; i++) {
      await click('#btnStep');
      await p.waitForFunction(
        (n) => window.beats.some((e) => e.group === 'music' && e.name === n),
        prefix + 'b' + i,
      );
      await wait(60);
    }
    await assertResult('passed');
    if (process.env.TRIAL_SHOTS) await snap(l.id + '-guide');
    const out = await events(),
      times = (name) => out.filter((e) => e.name === name).map((e) => e.when);
    assert.equal(times('beat').length, l.beats);
    for (let i = 1; i <= l.beats; i++) assert.deepEqual(times(prefix + 'b' + i), [times('beat')[i - 1]]);
    await click('.win-dialog[open] [value=next]');
    await wait(210);
    assert.equal((await read()).stars[l.id], 1);
  }
  assert.match(await p.innerText('#taskPage'), /第一次合舞/);
  await p.goto(pathToFileURL(path.join(folder, process.argv[2] && process.argv[2] !== 'online' ? 'bp-i02.html' : 'bp-i02-V0.8.6.html')).href);
  await p.reload();
  await p.locator('.route-overall').waitFor();
  assert.match(await p.locator('.route-overall').innerText(), /5 \/ 16/);
  assert.deepEqual(errors, []);
  await snap('complete');
  await context.close();
  console.log(
    'PASS first five, 18 synchronous music cues, real drag, progression and reload',
  );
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
