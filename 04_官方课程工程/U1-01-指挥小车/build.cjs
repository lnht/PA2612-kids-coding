const fs = require('node:fs');
const path = require('node:path');

function withWhiteTopbar(html) {
  return html.replace('</head>', `<style>
body > .top, #app > .top { position: relative; isolation: isolate; background-color: #fff; }
body > .top::before, #app > .top::before {
  content: ''; position: absolute; z-index: -1; top: -64px; bottom: 0; left: 50%;
  width: 100vw; transform: translateX(-50%); background-color: #fff; pointer-events: none;
}
</style>
</head>`);
}

function buildCarHtml() {
  const source = path.join(__dirname, '../../_archived/release/少儿编程教学平台/V0.3.0/少儿编程平台_V0.3.0/U1-1.html');
  const read = (name) => fs.readFileSync(path.join(__dirname, 'src', 'playtest-interaction.' + name), 'utf8');
  return withWhiteTopbar(fs.readFileSync(source, 'utf8'))
    .replace('</head>', () => '<style>\n' + read('css') + '</style>\n</head>')
    .replace('</body>', () => '<script>\n' + read('js') + '</script>\n</body>');
}

module.exports = { buildCarHtml, withWhiteTopbar };
