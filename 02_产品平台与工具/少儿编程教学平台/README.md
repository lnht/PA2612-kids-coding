# 少儿编程教学平台

## V1.4.9 · 家长端浅棕黄提醒

2026-12-20 已部署。采用设计系统 V1.0.10 第 2.1 节的[家长提醒配色](../平台基础框架/设计系统/家长端顶部提醒-V1.0.10.md)，保留 V1.4.8 的音乐特别关和全部宝典。[使用方法](../../01_wiki/开发者指南/孩子正在玩哪一关，怎样打开家长宝典-V1.4.9.md)

在本目录用 `python3 build/parent-notice.py 新输出目录 --release 1.4.9` 从另备的 V1.4.8 应用目录构建。用 `node tests/parent-handbook.cjs 新输出目录/PA2612-online-V1.4.9 --notice` 核对五种宽度、提醒配色、键盘和 61 个关卡入口。

## V1.4.6 · 家长宝典与正在学习提示

[家长使用方法](../../01_wiki/开发者指南/孩子正在玩哪一关，怎样打开家长宝典-V1.4.6.md) · [装配](build/parent-handbook.py) · [合成家庭测试](tests/parent-handbook.cjs) · [活动过期测试](tests/playing.cjs)

在本目录运行 `python3 build/parent-handbook.py 新输出目录`，需要另备 V1.4.5 在役应用目录和四份版本固定的宝典。使用 Node 26 和 Playwright，执行 `node tests/playing.cjs` 与 `node tests/parent-handbook.cjs 新输出目录/PA2612-online-V1.4.6`。可通过 PWAY 和 CHROME 指定模块与浏览器路径。在线版使用 HTTPS 和单进程，开启过程记录时显示活动提示。课程包与数据库结构不变。

**V1.4.3 家长说明** · [第 2 课《森林劲舞团》](../../01_wiki/课程设计/第2课森林劲舞团家长说明-V1.0.0.html) · [第 3 课《星光印刷坊》](../../01_wiki/课程设计/第3课星光印刷坊家长说明-V1.7.1.html)。可直接下载阅读。[增量构建](build/parent-guides.cjs)和[合成家庭测试](tests/parent-guides.cjs)使用 Node 26，需另备固定的 V1.4.1 应用目录，公开仓库未附该部署包。

[加入《森林劲舞团》的五课家庭学习站](../../04_官方课程工程/BP-I02-指挥跳舞/online/README-V0.7.1.md) · [逐关说明](../../01_wiki/课程设计/森林劲舞团课程设计-V0.7.1.md)

## 家庭学习测试版 V1.3.2

[家长指南](../../01_wiki/开发者指南/一个家长怎样带多个孩子学习-V1.3.2.md) · [本地运行](online/v1.3.2/README-V1.3.2.md)

本目录提供可直接运行的四课测试版，使用独立的空数据库。请只使用合成家庭。浏览器回归需安装 Node 26、Playwright 和 Chromium，可在本目录执行 `node tests/household.cjs online/v1.3.2`。测试会从仓库读取旧版离线课程。

## 四课装配候选 V0.6.0

[离线课程接入指南](../../01_wiki/开发者指南/离线课程接入指南-V0.1.0.md)

正式下载为 [V0.3.7 三课离线版](../../05_release/少儿编程平台_V0.3.7.zip?raw=true)。四课工程版增加《夜班邮局》两关，供测试接入和回退。准备 Python 3.9+、Node.js 和 npm。在仓库根目录执行以下命令，首次安装依赖需要联网。

```sh
npm ci --prefix '02_产品平台与工具/平台基础框架'
APP='02_产品平台与工具/少儿编程教学平台'
WORK=$(mktemp -d)
python3 '03_平台开发工程/src/v0.6.0/prepare.py' "$WORK/input"
python3 "$APP/build/assemble.py" "$WORK/input/catalog.json" "$APP/dist/V0.6.0"
```

打开 `dist/V0.6.0/少儿编程教学平台/index.html`。同级 ZIP 可以复制到其他目录解压使用。完整输出目录和装配历史供下一轮升级检查使用。

构建输入由官方课程成品、独立课程成品和锁定清单组成。[装配器](build/assemble.py)按目录清单生成首页与 ZIP。用此前完整输出作为 --previous 可以校验旧入口和存档约定。复现回归见[任务 E 验证记录](../../03_平台开发工程/docs/v0.6.0/课程装配与插拔验证-V0.6.0.md)。

## 复现三课基线 V0.4.1

从项目根目录运行以下命令。本机构建需要 Node.js、npm 和 Python 3；浏览器回归使用本机 Chrome，可用 CHROME_BIN 指定路径。首次安装依赖需要获取锁定的软件包。离线使用从解压后的 index.html 开始。

```sh
npm ci --prefix '02_产品平台与工具/平台基础框架'
node '02_产品平台与工具/少儿编程教学平台/build/offline.cjs'
node '02_产品平台与工具/少儿编程教学平台/tests/offline.cjs'
```

构建和回归可选传入同一个输出目录。默认交付到 `dist/V0.4.1/`；目录内含平台文件夹及同名 ZIP。任务 C 使用工程候选标识 V0.4.1。重复构建遇到不同产物时须选择新的输出目录。

| 包内入口 | 输入来源 |
|---|---|
| index.html | [三课历史首页](../../03_平台开发工程/src/v0.4.1/三课首页.html)，随包带 manifest 与图标 |
| U1-1.html | [V0.3.7 已发行兼容文件](../../05_release/少儿编程平台_V0.3.7/U1-1.html)，构建时检查固定摘要 |
| U1-2.html | [厨房课程工程](../../04_官方课程工程/U1-02-机器人厨房/build.js)；复用 [G1 装配](../../03_平台开发工程/src/v0.4.0/build-candidate.cjs)，在临时源码副本接入第四关固定任务和图 |
| U1-3.html | [兵团课程工程](../../04_官方课程工程/U1-03-玩具兵团/build.js)，启用平台模式 |
| design-system.html | [组件样板源码](../平台基础框架/设计系统/design-system-preview.js)，构建时内联素材；Blockly 许可随包 |

[版本输入](../../03_平台开发工程/src/v0.4.1/candidate.cjs) · [本轮验证记录](../../03_平台开发工程/docs/v0.4.1/教学平台构建与验证-V0.4.1.md) · [V0.1.4 框架构建与回归](../../03_平台开发工程/docs/v0.1.4/舞台状态区收口与验证记录-V0.1.4.md) · [正式发行](../../05_release/) · [变更记录](CHANGELOG.md)

单课开发从课程工程进入。厨房可执行 npm run dev；单课测试和平台整包测试分别验证课程开发模式与家庭使用的离线入口。
