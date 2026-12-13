const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { buildGreenLessonHtml } = require('../../平台基础框架/构建与验证/build.cjs');
const recipe = require('../../../03_平台开发工程/src/v0.4.1/candidate.cjs');
const platform = path.resolve(__dirname, '..');
const framework = path.resolve(platform, '../平台基础框架');
const name = '少儿编程平台_' + recipe.version;
const defaultOutput = path.join(platform, 'dist', recipe.version);
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

async function build(destination) {
  const parent = path.dirname(destination);
  await fs.mkdir(parent, { recursive: true });
  const temp = await fs.mkdtemp(path.join(parent, '.offline-'));
  try {
    const folder = path.join(temp, name);
    await fs.mkdir(path.join(folder, 'licenses/Blockly'), { recursive: true });
    const car = await fs.readFile(recipe.car);
    assert.equal(sha(car), recipe.carSha256, '第一课兼容输入不匹配');
    const source = path.join(platform, 'src');
    const index = await fs.readFile(path.resolve(__dirname, '../../../03_平台开发工程/src/v0.4.1/三课首页.html'), 'utf8');
    assert.ok(index.includes('__PLATFORM_VERSION__') && index.includes('<!--CANDIDATE_LINK-->'), '首页缺少装配标记');
    const [kitchen, brigade, preview] = await Promise.all([
      recipe.kitchen(), recipe.brigade(),
      buildGreenLessonHtml({ entryPoint: path.join(framework, '设计系统/design-system-preview.js'), title: '组件样板' }),
    ]);
    const files = {
      'index.html': index.replaceAll('__PLATFORM_VERSION__', recipe.version)
        .replace('<!--CANDIDATE_LINK-->', ' · 本地候选 · <a href="design-system.html">组件样板</a>'),
      'U1-1.html': car, 'U1-2.html': kitchen, 'U1-3.html': brigade, 'design-system.html': preview,
      'favicon.svg': await fs.readFile(path.join(source, 'favicon.svg')),
      'manifest.json': await fs.readFile(path.join(source, 'manifest.json')),
      'licenses/Blockly/LICENSE': await fs.readFile(path.join(framework, 'node_modules/blockly/LICENSE')),
      '候选说明.md': '# 少儿编程教学平台 ' + recipe.version + '\n\n' + recipe.notes + '\n',
    };
    for (const [file, content] of Object.entries(files)) await fs.writeFile(path.join(folder, file), content);
    execFileSync('python3', [path.join(__dirname, 'archive.py'), 'pack', folder]);
    // Publish both outputs together. A retry may reuse an identical delivery only.
    try { await fs.rename(temp, destination); }
    catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      const prior = path.join(destination, name);
      execFileSync('python3', [path.join(__dirname, 'archive.py'), 'check', prior], { stdio: 'inherit' });
      assert.equal(sha(await fs.readFile(prior + '.zip')), sha(await fs.readFile(folder + '.zip')),
        '目标目录已有不同候选，请指定新的输出目录');
    }
    console.log(path.join(destination, name + '.zip'));
  } finally { await fs.rm(temp, { recursive: true, force: true }); }
}
if (require.main === module) build(path.resolve(process.argv[2] || defaultOutput))
  .catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { name, defaultOutput, version: recipe.version };
