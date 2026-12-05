const fs = require('node:fs/promises');
const path = require('node:path');
const { buildGreenLessonHtml } = require('../lesson-kit/build.cjs');

async function build() {
  const folder = path.join(__dirname, 'dist');
  const html = await buildGreenLessonHtml({ entryPoint: path.join(__dirname, 'src/app.js'), title: '机器人快递站' });
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, 'parcel.html'), html);
}
build().catch(error => { console.error(error); process.exitCode = 1; });
