const fs = require('node:fs/promises');
const path = require('node:path');
const { buildGreenLessonHtml } = require('../lesson-kit/build.cjs');

async function build() {
  const args = process.argv.slice(2);
  const [mode, outputFile] = args;
  if (args.length !== 0 && (args.length !== 2 || mode !== '--platform' || !outputFile)) {
    throw new Error('用法：node build.js [--platform 输出文件]');
  }
  const platformHome = mode === '--platform'
    ? '<template id="platformHome"><a class="campaign-home" href="index.html">平台首页</a></template>'
    : '';
  const html = await buildGreenLessonHtml({
    entryPoint: path.join(__dirname, 'src/app.js'),
    title: '第 3 课 · 玩具兵团',
    stageLabel: '棋盘与运行结果',
    extraMarkup: platformHome,
  });
  const output = outputFile ? path.resolve(outputFile) : path.join(__dirname, 'u1-03.html');
  await fs.writeFile(output, html);
  console.log(output);
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
