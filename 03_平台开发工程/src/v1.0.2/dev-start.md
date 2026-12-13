# 少儿编程平台开发 Skill · 快速开始

用支持本地 Skill 的工具加载本目录的 SKILL.md。准备 Python 3.9+、满足锁定依赖要求的 Node.js（建议 26，本次用 v26.13.1）、npm 与本机 Chrome。非默认位置用 CHROME_BIN 指定 Chrome 可执行文件。模型服务由宿主提供。在解压目录运行：

```sh
python3 check.py
python3 check.py --examples
FW="resources/02_产品平台与工具/平台基础框架"
npm ci --prefix "$FW" --no-audit --no-fund
node "$FW/接入样板/机器人快递站/build.cjs"
node "$FW/接入样板/机器人快递站/test.cjs"
```

首次 npm 安装允许联网。之后可断网构建，浏览器直接打开样板下的 dist/parcel.html，从课程地图进入。依赖版本见 package-lock.json。分发 HTML 时附带包内 licenses/Blockly/LICENSE。

接手新的内容包时，先运行 `python3 check.py --course /路径/内容包`。请创作者给出已定稿关位或工程试验授权。可以这样调用：“按这份内容包和授权关位，基于快递站做出我的离线课程，实际验证两种合法解和失败例。”

在框架的“接入样板”目录内将机器人快递站复制为新的同级课程工程，保留原样板与相对导入。修改 src/app.js 的课程 ID、标题，src/levels.js 的关位、任务文字、积木及奖励，src/world.js 的动作语义和判定，以及 build.cjs 的标题和输出名。沿用包内素材或加入内容包授权的资源。构建后从地图进入目标关，核对任务、参考解、替代解、失败、修正重试、刷新与重复计奖。对已有课的改动另需该课源码和稳定注册信息。多角色及三课整包装配属于对应项目的接入工作。

[交接规范](resources/02_产品平台与工具/内容设计工具/设计规范与模板/课程内容设计规范-V0.14.0.md) · [单角色入口](resources/02_产品平台与工具/平台基础框架/课程框架/single-role.js) · [设计系统](resources/02_产品平台与工具/平台基础框架/设计系统/PA2612少儿编程平台设计系统-V1.0.2.md)
