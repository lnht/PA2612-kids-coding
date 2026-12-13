# 课程框架

从[公共导出](../index.js)查接口。要调整一门课的场景和规则，先打开该课的组装入口，定位它传给框架的参数。

| 关注点 | 源码与职责 |
|---|---|
| 单角色接入 | [single-role.js](single-role.js) 的 `mountSingleRoleCourse` 组装关卡、世界和界面。[最小调用](../接入样板/机器人快递站/src/app.js) |
| 顶栏、选关和弹窗 | [lesson-shell.js](lesson-shell.js) 提供 `renderLessonTopbar`、`openLessonPicker` 和通关弹窗。 |
| 任务与编程布局 | [green-course.js](green-course.js) 提供 `renderGreenTask`、`createGreenEditor` 和舞台状态展示。样式见 [green-course.css](green-course.css)。 |
| 参考程序与反馈 | [program-reference.js](program-reference.js) 处理参考程序。[feedback.js](feedback.js) 提供单步、错误和交互反馈。 |
| 存档 | [storage.js](storage.js) 的 `openCourseStorage` 处理读写。课程维护存档键和历史数据转换。 |

## 尺寸变量

在 [tokens.css](../设计系统/tokens.css) 查触控区、圆角、紧凑标题与泳道标签的实际值。检查可见尺寸和触控范围时，对照[现行设计系统](../设计系统/README.md)。[图标与素材](../公共素材/README.md)
