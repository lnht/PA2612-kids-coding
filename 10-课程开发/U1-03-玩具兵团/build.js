const fs = require('node:fs/promises');
const path = require('node:path');
const { buildGreenLessonHtml } = require('../lesson-kit/build.cjs');

async function build() {
  const html = await buildGreenLessonHtml({ entryPoint: path.join(__dirname, 'src/app.js'), title: '第 3 课 · 玩具兵团', stageLabel: '棋盘与运行结果' });
  const output = path.join(__dirname, 'u1-03.html');
  await fs.writeFile(output, html);
  console.log(output);
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
