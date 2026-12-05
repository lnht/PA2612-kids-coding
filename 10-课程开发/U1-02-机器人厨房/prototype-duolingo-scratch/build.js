/* 机器人厨房：装入课程素材，组装单文件页面。 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const kit = require('../../lesson-kit/build.cjs');
const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

function buildHtml({ debug = false } = {}) {
  const art = fs.readFileSync(path.join(ROOT, 'src/assets/robot-chef.webp')).toString('base64');
  const extraMarkup = fs.readFileSync(path.join(ROOT, 'src/template.html'), 'utf8').trim()
    .replace('<!--DISH_ART-->', 'data:image/webp;base64,' + art);
  const styles = Object.fromEntries(['stage', 'recipes', 'lunchbox', 'tablet', 'short'].map(name =>
    ['COURSE_STYLE_' + name.toUpperCase(), fs.readFileSync(path.join(ROOT, 'src/kitchen-' + name + '.css'), 'utf8')]));
  return kit.buildHtml({ debug, entryPoint: path.join(ROOT, 'src/app.js'), title: '机器人厨房',
    stageLabel: '厨房与运行结果', styles, extraMarkup, favicon: false });
}

async function build() {
  const html = await buildHtml();
  fs.mkdirSync(DIST, { recursive: true });
  const outName = 'u1-02.html';
  fs.writeFileSync(path.join(DIST, outName), html);
  console.log('单文件', (Buffer.byteLength(html) / 1024).toFixed(0), 'KB，gzip', (zlib.gzipSync(Buffer.from(html)).length / 1024).toFixed(0), 'KB');
  console.log(path.join(DIST, outName));
}

module.exports = { buildHtml };

if (require.main === module) build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
