const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const {verifyPlatform} = require('./verify-platform.cjs');
const {checkCourseActions} = require('./offline.cjs');

async function main() {
  const folder = path.join(path.resolve(process.argv[2]), '少儿编程教学平台');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'course-e-'));
  try {
    await verifyPlatform(folder, 'E-v1.0.3', checkCourseActions);
    execFileSync('python3', ['-m', 'zipfile', '-e', folder + '.zip', tmp]);
    const html = path.join(tmp, path.basename(folder), 'courses/night-post/night-post.html');
    execFileSync(process.execPath, [
      path.resolve(__dirname, '../../../03_平台开发工程/src/v1.0.2/test-night-post.cjs'),
      path.resolve(__dirname, '../../平台基础框架'), html,
    ], {stdio:'inherit'});
  } finally {
    await fs.rm(tmp, {recursive:true,force:true});
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
