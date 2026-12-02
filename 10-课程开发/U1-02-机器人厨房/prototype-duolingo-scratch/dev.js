const http = require('node:http');
const { buildHtml } = require('./build.js');

const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 48764);

http.createServer(async (request, response) => {
  const { pathname } = new URL(request.url, `http://${host}`);
  if (pathname === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  if (pathname !== '/' && pathname !== '/u1-02.html') {
    response.writeHead(404).end();
    return;
  }
  try {
    const html = await buildHtml({ debug: true });
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html);
  } catch (error) {
    console.error(error);
    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(String(error));
  }
}).listen(port, host, () => console.log(`http://${host}:${port}/u1-02.html`));
