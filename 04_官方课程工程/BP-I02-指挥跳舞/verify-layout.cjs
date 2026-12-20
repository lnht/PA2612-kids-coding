const { chromium } = require(process.env.PWAY || 'playwright'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    const p = await b.newPage({ offline: true, viewport: { width: 1280, height: 800 } });
    const specs = require('./src/levels.json');
    const festival = require('./src/festival.json');
    const trials = [...festival, ...require('./src/trials.json')];
    specs.levels.push(...festival.filter((t) => t.number > 12));
    specs.levels = specs.levels.map((l) => trials.find((t) => t.number === l.number) ?? l);
    p.setDefaultTimeout(3500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const url = pathToFileURL(
      path.resolve(process.argv[2] || path.join(__dirname, 'online'), process.argv[2] && process.argv[2] !== 'online' ? 'bp-i02.html' : 'bp-i02-V0.8.6.html'),
    ).href;
    await p.goto(url);
    await p.click('.name-cast .primary');
    let checks = 0;
    for (const l of specs.levels)
      for (const code of [false, true]) {
        const id = l.id + (code ? '/code' : '');
        await p.goto(url + '#' + id);
        const sel = code ? '#stage' : '#taskStage';
        const picture = l.swapRule && !code ? '#taskScore .swap-plan img' : sel + ' .shots img';
        await p.waitForSelector(picture).catch(e => {throw Error(id + ' '+e.message)});
        await p.evaluate(
          async (s) =>
            Promise.all(Array.from(document.querySelectorAll(s)).map((el) => el.decode())),
          picture,
        );
        for (const [width, height] of [
          [1440, 850],
          [1920, 800],
          [1366, 600],
          [1200, 575],
          [800, 700],
          [960, 600],
          [1280, 720],
          [1480, 790],
          [1440, 835],
          [1280, 560],
          [1536, 864],
          [1366, 768],
          [1280, 800],
          [1280, 650],
          [1024, 768],
          [1024, 600],
          [960, 640],
          [1920, 1080],
          [390, 844],
          [820, 1180],
          [1440, 900],
        ]) {
          await p.setViewportSize({ width, height });
          await p.evaluate(
            () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
          );
          const data = await p.evaluate(
            ({ sel, code, width }) => {
              const host = document.querySelector(sel);
              const el = (s) => document.querySelector(s);
              const rect = (n) => n.getBoundingClientRect();
              const img = host.querySelector('.performance svg');
              const plan = !code && el('#taskScore .swap-plan');
              const last = rect(host.querySelector(plan ? '.beats' : '.shots')).bottom;
              const parent = host.closest(code ? '.stage-card' : '.stage-example');
              // Task help scrolls below the stage. The stage itself must fit without scrolling.
              const diffs = {};
              function check(name, v) {
                if (v > 1) diffs[name] = Math.ceil(v);
              }
              check('clipped', last - rect(parent).bottom);
              check('overflow', parent.scrollHeight - parent.clientHeight);
              check('ratio', Math.abs(rect(img).height - (rect(img).width * 350) / 640));
              check('tiny', 100 - rect(host.querySelector('.performance')).height);
              if (!code) {
                const goal = el('.task-goal');
                if (plan) check('planWidth', plan.scrollWidth - plan.clientWidth);
                check('taskWidth', goal.scrollWidth - goal.clientWidth);
                check('stageWidth', host.scrollWidth - host.clientWidth);
                if (width >= 600) check('stageBottom', last - rect(host.closest('.task-frame-body')).bottom);
              }
              if (code) {
                const result = el('.result-panel');
                check('resultFlow', result.scrollHeight - result.clientHeight);
                if (width >= 960) check('resultBottom', rect(result).bottom - innerHeight);
                check(
                  'start',
                  rect(el('#ws')).top - rect(el('#ws .blocklyBlockCanvas > .dance_start > .blocklyPath')).top,
                );
              }
              if (el('.score-strip') || el('.listen-song')) diffs.music = true;
              return diffs;
            },
            { sel, code, width },
          );
          ++checks;
          assert.deepEqual(data, {}, id + ' ' + width + 'x' + height + ' ' + JSON.stringify(data));
        }
      }
    assert.deepEqual(errors, []);
    console.log('PASS', checks, 'layouts across tasks and editors');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
