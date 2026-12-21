# 课程框架

从[公共导出](../index.js)查接口。要调整一门课的场景和规则，先打开该课的组装入口，定位它传给框架的参数。

| 关注点 | 源码与职责 |
|---|---|
| 新课统一关卡地图 | [course-map.js](course-map.js) 的 `mountMappedCourse`、`orderCourseLevels` 和 `renderCourseMap`，见下方接入说明。 |
| 单角色接入 | [single-role.js](single-role.js) 的 `mountSingleRoleCourse` 组装关卡、世界和界面。[最小调用](../接入样板/机器人快递站/src/app.js) |
| 顶栏、选关和弹窗 | [lesson-shell.js](lesson-shell.js) 提供 `renderLessonTopbar`、`openLessonPicker` 和通关弹窗。 |
| 任务与编程布局 | [green-course.js](green-course.js) 提供 `renderGreenTask`、`createGreenEditor` 和舞台状态展示。样式见 [green-course.css](green-course.css)。 |
| 参考程序与反馈 | [program-reference.js](program-reference.js) 处理参考程序。[feedback.js](feedback.js) 提供单步、错误和交互反馈。 |
| 存档 | [storage.js](storage.js) 的 `openCourseStorage` 处理读写。课程维护存档键和历史数据转换。 |

## 尺寸变量

在 [tokens.css](../设计系统/tokens.css) 查触控区、圆角、紧凑标题与泳道标签的实际值。检查可见尺寸和触控范围时，对照[现行设计系统](../设计系统/README.md)。[图标与素材](../公共素材/README.md)

## 统一关卡地图与顶栏

[设计系统第 3.1 节](../设计系统/README.md) · 星光印刷坊接入 · [跨主题检查](../构建与验证/test-course-map.cjs)

新单角色课程从 `课程框架/course-map.js` 导入 `mountMappedCourse`。保留原单角色注册参数和进度键。地图三项内容在同一工程中从代表关沿用至正式课。

```js
mountMappedCourse({
  ...registration, // 既有课程身份、角色、积木定义、存储和世界
  brandWordmark, // 整课共享的离线 Logo
  courseMap: { story, image, alt, caption }, // C04 故事与可选副题，C09 离线图像地址与替代说明
  levels, // C07 原有可执行关表
});
```

每关有稳定的 `id`、`title`、`stars`（1 至 3）和 `group`（teach、main、challenge）。可选 `focus` 表示关卡提示，`mapIcon` 表示图标。类内按登记顺序。若显式传 `groupIndex` 或 `index`，必须与从 1 起的类内或全课序号一致。非法注册需核对原关。整课必有教学和正式关，少量代表关可以只覆盖一类。缺图或缺替代说明会警告并回退，正式交付前应补齐。需要整幅全景时在 courseMap 里设 `panorama: true`。单角色宿主在顶层接收 `homeHref`，平台模式下默认指向同目录 index.html，嵌套目录由装配方传入相对路径。自有宿主把首页路径传给 `renderLessonTopbar` 的 `platformHref`。地图组件不再单独提供首页按钮和顶部分类计数条。

自有运行框架先用 `orderCourseLevels(levels)` 得到关表，沿用该表处理选关器、编号与下一关。显示地图时调用 `renderCourseMap(container, { title, levels, courseMap, stars })`，其中容器为共享页面的 mapPage，`stars(id)` 从当前进度读数。现行单角色宿主每次通关取得本关全部星，未通过为零。主线提示只反映已登记教学关、正式关的通关，不能推断教学达标。多角色整课接入仍需单独验证。
