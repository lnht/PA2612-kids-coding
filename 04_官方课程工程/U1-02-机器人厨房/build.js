/* 构建单文件：bundle 与 Blockly 的图形资源全部内联，双击即可运行。 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { buildGreenLessonHtml } = require('../../02_产品平台与工具/平台基础框架/构建与验证/build.cjs');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const BLOCKLY_LICENSE = path.join(ROOT, '../../02_产品平台与工具/平台基础框架/node_modules/blockly/LICENSE');

async function buildHtml({ debug = false, platform = false, entryPoint = path.join(ROOT, 'src/app.js') } = {}) {
  const license = fs.readFileSync(BLOCKLY_LICENSE, 'utf8');
  return buildGreenLessonHtml({
    entryPoint, debug, platform, title: '机器人厨房', stageLabel: '厨房与运行结果',
    greenSlots: {
      editorOverlay: `<div class="ws-hint" id="wsHint" hidden>
        <svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4m-5 5 5-5 5 5"/></svg>
        <div><strong>把第一个积木接在「开始」下面</strong><p>连好后，点「运行全部」试试。</p></div>
      </div>`,
      resultControls: '<label class="hint-toggle"><input type="checkbox" id="hintToggle">定位提示</label>',
    },
    extraMarkup: `<script type="text/plain" id="blocklyLicense">${license}</script>`,
  });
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
