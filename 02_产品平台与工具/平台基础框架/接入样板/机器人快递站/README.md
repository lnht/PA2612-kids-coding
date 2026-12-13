# 机器人快递站

两关共用一个快递世界。比较 [levels.js](src/levels.js) 中的 `next-door` 和 `far-desk`，可以看到如何改变目的地、开放积木和星数。动作、初态、送达判定和绘制在 [world.js](src/world.js)，装配和积木注册在 [app.js](src/app.js)，外观在 [stage.css](src/stage.css)。

安装框架依赖后，在本目录运行 `node build.cjs`，打开 `dist/parcel.html`。运行 `node test.cjs` 验证从地图到通关及刷新恢复的路径。[完整环境准备和操作步骤](../../../../01_wiki/开发者指南/快速开始-V0.1.0.md)
