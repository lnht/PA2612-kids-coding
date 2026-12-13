// 平台框架 V0.1.4 验收入口。
const { output, version } = require('./build-design-candidate.cjs');
const { verifyPlatform } = require('../tests/verify-platform.cjs');
verifyPlatform(output, version).catch(error => { console.error(error); process.exitCode = 1; });
