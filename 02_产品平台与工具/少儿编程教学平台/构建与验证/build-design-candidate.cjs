// 平台框架 V0.1.4 命令入口。
const candidate = require('../../../03_平台开发工程/src/v0.1.4/build-design-candidate.cjs');
if (require.main === module) candidate.build().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = candidate;
