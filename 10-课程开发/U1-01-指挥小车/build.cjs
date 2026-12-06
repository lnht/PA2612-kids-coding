const fs = require('node:fs');
const path = require('node:path');

function buildCarHtml() {
  const source = path.join(__dirname, '../../03-教学平台release/少儿编程平台_V0.3.0/U1-1.html');
  const read = (name) => fs.readFileSync(path.join(__dirname, 'src', 'playtest-interaction.' + name), 'utf8');
  return fs.readFileSync(source, 'utf8')
    .replace('</head>', () => '<style>\n' + read('css') + '</style>\n</head>')
    .replace('</body>', () => '<script>\n' + read('js') + '</script>\n</body>');
}

module.exports = { buildCarHtml };
