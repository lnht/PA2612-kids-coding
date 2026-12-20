const { chromium } = require(process.env.PWAY || 'playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { levels, actors } = require('./src/levels.json');
const active = new Map(
  [...levels, ...require('./src/trials.json'), ...require('./src/festival.json')].map((l) => [l.number, l]),
);
(async () => {
  const { playable } = await import('./src/tasks.mjs');
  const browser = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    const p = await browser.newPage({ offline: true, viewport: { width: 1024, height: 768 } }),
      errors = [];
    p.setDefaultTimeout(3200);
    p.on('pageerror', (e) => errors.push(e.message));
    const url = pathToFileURL(
      path.resolve(process.argv[2] || 'online', process.argv[2] && process.argv[2] !== 'online' ? 'bp-i02.html' : 'bp-i02-V0.8.6.html'),
    ).href;
    await p.goto(url);
    await p.click('.name-cast .primary');
    let parts = 0;
    const snap = async (name) => {
      if (process.env.TRIAL_SHOTS)
        await p.screenshot({ path: path.join(process.env.TRIAL_SHOTS, name + '.png') });
    };
    for (const l of active.values()) {
      await p.goto(url + '#' + l.id);
      const spec = playable(l, actors);
      const task = p.locator('#taskPage .task-goal');
      const check = async (root, segments) => {
        assert.deepEqual(
          await root.locator('.reader-intro div').allTextContents(),
          ('共' + spec.count + '拍。' + spec.intro).split('\n'),
        );
        assert.deepEqual(
          await root.locator('.reader-beat:visible b').allTextContents(),
          segments.flatMap((part) => part.beats.map((b) => '第' + b.n + '拍')),
        );
        assert.deepEqual(
          await root.locator('.reader-beat:visible span').allTextContents(),
          segments.flatMap((part) => part.beats.map((b) => b.text)),
        );
        assert.deepEqual(
          await root.locator('.reader-camera:visible').allTextContents(),
          segments.map((p) => p.cue).filter(Boolean),
        );
      };
      await task.waitFor();
      const award = require('./src/awards.json')[l.id];
      assert.equal(await p.locator('.challenge-level:visible').textContent(), '难度 '+award.difficulty+' / 5　首通 '+award.stars+' 星');
      await check(task, [spec.parts[0]]);
      if (spec.intro.includes('号位')) {
        const badges = p.locator(
          '#taskStage .performance svg ' + (l.roles.length === 1 ? '[data-badge]' : '[data-place]'),
        );
        assert.deepEqual(
          await badges.allTextContents(),
          l.roles.length === 1 ? ['1号位', '2号位', '3号位'] : ['1', '2', '3'],
        );
      }
      for (const [j, part] of spec.parts.entries()) {
        if (j) await task.locator('.reader-more button:last-child').click();
        await check(task, [part]);
        parts++;
        if (spec.parts.length > 1) {
          if (l.festival && spec.intro.includes('号位')) {
            const floor = p.locator('#taskStage .formation-caption');
            assert.equal(
              await floor.innerText(),
              j === 0 ? '开场站位' : '示例 · 第' + part.beats[0].n + '拍开始前',
            );
            if (l.swapRule) {
              const xs = await p
                .locator('#taskStage [data-badge]')
                .evaluateAll((ns) => ns.map((n) => n.transform.baseVal.getItem(0).matrix.e));
              const moved = j > 0 && (l.number !== 16 || j < 3);
              const order = moved ? l.goalOrder : [0, 1, 2];
              assert.deepEqual(xs, order.map((_, i) => 144 + 176 * order.indexOf(i)));
            }
          }
          if (l.swapRule && (j === 0 || (l.number === 16 && j === 2))) {
            const plan = p.locator('#taskScore .swap-plan');
            assert.equal(await p.locator('#taskScore .dance-strip').count(), 0);
            assert.equal((await plan.locator('header').innerText()).includes('1 ↔ 3'), l.number === 14);
            const start = [0, 1, 2];
            const expected = j === 0 ? [...start, ...l.goalOrder] : [...l.goalOrder, ...start];
            assert.deepEqual(await plan.locator('.swap-grid div').allTextContents(), expected.map(i => actors[i]));
          } else {
            const pics = p.locator('#taskScore img');
            assert.equal(await pics.count(), part.beats.length, l.id);
            await pics.evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
            assert.deepEqual(
              await p.locator('.dance-strip button').allTextContents(),
              part.beats.map((b) => '第' + b.n + '拍'),
            );
          }
        }
        if ([7, 9, 10, 11, 14, 15, 16].includes(l.number)) await snap(l.id + '-section' + (j + 1));
      }
      if (spec.parts.length > 1) {
        await task.locator('.reader-more button:first-child').click();
        await check(task, [spec.parts.at(-2)]);
        await task.locator('.reader-nav button:last-child').click();
        await check(task, spec.parts);
        await task.locator('.reader-nav button:first-child').click();
        await check(task, [spec.parts[0]]);
      }
      await p.click('#startCode');
      await p.click('#btnTaskHelp');
      const dlg = p.locator('dialog[open] .reader-dialog');
      await dlg.waitFor();
      if (spec.parts.length > 1) await dlg.locator('.reader-nav button:last-child').click();
      await check(dlg, spec.parts);
      assert.equal(await p.getByText('看舞谱', { exact: true }).count(), 0);
      assert.deepEqual(await p.locator('dialog[open] summary').allTextContents(), ['想一想','参考解法']);
      if (l.festival) {
        const withheld = l.swapRule ? 1 + l.swaps + (l.number === 16 ? 3 : 0) : 0;
        assert.equal(await p.locator('dialog[open] .dance-strip img').count(), l.beats - withheld);
        assert.equal(await p.locator('dialog[open] .swap-plan').count(), l.number === 16 ? 2 : l.swapRule ? 1 : 0);
      }
      await p.click('dialog[open] .primary');
    }
    await p.goto(url + '#concert');
    await p.click('#castButtons button:first-child');
    for (const [i, s] of ['小老鼠甲', '小熊猫乙', '小狗丙'].entries())
      await p.locator('.name-cast input').nth(i).fill(s);
    await p.click('.name-cast .primary');
    await p.locator('.task-goal .reader-nav button:last-child').click();
    const renamed = await p.locator('.task-goal').innerText();
    assert.doesNotMatch(renamed, /米奇|胖达|阿旺/);
    assert.match(renamed, /1号位是小狗丙，2号位是小熊猫乙，3号位是小老鼠甲/);
    assert.match(renamed, /轮到小老鼠甲单独跳/);
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      active.size,
      'task pages,',
      parts,
      'sections, illustrations, editor dialogs, renaming and fixed numbers',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
