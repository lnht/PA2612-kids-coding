const http = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const kitchen = require('./build.js');
const toyBrigade = require('../U1-03-玩具兵团/build.js');

const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 48764);
const platformDir = path.join(__dirname, '../../02_产品平台与工具/少儿编程教学平台/src');
const carBaseline = path.join(__dirname, '../../_archived/release/少儿编程教学平台/V0.3.6/少儿编程平台_V0.3.6/U1-1.html');
const htmlType = 'text/html; charset=utf-8';
const assets = new Map([
  ['/index.html', htmlType],
  ['/U1-1.html', htmlType],
  ['/favicon.svg', 'image/svg+xml'],
  ['/manifest.json', 'application/manifest+json'],
]);
const lessons = new Map([
  ['/', kitchen],
  ['/u1-02.html', kitchen],
  ['/U1-2.html', kitchen],
  ['/u1-03.html', toyBrigade],
  ['/U1-3.html', toyBrigade],
]);

http.createServer(async (request, response) => {
  const { pathname } = new URL(request.url, `http://${host}`);
  if (pathname === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  const lesson = lessons.get(pathname);
  const assetType = assets.get(pathname);
  try {
    if (lesson) {
      const html = await lesson.buildHtml({ debug: true, platform: true });
      response.writeHead(200, { 'Content-Type': htmlType, 'Cache-Control': 'no-store' }).end(html);
    } else if (assetType) {
      const file = pathname === '/U1-1.html' ? carBaseline : path.join(platformDir, pathname.slice(1));
      const content = pathname === '/index.html'
        ? (await readFile(file, 'utf8')).replaceAll('__PLATFORM_VERSION__', '本地开发').replace('<!--CANDIDATE_LINK-->', '')
        : await readFile(file);
      response.writeHead(200, { 'Content-Type': assetType, 'Cache-Control': 'no-store' }).end(content);
    } else {
      response.writeHead(404).end();
    }
  } catch (error) {
    console.error(error);
    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(String(error));
  }
}).listen(port, host, () => console.log(`http://${host}:${port}/index.html`));
