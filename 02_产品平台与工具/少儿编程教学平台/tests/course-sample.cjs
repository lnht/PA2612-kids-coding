// The parcel sample is assembled in memory only. No test course is installed in the six-lesson site.
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process'),
  { once } = require('node:events');
const root = path.resolve(process.argv[2]),
  kit = path.resolve(__dirname, '../../平台基础框架');
const sample = path.join(kit, '接入样板/机器人快递站');
const { compile } = require(path.join(root, 'loading.cjs'));
(async () => {
  const html = await require(path.join(kit, '构建与验证/build.cjs')).buildGreenLessonHtml({
    entryPoint: path.join(sample, 'src/app.js'),
    title: '机器人快递站',
  });
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'parcel-check-'));
  try {
    const file = path.join(tmp, 'parcel.html');
    fs.writeFileSync(file, html);
    execFileSync(process.execPath, [path.join(sample, 'test.cjs'), file], {
      stdio: 'inherit',
      env: { ...process.env, CHROME_BIN: process.env.CHROME },
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const name = 'parcel-' + require('node:crypto').randomUUID().slice(0, 8);
  const image = fs
    .readFileSync(path.join(root, 'web/bp-i01.html'), 'utf8')
    .match(/data:image\/webp;base64,[a-zA-Z0-9+/=]{35000,}/)[0];
  const course = { entry: name + '.html', title: '机器人快递站', awards: { 'next-door': 1, 'far-desk': 2 } };
  const extra = '<img width="32" alt="测试图" src="' + image + '">';
  const files = new Map([
    ['/index.html', Buffer.from('<body><a href="' + course.entry + '">测试课</a></body>')],
    [
      '/' + course.entry,
      Buffer.from(
        html.replace(
          '</body>',
          extra + extra + '<script>document.documentElement.classList.add("ready")</script></body>',
        ),
      ),
    ],
  ]);
  const { pages, resources, report, sendAsset } = compile({ [name]: course }, files);
  assert.equal(resources.size, 1);
  assert.equal(report[name].images, 2);
  assert(
    !pages
      .get('/' + course.entry)
      .data.toString()
      .includes(image),
  );
  const server = require('node:http').createServer((req, res) => {
    if (!pages.has(req.url) && !resources.has(req.url)) {
      res.writeHead(404);
      res.end();
      return;
    }
    sendAsset(req, req.url, (status, data, headers) => {
      res.writeHead(status, headers);
      res.end(data);
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await require(process.env.PWAY || 'playwright').chromium.launch({
      executablePath: process.env.CHROME,
    });
    const p = await browser.newPage();
    p.setDefaultTimeout(6000);
    const err = [];
    p.on('pageerror', (e) => err.push(e.message));
    await p.goto('http://127.0.0.1:' + server.address().port + '/index.html');
    await p.click('a');
    await p.waitForSelector('#mapPage a[href="#next-door"]');
    assert(
      await p.evaluate(
        () =>
          [...document.querySelectorAll('img[alt="测试图"]')].filter((i) => i.naturalWidth > 0).length === 2,
      ),
    );
    await p.click('#mapPage a[href="#next-door"]');
    await p.click('#startCode');
    await p.waitForSelector('#btnRun');
    assert.deepEqual(err, []);
    console.log('PASS new parcel course, unchanged offline, shared large image, map, task and editor');
    console.log('SUITE_VERIFIED course-sample');
  } finally {
    await browser?.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
