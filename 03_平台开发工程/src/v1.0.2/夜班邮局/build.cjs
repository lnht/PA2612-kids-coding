const fs = require('node:fs/promises');
const path = require('node:path');
const { buildGreenLessonHtml } = require('../../构建与验证/build.cjs');

async function build() {
  const folder = path.join(__dirname, 'dist');
  const html = await buildGreenLessonHtml({
    entryPoint: path.join(__dirname, 'src/app.js'),
    title: '夜班邮局',
    stageLabel: '格道舞台与运行结果',
  });
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, 'night-post.html'), html);
  const printFolder = path.join(folder, 'print');
  await fs.mkdir(printFolder, { recursive: true });
  for (const file of await fs.readdir(path.join(__dirname, 'assets/print'))) {
    await fs.copyFile(path.join(__dirname, 'assets/print', file), path.join(printFolder, file));
  }
  const licenseFolder = path.join(folder, 'licenses/Blockly');
  await fs.mkdir(licenseFolder, { recursive: true });
  await fs.copyFile(path.join(__dirname, '../../node_modules/blockly/LICENSE'), path.join(licenseFolder, 'LICENSE'));
  console.log('dist/night-post.html ' + (await fs.stat(path.join(folder, 'night-post.html'))).size + ' bytes');
}
build().catch(error => { console.error(error); process.exitCode = 1; });
