# 积木引擎

- [blocks.js](blocks.js) 和 [presets.js](presets.js) 负责积木注册与通用控制结构。课程入口提供专属动作和允许使用的积木。
- [editor.js](editor.js) 提供 `createProgramWorkspace` 与 `createProgramPreview`。分类适配见 [categories.js](categories.js)，积木显示配置见 [program-display.js](program-display.js)。
- [engine.js](engine.js) 负责读取程序、编译及推进执行，课程提供动作和条件回调。
- [events.js](events.js) 的 `createEventRunner` 用于多角色协作。排查重复触发时，对照一次运行中的发送、接收与实际执行次序。[第三课接入](../../../04_官方课程工程/U1-03-玩具兵团/src/app.js)

改动公共接口时检查[框架导出](../index.js)，并从课程入口验证保存、重载、单步和连续运行。
