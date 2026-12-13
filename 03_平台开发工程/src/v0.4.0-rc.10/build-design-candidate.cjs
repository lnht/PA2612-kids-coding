const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { buildGreenLessonHtml } = require('../../../02_产品平台与工具/平台基础框架/构建与验证/build.cjs');
const { buildHtml: kitchen } = require('../../../04_官方课程工程/U1-02-机器人厨房/build.js');
const { buildHtml: brigade } = require('../../../04_官方课程工程/U1-03-玩具兵团/build.js');

const version = 'V0.4.0-rc.10';
const platform = path.resolve(__dirname, '../../../02_产品平台与工具/少儿编程教学平台');
const src = path.join(platform, 'src');
const baseline = path.resolve(platform, '../../_archived/release/少儿编程教学平台/V0.3.6/少儿编程平台_V0.3.6');
const toolkit = path.resolve(platform, '../平台基础框架');
const dist = path.join(platform, 'dist');
const name = '少儿编程平台_' + version;
const output = path.join(dist, name);
const staticFiles = ['U1-1.html', 'favicon.svg', 'manifest.json', 'licenses/Blockly/LICENSE'];
const generated = ['index.html', 'U1-2.html', 'U1-3.html', 'design-system.html', '候选说明.md'];

async function build() {
  const [kitchenHtml, brigadeHtml, previewHtml, baseIndex] = await Promise.all([
    kitchen({ platform: true }), brigade({ platform: true }),
    buildGreenLessonHtml({ entryPoint: path.join(toolkit, '设计系统/design-system-preview.js'), title: 'PA2612 组件样板' }),
    fs.readFile(path.join(__dirname, '../v1.0.1/三课首页.html'), 'utf8'),
  ]);
  if (!baseIndex.includes('__PLATFORM_VERSION__') || !baseIndex.includes('<!--CANDIDATE_LINK-->')) {
    throw new Error('平台首页缺少构建标记');
  }
  const index = baseIndex.replaceAll('__PLATFORM_VERSION__', version).replace(
    '<!--CANDIDATE_LINK-->',
    ' · 本地验证候选 · <a href="design-system.html">组件样板</a>',
  );
  await fs.mkdir(path.join(output, 'licenses', 'Blockly'), { recursive: true });
  const files = {
    'index.html': index, 'U1-2.html': kitchenHtml, 'U1-3.html': brigadeHtml, 'design-system.html': previewHtml,
    '候选说明.md': [
      '# PA2612 少儿编程平台 ' + version + ' 本地验证候选', '',
      '解压后打开 index.html。首页包含三课和离线组件样板。', '',
      '第一课沿用 V0.3.6 文件。第二、三课试用共享布局、密度、积木尺寸及统一反馈。第三课训练关提供可选广播引导及家长提示。', '',
      '普通动作和「任务说明」圆角 12px，积木分类圆角 8px，页签保留胶囊形，圆形图标按钮保留圆形。', '',
      '积木分类装得下用一行，装不下按原顺序排两行，首行与角色标签对齐。两行仍装不下时，只在分类区横向浏览。分类可见面 36px 高，触控区至少 44×44px。', '',
      '多泳道使用底部横向滚动条与左右逐泳道按钮。宽度足够时按钮禁用，单泳道隐藏横向控制。角色标题统一由角色图标和文字组成。左侧积木栏独立延伸到底边，右侧运行区以金色细线分隔。', '',
      '从第三课 [正式第 8 关「决战总旗台」](U1-3.html#final-flag/code) 查看舞台与运行结果。横屏舞台按内容收高，把余下空间给运行结果。长日志在结果区域内滚动。第二、三课均已逐关配置编程布局、页面密度与积木档位。', '',
      '从第三课 [正式第 2 关「攻破双岗」](U1-3.html#two-orders/code) 和 [正式第 6 关「攻克山脊」](U1-3.html#summit/code) 对照舞台状态栏。只展示关键资源、必用积木或硬上限，以及舞台画面难以确认的必达进度。使用彩色图标与「状态名称：值」，居中贴近舞台，状态区无背景。', '',
      '积木改用大 1.00×、中 0.88×、小 0.80× 三档。旧标准和旧大统一使用新大档，旧紧凑迁到新中档。小档可在 [离线组件样板](design-system.html) 切换试用。', '',
      '本轮统一用平台主绿色突出舞台状态的实时值、回报编号与操作提示，单位、固定上限和说明沿用默认文字色。iPad 真机和试课暂缓。', '',
      'Blockly 许可随包提供。候选用于本地验证。', '',
    ].join('\n'),
  };
  await Promise.all([
    fs.copyFile(path.join(baseline, 'U1-1.html'), path.join(output, 'U1-1.html')),
    fs.copyFile(path.join(toolkit, 'node_modules/blockly/LICENSE'), path.join(output, 'licenses/Blockly/LICENSE')),
    ...['favicon.svg', 'manifest.json'].map((file) => fs.copyFile(path.join(src, file), path.join(output, file))),
    ...Object.entries(files).map(([file, data]) => fs.writeFile(path.join(output, file), data)),
  ]);
  const zip = output + '.zip';
  const tempZip = output + '.pending-' + process.pid + '.zip';
  try {
    // Python's ZIP writer marks Unicode names for readers on every platform.
    const pack = [
      'import sys, zipfile',
      'with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as archive:',
      '    for member in sys.argv[2:]: archive.write(member, member)',
    ].join('\n');
    execFileSync('python3', ['-c', pack, tempZip, ...[...staticFiles, ...generated].map((file) => name + '/' + file)], { cwd: dist });
    await fs.rename(tempZip, zip);
  } finally {
    await fs.rm(tempZip, { force: true });
  }
  console.log(output);
  console.log(zip);
}

if (require.main === module) build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
module.exports = { build, output, version };
