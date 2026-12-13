const path = require('node:path');
const { buildKitchenWithAcceptedTask } = require('../v0.4.0/build-candidate.cjs');
const { buildHtml } = require('../../../04_官方课程工程/U1-03-玩具兵团/build.js');

module.exports = {
  version: 'V0.4.1',
  car: path.resolve(__dirname, '../../../05_release/少儿编程平台_V0.3.7/U1-1.html'),
  carSha256: '0cb2c7ebb1d7b029e4b497406412c2b791f4fbf319c049f214a26b987f7cb016',
  kitchen: buildKitchenWithAcceptedTask,
  brigade: () => buildHtml({ platform: true }),
  notes: '第一课沿用 V0.3.7 的兼容文件。第二课从课程工程构建，第四关采用 G1 固定输入。第三课从课程工程构建。解压后打开 index.html，组件样板可由首页进入。',
};
