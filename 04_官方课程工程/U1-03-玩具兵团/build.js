const fs = require('node:fs/promises');
const path = require('node:path');
const { buildGreenLessonHtml } = require('../../02_产品平台与工具/平台基础框架/构建与验证/build.cjs');

function buildHtml({ platform = false, debug = false } = {}) {
  return buildGreenLessonHtml({
    entryPoint: path.join(__dirname, 'src/app.js'),
    title: '第 3 课 · 玩具兵团',
    stageLabel: '棋盘与运行结果',
    platform, debug,
  });
}

async function build() {
  const args = process.argv.slice(2);
  const [mode, outputFile] = args;
  if (args.length !== 0 && (args.length !== 2 || mode !== '--platform' || !outputFile)) {
    throw new Error('用法：node build.js [--platform 输出文件]');
  }
  const html = await buildHtml({ platform: mode === '--platform' });
  const output = outputFile ? path.resolve(outputFile) : path.join(__dirname, 'dist/u1-03.html');
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, html);
  console.log(output);
}

module.exports = { buildHtml };

if (require.main === module) build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
