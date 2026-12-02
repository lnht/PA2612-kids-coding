const fs = require('node:fs/promises');
const path = require('node:path');
const { buildHtml } = require('../U1-02-机器人厨房/prototype-duolingo-scratch/build.js');

async function build() {
  const html = await buildHtml({ entryPoint: path.join(__dirname, 'src/app.js') });
  const output = path.join(__dirname, 'u1-03.html');
  await fs.writeFile(output, html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><link rel="icon" href="data:,">'));
  console.log(output);
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
