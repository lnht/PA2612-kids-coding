/* G1 V0.1.0：用已接受的厨房试填包重装 l04，输出到独立的本地平台候选。 */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { buildHtml } = require('../../../04_官方课程工程/U1-02-机器人厨房/build.js');

const root = path.resolve(__dirname, '../../..');
const course = path.join(root, '04_官方课程工程/U1-02-机器人厨房');
const platform = path.join(root, '02_产品平台与工具');
const dist = path.join(platform, '少儿编程教学平台/dist');
const base = path.join(dist, '少儿编程平台_V0.4.0-rc.10');
const destination = path.join(dist, 'G1-课程开发试点-V0.1.0');
const pack = path.join(root, '_archived/官方课程工程/U1-02-机器人厨房/G1固定输入/机器人厨房-课程设计内容包试填-V0.1.0.md');
const sha = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');

async function taskInput() {
  const text = await fs.readFile(pack, 'utf8');
  assert.equal(sha(text), 'f7d9604523a7f0f592be1099f1da71278577f6758cc76e95c80917c9934987e1',
    '本试点固定接受的 V0.1.0 快照，请先核对内容变更');
  const section = text.split('## 第 4 关 · 西红柿炒蛋 · l04\n')[1].split('\n## ')[0];
  const brief = section.match(/(请用两段“重复到”[^。]+。)(先把蛋炒到金黄[^。]+。)/u);
  const question = section.match(/\*\*想一想\*\*：([^\n]+)/u);
  const reference = section.match(/<summary>完整参考解与流程图<\/summary>\s*([^\n]+)/u);
  const diagram = section.match(/!\[完整参考流程图 · l04\]\(([^)]+)\)/u);
  assert.ok(brief && question && reference && diagram, '试填包的任务、问题、参考过程及图须齐备');
  return { goal: brief[1], sequence: brief[2], question: question[1],
    steps: reference[1].split('。').filter(Boolean).map(step => step + '。'),
    svg: (await fs.readFile(path.resolve(path.dirname(pack), diagram[1]))).toString('base64') };
}

// 与平台打包工具一样使用 Python 标准库；按名称排序并固定时间戳以便复核。
async function archiveCandidate() {
  const tempZip = destination + '.pending-' + process.pid + '.zip';
  const archive = destination + '.zip';
  const pack = [
    'import sys, zipfile',
    'from pathlib import Path',
    'root = Path(sys.argv[1])',
    'with zipfile.ZipFile(sys.argv[2], "w") as z:',
    '    for file in sorted(p for p in root.rglob("*") if p.is_file()):',
    '        member = zipfile.ZipInfo((Path(root.name) / file.relative_to(root)).as_posix())',
    '        z.writestr(member, file.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)',
  ].join('\n');
  try {
    execFileSync('python3', ['-c', pack, destination, tempZip]);
    const digest = sha(await fs.readFile(tempZip));
    try { await fs.link(tempZip, archive); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      assert.equal(sha(await fs.readFile(archive)), digest, '已有 ZIP 不同，保留原件');
    }
    return digest;
  } finally { await fs.rm(tempZip, { force: true }); }
}

async function buildKitchenWithAcceptedTask(onPrepared) {
  const task = await taskInput();
  const work = await fs.mkdtemp(path.join(os.tmpdir(), 'pa2612-l04-'));
  try {
    const src = path.join(work, '04_官方课程工程', path.basename(course), 'src');
    await fs.cp(path.join(course, 'src'), src, { recursive: true });
    await fs.symlink(platform, path.join(work, '02_产品平台与工具'), 'dir');
    // 只在构建暂存区替换课程接入点，原课的世界、判定、存档和其余十七关按原接口复用。
    await fs.rename(path.join(src, 'kitchen-task.js'), path.join(src, 'original-kitchen-task.js'));
    await fs.writeFile(path.join(src, 'accepted-l04.json'), JSON.stringify(task));
    await fs.writeFile(path.join(src, 'kitchen-task.js'), `import { kitchenTask as original } from './original-kitchen-task.js';
import input from './accepted-l04.json';
export function kitchenTask(level) {
  const task = original(level);
  if (level.id !== 'l04') return task;
  return { ...task, goal: input.goal, requirements: [input.sequence],
    classroom: { ...task.classroom, question: input.question }, reference: input.steps,
    diagram: () => '<figure><img style="max-width:100%;height:auto" alt="西红柿炒蛋完整参考流程图" src="data:image/svg+xml;base64,' + input.svg + '"></figure>' };
}
`);
    if (onPrepared) onPrepared();
    return await buildHtml({ platform: true, entryPoint: path.join(src, 'app.js') });
  } finally { await fs.rm(work, { recursive: true, force: true }); }
}

async function buildCandidate() {
  const started = performance.now();
  let assembled;
  const html = await buildKitchenWithAcceptedTask(() => { assembled = performance.now(); });
  const digest = sha(html);
  const stage = await fs.mkdtemp(path.join(path.dirname(destination), '.g1-build-'));
  try {
    // 平台壳及其原有依赖原样继承；本次只装配第二课，测试入口限定第二、三课。
    await fs.cp(base, stage, { recursive: true });
    await fs.writeFile(path.join(stage, 'U1-2.html'), html);
    await fs.writeFile(path.join(stage, '候选说明.md'), '# G1 课程开发试点 V0.1.0\n\n本地验收候选。平台入口沿用 V0.4.0-rc.10，第二课第四关的任务、参考过程、流程图取自维护者已接受的厨房试填包 V0.1.0。\n');
    try { await fs.rename(stage, destination); }
    catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      for (const file of await fs.readdir(stage, { recursive: true })) {
        if (!(await fs.stat(path.join(stage, file))).isFile()) continue;
        assert.equal(sha(await fs.readFile(path.join(destination, file))), sha(await fs.readFile(path.join(stage, file))), '已有候选不同，保留原件：' + file);
      }
    }
  } finally { await fs.rm(stage, { recursive: true, force: true }); }
  const zipSha256 = await archiveCandidate();
  console.log(JSON.stringify({ candidate: destination, kitchenSha256: digest, zipSha256,
    prepareMs: Math.round(assembled - started), buildAndPackageMs: Math.round(performance.now() - assembled) }));
}

if (require.main === module) buildCandidate().catch(error => { console.error(error); process.exitCode = 1; });

module.exports = { buildKitchenWithAcceptedTask };
