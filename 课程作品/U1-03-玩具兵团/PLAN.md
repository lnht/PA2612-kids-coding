# U1-03 玩具兵团

现行构建与测试入口见 [本课 README](README.md)。目录迁移、共享组件与整包验证见 [V0.4.0-rc.8 目录迁移验证记录](../../教学平台/平台应用/版本记录/目录迁移验证记录-V0.4.0-rc.8.md)。

## V0.4.0-rc.7 积木档位迁移

「峡谷接力」「攻克山脊」「决战总旗台」采用中档 0.88×，其余各关采用大档 1.00×。表内 rc.3 档名用于追溯原始选档，小档可在离线组件样板试用。

## V0.4.0-rc.3 编程页逐关选档

| 关卡 | 布局／页面密度／积木 | 依据 |
| --- | --- | --- |
| 架桥抢渡 | 舞台优先／舒适／大 | 用棋盘理解架桥和首次广播。 |
| 两岸出击 | 均衡／舒适／标准 | 对照两岸行动和广播，训练脚本较短。 |
| 雷达突击 | 编程优先／紧凑／标准 | 三条泳道同时查看探测点、接收、打击和反馈。给含雷达条件的旧程序留足宽度。 |
| 双路破阵 | 编程优先／紧凑／标准 | 多角色并行发令、接令，脚本需要并排对照。 |
| 攻破双岗 | 均衡／紧凑／标准 | 同时核对两处岗哨和两套广播。 |
| 突破台阶坡 | 均衡／舒适／标准 | 观察棋盘高度和短循环，保留重复次数的可读性。 |
| 冲出窄口 | 编程优先／紧凑／标准 | 需要对照条件循环、出谷动作与广播时机。 |
| 峡谷接力 | 编程优先／紧凑／紧凑 | 两条长程序中需交叉核对分支与回报。 |
| 攻克山脊 | 编程优先／紧凑／紧凑 | 四泳道、侦察和回报需要并看。 |
| 环丘攻坚 | 编程优先／紧凑／标准 | 保留分支、侦察结果和导弹目标的阅读及参数操作空间。 |
| 决战总旗台 | 编程优先／紧凑／紧凑 | 四泳道共有多轮指令、循环、角色回报和攻击条件。 |

## 2026-12-07 任务内容铺开与平台接入

- 3 个训练关和 8 个正式关全部采用任务说明、小课堂及图文参考解法。训练营和边境各有首关图文故事卡。已按重排后的地图修订关后剧情，主角为霍克。参考解法读取关卡脚本，《双路破阵》另展示士兵处理南路的合法程序。
- `node build.js && node test.js` 已通过。两课共 29 关逐关核对本地真实入口、断网任务页、首关故事卡和可展开的图文解法。独立复核核对通关脚本与流程图。iPad 真机和儿童试读待验收。

## 2026-12-07 任务页视觉框架

- 按确认的森林绿方案将本课 11 关接入共享任务框架。宽度从 600 像素起使用 4:6 双栏、固定标题栏和各自可滚动的正文区，窄屏单列。原有棋盘预览和任务帮助保留。峡谷棋盘在低高度视口可随左栏单独滚动。
- 断网 Chromium 中已分别实拖两课样页在 1280、1024、625 像素宽视口的右栏滚动条，左栏、棋盘／插图、按钮与标题栏位置均不变。390、320 像素宽的单列路径亦通过。iPad 真机待复验。

## 2026-12-07 任务页样页

- 基于 V0.3.3 制作「霍克和山顶的那面旗」地图故事卡和正式第 5 关《峡谷接力》任务样页。关卡任务明确两步的方向、广播的发送方、士兵出谷后的夺旗目标。编程页说明复用同一份内容。
- 参考解法默认收起，含三个脚本的文字步骤和内嵌 SVG 泳道图。图里用实线连动作，用虚线连广播与接收。
- `node build.js && node test.js` 通过，覆盖 11 关。离线候选另在 1280、1024、390 和 320 像素宽的 Chromium 视口核对地图、任务、流程图、编程入口和任务说明。
- 待维护者看样确认后，铺开其余任务页和阶段首关故事卡。真人试读和 iPad 真机验证待进行。

## 2026-12-07 正式关排序

- 项目维护者授权按现有关卡内容重排。按原关号为 1 → 2 → 4 → 5 → 6 → 7 → 3 → 8，台阶与峡谷三连关相邻。关号、地图位置和下一关入口同步。旧草稿和星星继续使用原关卡 ID，已获最高军衔按等级显示。
- 独立只读复核核对了顺序来源、地图折返路线与存档标识。本机浏览器实测「攻克山脊 → 环丘攻坚 → 决战总旗台」的过关跳转，原有大校军衔和两关星数正确保留。关后剧情预告仍沿用原文字。
- `node build.js` 与 `node test.js` 均通过，覆盖 11 关离线运行、地图点位、选关编号、下一关导航和旧档迁移。

## 2026-12-07 峡谷双关

- 项目维护者确认 1a。正式第 5 关用坦克主动探路，练习按条件结束循环和单向通知。第 6 关用士兵发令、坦克回报、士兵继续下令或夺旗，练习普通广播接力和条件分支。两关共用峡谷棋盘和已有积木。第 3 关与终关继续承载雷达分工。
- 旧第 6 关「突击双卡岗」退出选关。旧草稿备份，星星和军衔留在本机，第 6 关位奖励只计一次。当前会话负责实现与回归，独立复核采用只读方式，玩家试玩由项目维护者验收。
- 本机地图入口已验证两关单步与连续运行。四轮后坦克停在 A6，士兵在 B6 夺旗。早报、漏报、漏接、抢走和过早发令专项均通过。旧关链接返回地图，旧奖励仍计入总星数，新关完成后总星数不重复增加。

## 2026-12-07 冲出窄口初版记录

这段记录对应较早的三轮候选。现行方案见上面的「峡谷双关」。

- 项目维护者确认 1a。士兵在 5×6 的棋盘里指挥坦克逐段探路。每轮坦克向右、向上各一格，发出有效「安全」回报，士兵跟上后才发下一轮。士兵以 B4 出口为循环停止条件，坦克停在 A5，士兵去 A6 夺旗。
- 本关用普通广播、「重复到」和两个条件组织接力。士兵每轮发令后，用内层循环检查本轮有没有收到「安全」，收到才跟上。任务页的参考做法默认收起。旧草稿归档，既得星星保留。当前会话交付本地候选，由项目维护者试玩验收。
- 已从本机地图进入第 5 关，用单步与连续运行验证三轮回报、窄屏模块栏和出谷后的替代走法。专项覆盖漏接、漏报、早报、少走、跳过检查和把跟随动作移到其他脚本。独立只读复核核对了回报轮次与循环约束。已验证上一版试做草稿可归档，星星和军衔保留。
- 试玩反馈要求用棋盘区域表达峡谷。任务页和编程页用相同的青绿色斜纹标出六个峡谷格，去掉「出口」「停车」标牌。「已出峡谷」以角色当前所在格是否在标记范围外为准。浏览器实跑确认从 C4 到 B4 后条件才成立，三轮后可夺旗。独立只读复核确认两页与条件共用峡谷格配置，现有新版草稿可继续使用。

## 2026-12-06 环丘攻坚按雷达结果分工

- 项目维护者确认 1a。同一张棋盘提供三种隐藏敌情。参考程序由坦克探测和判断，遇到红坦就开炮，遇到飞机就发「请攻击?-1／?-2」，导弹车照编号接令。两条完成消息对应两个目标，双坦克可由坦克独自发齐。
- 新增开放「雷达探测结果」和「如果／否则」。任务页说明敌情范围、唯一导弹和按目标回报，完整参考做法仍默认收起。正式关 3 新草稿使用第 2 版，保留旧草稿、星星和军衔。当前会话实现、验证并安排只读复核，由项目维护者最终试玩验收。
- 本机地图入口实测同一程序连续运行三种敌情，双坦布置余一枚导弹。专项复测了错目标、错坐标、漏探测、直接开炮、提前或遗漏回报，以及合法的反向判断、倒序完成和自选首发。验证旧版草稿归档及 2 星保留。独立复核关注的事件传递、条件分支和弹药在实际浏览器中逐项核对。本机预览与离线文件 SHA-256 均为 `910b376f053cec6acecd7f424fb6d139281c9285de28877e0bc2b9de3c9f4e64`。
- `node build.js` 与 `node test.js` 通过，覆盖 11 关离线回归、星星、旧档及终关。真人试玩待记录。

## 2026-12-06 未知敌人卡片立体化

- 内置 ImageGen 以原卡版式和第三课现有的坦克、士兵、山丘素材为参考，生成奶油色圆角玩具卡、红色凸起问号和两种浮雕剪影。任务与编程棋盘换用 `src/assets/stage/mystery-card-plane-tank-3d.webp`。
- 从本机预览核对五个相关关卡的任务及编程棋盘，共 16 处卡面与角标。检查 24 像素和终关约 19 像素的原尺寸截图。独立只读复核确认编号和探测后的棋子渲染沿用原有路径。本机预览与离线文件 SHA-256 均为 `369546b81492d01f076482d488df2a9ac623119b1d6e9bef093557d658f8f67d`。
- `node build.js`、`node test.js` 通过，覆盖 11 关离线运行。

## 2026-12-06 未知敌人双剪影卡

- 内置 ImageGen 生成暖奶油色方卡、深棕问号及飞机／坦克剪影，打包为 `src/assets/stage/mystery-card-plane-tank.webp`。任务和编程棋盘共用该图，编号在网页中绘制，屏幕阅读器在探测前读出两种候选类型。
- Chromium 实测 1024 像素宽编程页卡片约 24×24 像素，数字角标宽约 9 像素。终关同视口的图案约宽 19 像素，角标随卡片减为约 7 像素。逐像素截图核对问号、机翼和炮管均在角标以外，试玩真机待记录。
- 「环丘攻坚」从地图复跑固定敌情，无条件判断积木的程序可以在探明两个目标后清敌夺旗。当前待探测目标依然只用既有雷达动作揭示。
- `node build.js`、`node test.js` 通过，覆盖五个含未知目标的关卡和探测前后编号。独立只读复核检查未知态数据、角标和第三关参考程序。本机预览与单文件 SHA-256 均为 `d9c86d1c315d3f1cdbe8c5011e2381e75c6938b5a63b704a71a8a812ba7c66c6`。

## 2026-12-06 环丘攻坚与突破台阶坡改版

- 正式 3 撤掉 C7 山丘，采用一套固定敌情。D5 探出飞机，B7 探出坦克，参考做法分别由导弹车和坦克处理。导弹沿用整课的统一规则。
- 正式 4 改为四级循环、明牌红坦和双角色接力。坦克的移动与重复积木最多 3 块，真实运行需用同一个循环经过四级台阶。任务页和编程页的任务说明使用 ImageGen 红色叹号标明上限。
- 两关保留关卡编号、星星与军衔。已按关卡版本记录留存旧草稿。当前会话实现与自测，pi 只读复核，由项目维护者最终试玩验收。
- 本机地图实测两关通关，正式 4 在单步和连跑入口均会拦截 8 块平铺写法。核对空循环、三级提前开炮、提前回报、四种视口的叹号和两关的旧草稿归档。离线文件和本机预览 SHA-256 均为 `d7a410dec73e4ab9c8f7f5a5b3b220244d78c04f33dfd79f246efb8278f83e0e`。
- `node build.js`、`node test.js` 通过。独立复核关注的移动计数、射击分工和终关兼容性，经正式 3 首发替代解、正式 4 上限专项和终关回归核实。

## 2026-12-06 雷达突击入门修订

- 基于本地 V0.3.0 后续候选，教学 3 的任务强调「未知敌人只有探测后才能打击」，同时说明导弹和坦克各能打哪些敌人。本关模块栏保留雷达动作，移除条件和分支选项。旧草稿仍可加载原有积木。
- 本机预览从地图进入，核对任务规则和可用积木。离线文件与本机预览 SHA-256 均为 `70400ed813266316b732aaa31d340fc6450e5e47166b4df8e3a4e05d271e3ab8`。
- `node build.js`、`node test.js` 通过。两种敌情的参考解、未探测直接打击的反馈、合法替代解、含原条件积木的草稿均经 Chromium 验证。pi / DeepSeek 独立复核后，通过任务页、编程页和旧草稿实测核对了关名、可用积木和旧草稿兼容。真人试玩待记录。
- 「环丘攻坚」仅离线走查拆除 C7 后的炮击路线，待敌情设计确认。未知敌人卡片当前交付出图提示词。

## 2026-12-06 任务消息与前两正式关分工

- 教学 2 的回报改成「坦克1任务完成」「坦克2任务完成」。正式 1 的两路回报改为「任务1完成」「任务2完成」。正式 2–8 使用编号的执行口令和完成回报，任务说明标明编号对应的分工。沿用各关现有的消息键。
- 「双路破阵」开放「士兵打击」。浏览器从正式关入口实测了双坦克解、士兵从 D6 向上打击 C6 再夺旗的解，以及原有「可以夺旗」草稿。新积木的选项已移除旧口令。
- 「攻破双岗」加上直通电台故障设定。任务和运行结果说明士兵必须中转。已验证正确串行通过、错误接收、提前发第二口令、坦克直接接报和直接派发第二口令。
- 教学 3 的学习目标和简化方案待讨论。离线文件与本机预览 SHA-256 均为 `a3ba5a6a3369327375c3236e89809228c5c16f0e0c6e2d3c7d5923ad3a8821c0`。

## 2026-12-06 分类按钮与正式前两关试玩反馈

- 程序模块分类统一用单排按钮。窄屏在模块栏内横向滚动，延续 36 px 可见高度、44 px 点击高度和 100 px 编程区顶部。共享组件目录已同步本轮要求。
- 「双路破阵」复现两辆坦克交换路线后两条回报被拒，以及合法夺旗后继续执行余下指令又被判负。修订后按对应路线是否清除守卫计入回报，合法夺旗立即结算。补测交换路线、过早回报、守卫存活时直接夺旗及夺旗后的余下指令。
- 「攻破双岗」在本关任务目标写明口令顺序，说明北路回报前发出的南路口令不会送达。从浏览器核对任务和实际拦截。
- 离线文件与本机预览 SHA-256 均为 `c5db9951b0618b793bc53640160d90203b87c4b51671b73835133d364df9dd82`。

## 2026-12-06 编程分类控件与角色标签对齐

- 在 791×859 视口复现分类按钮可见高度 44 px、角色标签 36 px。共享绿色框架统一可见高度为 36 px，分类按钮和原生下拉都与角色标签上下对齐。分类控件保留 44 px 点击高度，编程区顶部仍为 100 px。标准记录在[组件与图标目录](../../教学平台/课程开发套件/文档/组件与图标目录-V0.1.0.md#尺寸变量)。
- 浏览器核对第三课 11 关、窄屏下拉、点击边缘、焦点和缩放时保留选择，并从离线快递站验证同一规则。独立只读复核确认控件隐藏状态和装饰边框同步。
- 离线文件与本机预览 SHA-256 均为 `1143eb0b41e9b4502a8cd18a0076d8514cc2a0cb8df2f4c7eedcf7f68c4031ca`。

## 2026-12-06 雷达积木分类

- 「呼叫雷达探测」移到蓝色「动作」，「雷达探测结果」继续在紫色「条件」。沿用原积木标识和执行方式。
- 浏览器核对开放雷达的六关，实测从「动作」拖入雷达积木并揭示问号格。独立只读复核和 11 关离线回归通过。离线文件与本机预览 SHA-256 均为 `7015085b7130bc58abdb1d6f09f65b7e0820d321d1e613e7f8070c19a4fcb43d`。

## 2026-12-06 双消息接收与架桥抢渡

- 项目维护者选择上一轮提案的 1a、2a。教学 2 首次演示双消息积木，正式 1、3、6、7、8 的参考做法使用它，保留仍合法的单消息程序。教学 1 在 C7 增加明牌红方坦克，继续在 C8 夺旗。
- 交付第三课本地单文件候选。当前会话实施并验证，安排独立只读复核，由项目维护者真人试玩和验收。平台版本发布另行授权。
- 第三课 11 关和全部敌情通过浏览器回归。教学 2 补测缺一条、提前回报、重复同一条、选择同名、旧解与重跑。正式 7、8 验证两个到达顺序，正式 7 的旧双接收方案仍能通关。第二课和快递站兼容回归通过。
- 已从本机地图实测新积木拖入、第二个消息下拉框改选和刷新恢复，查看了教学 1 的旗台和 C7 红坦、教学 2 演练及正式 7 等回报的画面。独立只读复核后，积木下拉用本关广播选项并把回报排在前面。回报校验和旧草稿归属均有浏览器验证。
- 离线文件与本机预览 SHA-256 均为 `9c30a13ba26fb74e78988feb16ab7f12f6a5b0480321844530dfb8ec0e2caf3f`。待项目维护者试玩接受，iPad 真机及儿童试课待记录。

## 2026-12-05 课程套件迁移候选

第三课改从公共套件加载编辑、执行、页面外壳和编程区样式。11 关及现有草稿和星星通过离线回归。 见[套件迁移与验证记录](../../教学平台/课程开发套件/文档/迁移与验证记录-V0.1.0.md)。

## 2026-12-05 编程区顶部尺寸与分类

- 按项目维护者选择的 1a 实施。默认字号下，标题行 52 CSS 像素，分类与泳道行 48 像素。任务说明按钮实测 95×44 像素，模块栏开合按钮保留 32 像素的可见外框和 44×44 像素点击区域。泳道标签高 36 像素，字号不随屏幕持续放大。
- 分类按钮在左侧模块栏内单排显示。空间不足时，用原生选择器显示当前分类并提供全部选项。来回缩放、收起再展开时，同步选中的分类和 Blockly 中的模块。分类控件宽度以模块栏和实际泳道起点共同约束。
- Chromium 在 390×844、1024×768 和 1676×829 验证 11 关顶部均为 100 像素，分类控件宽高均至少 44 像素并留在模块栏内。终关由 1676 像素缩到 981 像素，原越界场景已复测。另核对分类切换与键盘焦点、模块栏开合、任务说明和实际积木拖拽。终关在 1024、1280、1676 像素宽的标题与分类区分别减少约 4、17、45 像素。
- pi / DeepSeek 对首次布局的宽度检查提出意见，已补飞出区宽度未就绪时的回退值，以及控件最小点击宽度断言。最终 `node build.js` 与 `node test.js` 通过。本机预览与离线文件 SHA-256 均为 `94ead4f547c866faf6694557575e0bec34542b746035664500b4516b1752af99`。iPad 真机与用户接受待记录。

## 2026-12-05 编程页运行按钮尺寸与窄屏排布

- 项目维护者选定 1a。第三课 11 关沿用同一组运行按钮尺寸。重置与执行一步最小高度 44 CSS 像素，字号分别为 14、16 像素。默认字号下，运行全部／暂停／继续保持 124×53 像素，图标为 16 像素。
- 650 像素及以下时，操作栏跟随可见页面宽度。四泳道画布横向滚动时，重置、执行一步和运行按钮仍可点。变更限于第三课样式和回归脚本。
- 浏览器测量覆盖 320、390、650、651、1024、1280 和 1676 像素宽。窄屏从地图进入终关，在横向滚动后验证取消及确认重置、单步、运行、暂停与继续按钮位置，并核对重置后保留「开始」。另实测 390、651、1024、1280、1676 像素宽的终关运行及暂停状态，按钮位置一致。
- `node build.js` 和全课回归通过。独立只读复核由 pi / deepseek-flash 完成，提出的状态文字可能推移按钮已用上述视口复测。离线文件与本机预览 SHA-256 均为 `136a19ea8bb75f209441a0d07647eb25c5696fd3dbe2e3a34026284d77fe43c3`。待真人试玩和接受，本轮未使用 iPad 真机。

## 2026-12-05 决战总旗台难度提升

- 正式第 8 关扩大为 6×9 棋盘，加入一条河、单桥、丘陵台阶、五个红方目标，沿用现有四个角色。南坡红坦和飞机在两个布置中交换位置，导弹车只有一枚导弹。
- 士兵架桥通知两辆坦克。坦克1在两处标记台阶实际使用循环再回报。南路用雷达条件选择地面行动和导弹落点，收到支援回执再报畅通。导弹车听齐两路后放行，士兵清除旗台最后一名守卫。通关只考查当前布置。
- 本关旧草稿自动留在历史备份中，已经获得的星星和军衔继续使用原有记录。任务说明逐条列出本关需要的循环、条件和回报。
- 全课回归通过。终关两种敌情分别复测北路先回报、南路先回报，并验证省略循环、跳过雷达条件及提前放行时的反馈。连续运行实测发出六次广播、正确支援、夺旗和授衔。1024×768 编程页同屏显示 54 格棋盘和四条角色泳道。

## 2026-12-05 第三课顶栏等高

- 地图、任务与编程页共用 60 CSS 像素顶栏。Logo 保持比例，关卡和阶段入口、星数及学员入口排成一行。320 像素窄屏使用短关号，军衔可在地图页查看。
- 浏览器实测 1676、1024、625、450、390 和 320 像素宽的任务与编程页。复核 1024 像素宽的编程页以及 320 像素宽选关弹窗返回地图。地图尺寸与卡片规则沿用上一轮。
- 第三课全量回归通过，离线文件与本机预览字节一致。

## 2026-12-05 总地图宽屏修订

- 以用户截图对应的 1676×829 窗口复现问题。原图为 1536×1024，先前背景强制填充为 1676×733。同一张正式关卡片在 1024×768 与 1676×829 间从约 184 像素增宽至 295 像素。
- 总地图页使用 64 像素顶栏，Logo 保持原比例。山图在独立的 3:2 容器内居中，宽屏保留左右留白。横屏正式关卡为 184×94 CSS 像素，训练关为 176×88 CSS 像素。窄屏继续用可滚动的选关列表。
- 在 1676×829、1024×768、840×640 与 390×844 验证地图和 Logo 比例、尺寸、重叠及横向溢出。手动确认手机窄屏可进入「决战总旗台」。重新构建的离线 HTML 与本机预览 SHA-256 均为 `e7f5f9ba6bd9c54c4fcc299ef29753c3320a63e08cf19067f7b0175483aab2c4`。
- `node build.js` 和 `node test.js` 通过，包含新增地图尺寸检查、十一关与敌情变式、存档兼容、离线无网络请求。

## 2026-12-05 整课开发计划

原始授权「1a。让我们进入开发。请生成开发计划，然后逐步完成，直到完成整个第三课的开发」。

| 项目 | 冻结范围 |
| --- | --- |
| 目标 | 交付《玩具兵团》3 个训练关与 8 个正式关的完整本地版本，按已确认的第二张总地图串起山脚训练、上山作战、过关授衔。 |
| 工作内容与完成标志 | ① 实现四个新增关及对应规则，复用共享程序模块与事件调度。② 接入确认的 11 个关名、剧情、部队、总地图和军衔。③ 跑通全部关卡、地图、奖星与晋升、存档迁移和离线构建。 |
| 交付物 | 第三课源码、可双击的单文件 HTML、本机试玩入口，以及本计划中的复核记录。 |
| 验收标准 | 11 关均可由地图独立进入，有可运行解并保留合法替代解。新增关覆盖敌情变式、消息分流、二次触发、两路不同顺序及无效提前操作。首次通关授衔，重玩不降衔或重复晋升，兼容已有草稿与星星。横屏复核总地图，触控尺寸与离线复核。 |
| 分工 | 当前会话实现和验证，独立只读复核检查规则与证据，项目维护者负责真人试玩和接受。 |
| 范围边界 | 本地第三课及其离线包。沿用第二课的共享运行框架、本课已验收规则和关卡存档标识。发布、部署、推送及对外共享另行授权。 |

- [x] 落地四个新增关、消息和任务判定
- [x] 实现路线总览、独立训练入口、剧情与军衔
- [x] 完成十一关、变式、存档兼容、跨尺寸和离线回归

### 整课开发复核

- 总地图按确认稿实现。山脚训练营的三个按钮独立可选，八个正式入口随地图曲折向上。背景为生成的单独美术层，关名、点击目标、敌方部队、显示军衔由真实 HTML 控件呈现。
- 总地图经 1536×1024、1024×768、390×844 的浏览器截图核对。两种横屏尺寸同时呈现 11 张卡片。窄屏采用上方地图预览和下方可滚动卡片，三张训练卡与下方入口之间已修正重叠。三个尺寸均无横向溢出，卡片触摸目标高度均超过 44 像素。
- 根据独立只读复核，补充了「冲出窄口」的山丘约定和「决战总旗台」的一枚导弹约定。复核未发现口令分流、回执重入、胜负门槛、军衔与旧存档、地图入口方面的阻断项。实际课程效果与 iPad 真机由项目维护者验收。
- 首次过关和重玩均使用既有过关弹窗，附加本关军衔与关后剧情。自由选关时显示已通过关卡的最高军衔，低阶关卡首次通过可获得本关衔级记录，当前显示不会下降。
- 新版[家长带练教案](教学设计/教案-U1-3-玩具兵团_V1.1.0.md)记录全部十一关的观察点和 Scratch 迁移练习。
- 第三课运行 `node build.js` 和 `node test.js` 通过。Chromium 从关卡地图进入并跑通 11 关的 16 种布置，共 22 星；覆盖错收、早发、窄口两段回执、等价路线、终关两种回报顺序、首次授衔与重玩、旧存档和空白起点。离线文件无页面异常与网络请求。第二课 `npm test` 回归通过。
- 该轮构建的[单文件交付](dist/u1-03.html)与 127.0.0.1:48765 的本机预览字节一致，当时两者 SHA-256 均为 `4cd2baf52bbefac35950b3f69155ee35fd4c54ca8452fce7ae0c7be70cb0b58e`。

## 2026-12-05 连续进军路线与军衔修订

- [剧情脚本 V1.1.0](教学设计/剧情脚本-V1.1.0.md)将主角设为随身携带电台的普通士兵。三个训练关依次授予列兵、上等兵、下士，正式八关从少尉升到少将。每次晋升放在对应关卡首次通过时。
- 正式八关沿同一张总图从山脚推进至山顶总旗台，每段拦路部队对应原单关的红方棋子。规格入口已指向新版。校验十一关关名、八支部队与军衔、文档链接及本课 64 个源码、资源和网页文件。总图和晋升显示为剧情设计，留待网页实现。
- pi / deepseek/deepseek-flash 完成独立只读复核。依据复核补明正式 7、8 的最终夺旗通知，以及正式 2 的任务说明如何公开放行顺序。

## 2026-12-04 整课设计归档与剧情脚本

- 将能力地图、世界规则、梯度和十一张单关设计卡写入[整课关卡设计 V1.0.0](教学设计/整课关卡设计-V1.0.0.md)。[剧情脚本 V1.0.0](../../_archived/课程作品/U1-03-玩具兵团/剧情脚本-V1.0.0.md)覆盖三教学关及八个连续的正式关，包含整课开场、晋升、逐关承接和结尾。现行网页与扩展设计的编号映射见[整课规格](SPEC.md)。
- 本轮为文档设计。逐关对照角色、首发、敌情变式、任务、程序触发与通关条件，校验文档链接和十一关晋升顺序。比对本课 64 个源码、资源及网页文件，校验值一致。
- pi / deepseek/deepseek-flash 独立只读复核了剧情连续性、剧情与规则的一致性及晋升梯度。依据意见补充雷达前置、两种敌情与夺旗回顾，区分军长和「玩具兵团长」结业称号。新增四关的网页开发和儿童试读待进行。

## 2026-12-04 棋盘规则定稿与关卡重设计

- 以[游戏规则 V1.0.0](教学设计/游戏规则-V1.0.0.md)作为本轮设计基线。首批重设计覆盖教学 1—3、正式 1—5，正式 6—10 列出续接主题。地图、参考流程及通过条件见[关卡重设计 V0.1.0](../../_archived/课程作品/U1-03-玩具兵团/关卡重设计-V0.1.0.md)。
- 本轮交付规则和关卡设计候选。当前会话负责设计及地图检查，项目维护者负责关卡方案和后续真人试玩的最终验收。实际运行仍以现有网页为准。
- 用新版棋盘规则复核 13 条参考路线，覆盖过桥的先后顺序、两类问号、两次台阶移动、包围区和一枚导弹预算。第 5 关分别检查两路先到的地面路线。事件执行顺序及通过判定留待新版实现后验证。
- 独立复核请求在本轮等待期间没有返回审阅结果，结论待补。

### 八关新版开发授权

- 2026-12-04，项目维护者回复「1a」，接受游戏规则 V1.0.0 和首批地图方案，授权一次开发教学 1—3 与正式 1—5，交付本地试玩。正式 6—10 保留规划。
- 本轮以当前课程 3 源码和共享模块接口为基线，交付八关代码、任务页、离线 HTML 及本机试玩入口。完成标志为全部参考流程、各种布置、关键失败路径及旧进度检查均可重复验证。
- 当前会话负责工程实现和验证，独立复核只读核对规则与证据，项目维护者负责试玩验收。范围限本地第三课及必要的共享兼容扩展。

### 本地试玩候选与复核

- 第三课执行 `node build.js && node test.js` 通过。Chromium 打开离线 HTML，验证八关的 11 个布置、实际拖入雷达模块、同一广播双接收、两个回执次序、点舞台填导弹坐标、逐步与连跑一致、重置及旧草稿迁移。回归不同横屏尺寸下的雷达条件和四角色泳道。
- 第二课执行 `npm test` 通过，核对共享模块形状、编译与事件调度兼容性。第三课新旧存档共用入口，教学 1 和正式 1 的兼容草稿继续显示，新任务的旧草稿归入原存档备份，已得星星保留。
- pi / deepseek/deepseek-flash 完成只读复核。按既定规则逐关检查问号只放坦克或飞机，并保留可经过友军、落点空着的规则。补充误耗唯一一枚导弹时的具体提示。浏览器复测了「最后报到」两种顺序均只发射一次。
- [离线候选](dist/u1-03.html)与本机预览的 SHA-256 均为 `52574b15601925801738f6919903b225d03e62a677200d77b6fb2cf2aecfe854`。真人试玩与 iPad 真机验证待记录。

### 教学第 3 关试玩反馈

- 将未知敌人和同类坦克改用阿拉伯数字编号。任务及编程棋盘常显坐标，导弹的行和列用两个下拉框，点棋盘可一并填写。旧草稿的单坐标保留原值并自动拆为两个字段。
- 多敌情关卡由系统在每轮试跑开始时抽取敌情。一轮中单步、连跑和暂停继续用同一敌情，完成本轮任务即授星。
- 显示侦察机飞越目标格与导弹飞向目标格。飞行完成后更新目标与记录，再执行下一模块。保留减少动态效果设置。
- 当前关卡保留固定首发。需要自主选择首发的后续关卡，建议由孩子拖拽一个「开始」到自己选择的泳道。
- 第三课 `node build.js && node test.js` 通过，覆盖 8 关、11 种敌情、单次授星、拆分坐标、旧草稿与飞行到达后才更新棋盘。第二课 `npm test` 通过。在横屏模拟视口检查了侦察与导弹飞行画面，并复测暂停续跑和飞行中切换关卡。
- 独立浏览器复核发现快速单步会截断移动动画，以及最后一个动作飞行中暂停仍会结算。已锁定动画期间的单步操作，最后一个动作暂停后等继续才结算，并把这两种情况加入回归。
- 本轮 [离线候选](dist/u1-03.html) 与本机预览的 SHA-256 同为 `4c95938bfe8b8bddc787a6ae7856501457f985b6b40127e7d374ac7fc6212857`。

### 夺旗误判、模块比例与开放首发试点

- 教学第 3 关复现了先探明目标、发出对应广播、完成接力并夺旗却未通过。旧判定还要求广播嵌在特定的条件分支里。新版核对本次敌情和实际收到的消息。未满足公开任务时，反馈区显示已拿到旗子和具体缺项。
- 编程区以积木等比放大 20% 为目标，横屏舞台分配宽度约收窄 20%。最窄布局为棋盘保留基本可读宽度，宽积木按泳道空间收放。
- 固定首发建议适用于教学 1—3、正式 1、2、4、5。依次对应首位发送示范、单一发令者、士兵侦察接力、士兵独有的架桥动作、题目指定的传递顺序、坦克的台阶循环和士兵同时通知两辆坦克。正式第 3 关允许士兵、坦克或导弹车首发，进入和重置时画布为空。旧的固定起点已接程序时保留并改为可拖动。
- 教学第 3 关判定核对实际启动打击的广播，以及士兵收到的打击后回执。独立浏览器复跑确认，先打完再补发的程序未通过，导弹车在两段程序里依次打击和回报的程序通过。
- 第三课 `node build.js && node test.js` 通过，覆盖八关、十一种敌情、拖拽起点及刷新恢复。第二课浏览器兼容回归也通过。
- 离线候选与本机预览一致，SHA-256 为 `2a0d89bbd5ea3d04675b5eb5b346c793a7b0937c4ba9447e37edb4ccff030bfc`。

### 教学第 3 关增加明牌守卫

- B6 仍为未知敌人，保留两种敌情、原角色起点和一枚导弹。B8 新增一辆明牌红方坦克。判定检查探明、导弹命中、坦克收到通知后打击另一个目标、士兵收到回报后夺旗。
- 程序模块使用「?-1」「?-2」编号，舞台问号卡用数字角标。用浏览器复测两种敌情、坦克不参与时无法完成、两段脚本正确接力和抢先广播的失败反馈。八关回归通过。
- 离线候选与本机预览一致，SHA-256 为 `0e54301a6e815b6343670b3bdbe5645215639ebbc5d5af51a9c0fdbb4a64a3b5`。

### 导弹车首发与统一夺旗判定

- 教学第 3 关固定「开始」放到导弹车。参考程序由导弹车侦察、发射、广播，坦克和士兵各用「当收到」接力。旧的空固定块移除，有动作的旧士兵程序保留并可拖动。
- 八关按实际棋盘结果判胜，合法清敌夺旗且无规则错误即通过。消息链、停靠点、循环写法保留为教学练习。山顶关的普通广播仍可送达，回执统计只收合格的报告。
- 每关统一提供四个方向移动模块。导弹在非导弹车泳道标出警告，执行时拒绝发射并保留弹药。
- 八关浏览器回归通过，覆盖四向模块、原参考程序、合法替代解、旧起点迁移和误放导弹。用坦克处理两辆红方坦克、不使用导弹的合法解法也能通过。
- 复核补测了无版本号的旧草稿。教学第 3 关仍兼容的程序留在原泳道，不兼容的旧消息或旧泳道程序保存在备份中。
- 离线候选与本机预览一致，SHA-256 为 `833b901def08611bc4c2a1beaad355c015ee4cfb1683aeda30dea1d780cc3e9d`。

### 恢复通关星星弹窗

- 第三课旧样板和可查的源码历史未找到独立的通关弹窗。第三课结算原先只更新星数和运行结果。复用第二课「过关啦！」弹窗的星星、样式和操作，两课接入同一个弹窗组件。
- 第三课在单步或连续运行通过后显示本关星数。首次显示「获得」，重玩通过显示「本关已获」。「继续本关」留在编程页，最后一关的主按钮为「返回地图」。本轮范围为本地恢复和验证，真人试玩由项目维护者验收。
- 第三课 `node build.js && node test.js` 通过，覆盖八关星数、失败不弹窗、重玩、已有弹窗时等待、进入下一关及末关返回地图。另用本机预览跑通教学第 3 关，在 1024×768 与 390×844 视口核对弹窗及默认焦点。
- 第二课 `npm test` 通过，覆盖原弹窗、重复过关与下一关导航。pi / deepseek/deepseek-flash 只读复核未报告阻断问题。
- [离线候选](dist/u1-03.html)和本机预览 SHA-256 相同，为 `7b18ce5016a25e5b758764c97dea861335160fb8039af00ae19a4c8dd0897c49`。

### 教学第 2 关「一声出发，两岸开路」

- 2026-12-04，项目维护者回复「1a」，确认用两岸守卫替代原接应点。目标是一条广播启动两辆坦克，两辆都实际参与清敌后才能夺旗。
- 本轮交付教学第 2 关棋盘、任务说明、程序模块配置和本机可试玩候选。复用现有广播、开炮和胜负规则。此关只允许士兵泳道预放的「开始」启动，两辆坦克各接同名广播。
- 当前会话实现并验证，独立复核检查绕过路径和旧存档兼容，项目维护者负责试玩验收。验收覆盖无广播、少一路、额外开始、单步和连跑、移动接收脚本、重置及旧草稿备份。
- 第三课重新构建后，八关 `node test.js` 离线回归通过。真实拖动接收脚本并等待草稿保存，刷新后位置保留，连续运行仍只有一次广播和两次接收。又在本机预览用坦克1的替代合法路线通过并显示星星。pi / deepseek/deepseek-flash 只读复核未发现阻断问题。
- 教学第 2 关的旧棋盘草稿归入存档备份，首次进入新版从士兵「开始」起步，原星星保留。[离线候选](dist/u1-03.html)与本机预览 SHA-256 同为 `756b5b4991f7a346ce5570b8c8264ae962a8f547cd6071042fca59d6af5e3a76`。

### 消息演练、八关广播检查与难度诊断

- 依据 2026-12-04 的授权，在教学第 2 关两处任务说明加入独立的预测和单步演练。检查八关能否绕过本关要练的广播，在本地修订必要的起点和任务条件。
- 固定首发的关卡只允许预放的「开始」启动。「唯一一枚导弹」继续允许自选一个起点。教学第 1 关要求坦克和士兵一起过河。正式第 5 关要求两路有效回报齐全后才执行导弹支援。接受符合任务规则的不同路线。
- 交付本地候选和难度诊断。验证演练、额外「开始」、未发广播、有效回报、各关参考流程及旧进度。当前会话实现并测试，独立复核本轮行为，项目维护者负责试玩。正式第 1 关去留待确认。
- 第三课 `node build.js` 及 `node test.js` 通过。覆盖两处演练、一次发两次收、八关在无广播时无法完成、八关拒绝额外起点、正常替代解、正式 5 关少一路或重复回报时不耗弹和草稿保留。另核对本机预览的 1024×768 与 390×844 演练布局。pi / deepseek/deepseek-flash 只读复核未报告阻断问题。
- 难度诊断发现教学 1—2 的新变量清晰，教学 3 同时引入雷达、限定弹药和两段接力，较前一关跨度较大。建议先单步示范一个敌情，再由孩子完成整关。正式 3—5 依次增加受限资源与自选首发、条件配合回报、多路汇合。
- 浏览器复测确认「打通渡口」可以只发一次「桥已修好」就合法通关，练习与教学第 1 关重叠。「双路开道」即使采用一辆坦克清两处守卫的替代路线，仍需要士兵叫坦克出发和坦克通知士兵两次广播。建议将「打通渡口」移为选做，由「双路开道」作为首个正式关，当前候选仍包含八关。
- [离线候选](dist/u1-03.html)和本机预览 SHA-256 一致，为 `94b1d695e891178c6cef32ab5b39307ecb3d03775c94ee9d4d4e15821c7dfda8`。

### 移除「打通渡口」

- 2026-12-04，项目维护者明确移除「打通渡口」。当前可玩版为三教学关、四正式关，共 12 星。「双路开道」升为正式第 1 关，教学第 3 关通关后直接接上它。
- 从地图、选关和通关跳转移除旧关。旧书签回到地图，旧关草稿与星星留在本机历史存档，新累计星数只计仍可玩的关卡。旧关棋盘配置保留为世界规则的回归用例。
- `node build.js && node test.js` 通过。覆盖七关参考程序和编号、教学第 3 关跳转、正式第 4 关回地图、两种旧链接和存档保留。独立只读复核未发现阻断，本机 HTTP 预览核对旧链接和关卡顺序。离线文件和本机预览 SHA-256 为 `ee562de50e7e942bd37eac5b2b21699550a2d0ad8c9e0fa6d339e79ab8eb5e99`。

## 已验收基线

- 教学平台 V0.1.2 收录第 1、2 课。本课仍在开发，复用第 2 课的程序模块、编辑器、执行器、广播调度和离线构建。
- 2026-12-02，项目维护者在对话中回复「1a」，接受本地三角色样板 [u1-03-parallel-sample.html](../../_archived/本地构建/玩具兵团预览/u1-03-parallel-sample.html)。源码基线为 `fdfbb77`，验收文件的 SHA-256 为 `f968114794a951a8392266959c3e6bec3a18f0b418349b45cddb9c2f1b7632e5`。
- 同一轮试玩反馈是「坦克必须向下移动一格」。基线的「过桥」把下移和转向包含在一个模块里。这条反馈作为下一修订的需求，样板验收与修订验收分别记录。

## 2026-12-02 棋盘移动修订

**范围与交付**：在第 3 课的 4 行 8 列本地样板里显式拆开坦克下移、左转和过桥，交付修订候选与本计划的验证记录。课程目标仍用一条「桥已修好」广播启动坦克和直升机。

- 士兵先到第 3 行第 3 列架桥，再沿本行前进到第 6 列让出桥头，最后广播。
- 坦克收到后依次执行「前进 1 格」「左转」「过桥」「前进 2 格」。下移后停在第 3 行第 3 列，左转当步只改朝向，过桥沿同一行到第 5 列，最后经过士兵所在格，到第 7 列。
- 验收对照包括移除下移模块、移除转向模块、士兵占住桥头以及漏发广播。检查单步和连跑的结果一致，已启动的另一角色可继续完成自己的任务。
- 当前会话负责实现与自测，pi / deepseek/deepseek-flash 独立复核，项目维护者负责试玩验收。

### 验证与候选

- 在本目录执行 `node build.js` 生成 [u1-03-parallel-sample-grid.html](../../_archived/本地构建/玩具兵团预览/u1-03-parallel-sample-grid.html)，再执行 `node test.js`。使用 Chromium 以 1024×768 打开离线文件，单步、整段运行和真实拖拽均通过回归。
- 验证了三个位置与朝向检查点：坦克下移后位于第 3 行第 3 列且朝下，左转后位置相同且朝右，过桥后位于第 3 行第 5 列。最后前进 2 格经过士兵到终点。移动坦克脚本的画布位置后，单步与连跑的动作顺序相同。
- 分别删除下移、左转、士兵让位或广播模块，获得对应的阻止结果。前三种情况下直升机仍到观察点，漏广播时两个接收角色都在起点。
- pi / deepseek/deepseek-flash 对世界动作、预置路线、界面记录及广播调度衔接做了独立只读复核，未发现阻断。
- 候选 SHA-256 为 `cf96cd252fbd9ae30ffca77721a63f42bff46db21765d4e4e6a6e53a58e721e2`。本机预览、离线文件与当前源码重新构建的结果字节一致。

### 真人验收

- 2026-12-02，项目维护者对本节棋盘移动修订回复「1a」，接受上述 SHA-256 对应的本地候选。
- 验收记录为样板试玩通过。iPad 真机验证待另行记录。

## 2026-12-02 两关教具制作

- 项目维护者接受规则与两关脚本并授权制作。范围为「打通渡口」「唯一一枚导弹」两个本地关卡，详细行为和通关条件见 [SPEC.md](SPEC.md)。
- 以已验收的棋盘移动版本 `1908720` 为基础。第 2 课仍使用 V0.1.2 发布包，对共享编译与积木注册改动回归两个使用方。
- 交付两关的离线入口、编辑运行流程及验证记录。当前会话实现、自测，pi / deepseek/deepseek-flash 独立复核，项目维护者试玩验收。

### 两关候选与验证

- 构建与自测在本目录运行 `node build.js`、`node test.js`。本地候选为 [u1-03.html](dist/u1-03.html)，SHA-256 为 `ba1ad62f351fb38fa26241c08e8977e3359d51f9b4b5de8b93db442a3286cd28`。本机 HTTP 预览与离线文件字节一致。
- 第一关通过 Chromium 实测，练习程序漏发时坦克原地等待，拖入真实广播模块后坦克出发。参考程序逐步验证下移、原地转向、过桥、清敌和夺旗。上下移动整段坦克脚本后，单步与暂停续跑的动作记录相同。
- 第二关同一程序通过布置 A 和 B。另跑空地对照，确认「否则」直接通知士兵且导弹未消耗。规则测试覆盖未查看的问号、丘脊、导弹耗尽、空地发射及未清敌夺旗。
- Chromium 验证 1024、1203、1536 像素宽横屏，离线运行无页面异常或网络请求。旧三角色样板回归使用 `node test-grid-sample.js`。
- pi / deepseek/deepseek-flash 独立复核了棋盘、两条路线与播报逻辑。根据复核意见，把 C8 空地分支预接在初始程序中，并将丘脊放在实际生效的格边。教师和儿童真人试玩及 iPad 真机触控待验收。
- 使用第 2 课原有断言和当前共享源码，在临时目录重建验证，第 2 课浏览器回归通过。独立跟进复核确认 C8 预接分支和丘脊格边位置，未发现阻断。

## 2026-12-02 两关试玩修订

- 架桥后直接用「前进」过桥。四方向模块只改原地朝向；「发射炮弹」打坦克正前方相邻一格，山丘或丘脊会挡住炮弹。两关脚手架、参考程序、任务说明同步调整。
- 绿地配沙地、河流和山丘。敌方坦克和飞机显示为红色并朝左，终点使用立体红旗台。两课使用同一个顶部栏、选关和学员菜单组件、地图框架、程序模块编辑器和只读积木预览组件。
- 第 3 课两关 Chromium 离线回归通过，覆盖普通前进过桥、四方向不移格、朝错方向不能命中、丘脊挡炮弹、红军朝左、导航弹窗及旧模块草稿备份。第 2 课原有浏览器回归通过。
- 本地候选 [u1-03.html](dist/u1-03.html) 的 SHA-256 为 `a45a0919a02000d5d4ecf9d4484e70fcaf145f1b23e304e8462e32877dfe90ab`。本机预览与离线文件一致，等待项目维护者验收。
- 独立复核覆盖两关脚本和共享顶部栏。根据复核补齐朝向棋盘外及遇到丘脊的炮弹反馈。三种横屏宽度对照检查了两课顶部栏的结构和选中状态。

## 2026-12-02 方向模块与编程区调整

- 两关改为「向上 N 格」「向下 N 格」「向左 N 格」「向右 N 格」。移动成功后角色朝向移动方向，旧「前进」和原地朝向积木已退出本轮工具箱。遇到不兼容的旧草稿时追加备份，载入新版练习起点。
- 敌我坦克使用相同显示尺寸。敌军及立体旗台直接显示在格内。编程区增加模块阴影、角色居中卡片、浅绿模块栏及更清楚的分隔。
- 本地候选 [u1-03.html](dist/u1-03.html) 的 SHA-256 为 `34d9d7f7103cbff8286f9946fcce03f125ebc6fe1741c4e831e0cbc2067e169a`。本机预览和离线文件一致，等待项目维护者验收。
- 两关 Chromium 离线回归通过。验证了实际编辑格数、跨桥路径、桥面只在架桥后显示、敌我坦克同尺寸、立体旗台无框和文字，以及三种横屏尺寸下角色标题居中。已复核两关路线并逐项核对独立复核反馈。
- 2026-12-02，项目维护者回复「1a」，接受上述 SHA-256 对应的本地候选。舞台尺寸、模块栏开关与视觉设计作为下一轮调整。

## 2026-12-02 宽屏与视觉调整

- 来自 ImageGen 的界面稿采用浅绿工具栏、奶油色舞台边框和厚边按钮。试玩版保留现有共享页面结构，按界面稿调整视觉层次。
- 程序模块列的图标可展开或收起模块，收起后保留窄条，键盘可操作并保留焦点。
- Chromium 实测 1536 像素窗宽时，两关舞台栏从 503 增至 660 像素，棋盘从 459 增至 602 像素，内容总宽从 1324 增至 1512 像素。1920 像素窗宽下内容总宽为 1716 像素。1024 像素窗宽时，三角色关展开模块栏的舞台栏从 326 增至 356 像素，收起后从 365 增至 474 像素。
- 复核了图标开关、四种横屏宽度下的展开与收起、舞台和程序同屏及两关运行流程。独立只读复核未发现阻断。iPad 真机待验证。
- 本地候选 [u1-03.html](dist/u1-03.html) 的 SHA-256 为 `a4ec2d98c5d32b729de8b36137b0b1634a83092a783aa0c2976c4a005cbdeb47`，本轮待项目维护者试玩验收。
- 浏览器批注修订。分类按钮移至工具栏下方，与角色泳道标题同排。Chromium 实测 1268 像素第一关和 1024 像素第二关的标题行均为 41 像素，第二关五个分类均为单行。四种横屏宽度的展开与收起及两关离线回归均通过。
- 含批注修订的当前候选 SHA-256 为 `081759cc620cc5d450ece18edbd1452938000134d56dfd5699d04535488b4d68`，本机预览与离线文件一致。

## 2026-12-03 平台候选配色

- 共享模板增加四个颜色变量。主色 RGB（76，131，49）用于主按钮与选中态。图标 RGB（219，199，153）用在奖励和常用导航图标上，细节用深棕描边。浅边框 RGB（245，237，208），大面积背景使用白色。
- 第 3 课在编程、任务和选关页试用该配色。Chromium 核对页面、顶部栏、编辑区标题、舞台和运行结果卡片的白底，以及主按钮、模块栏图标、舞台外框的 RGB。第 2 课原有浏览器回归和第 3 课两关离线回归均通过。
- 本地候选 [u1-03.html](dist/u1-03.html) 的 SHA-256 为 `8946d73e7736965ff532b843246afd09fb3d2ad249425d01bbe4cd81f298614b`。待验收后再确定平台配色基线。
- 独立复核后将角色泳道的配色限定在第 3 课，并通过离线构建与实际浏览器样式确认共享颜色变量正确继承。

## 2026-12-03 标题与区域层级调整

- 平台候选配色增加结构色 RGB（150，125，57）。第 3 课以浅暖铜用于区域分隔及标题底，原色用于标题短标记。页面主表面为白色，运行主操作为 RGB（76，131，49）。
- 合并棋盘内外装饰框的视觉层级，去掉主要面板投影，简化泳道、分类与次要操作的边线。运行区域集中显示操作提示和结果。
- Chromium 核对统一标题色、主表面、绿色主操作及实际阴影，并通过四种横屏布局和两关离线回归。
- 当前候选 [u1-03.html](dist/u1-03.html) SHA-256 为 `f96e335670c4c8dc704067924ac4d9f9b57ce37492e4dceeffdf62b96e6b1a3a`，本机预览与离线文件一致。

## 2026-12-03 B 稿网页验收

- 项目维护者选择绿色顶部栏的 B 稿。第 3 课使用 RGB（76，131，49）的顶栏和主按钮，以及白底、浅铜边线、立体胶囊控件。编程页按样稿把模块栏与泳道画布分成独立区域，保留分类行、共享编辑器和原有两关。棋盘内联河流纹理，保留实际坐标与关卡程序。
- 用 1536×1024 的同尺寸 Chromium 截图对照样稿。另检查两关在 981、1024、1203、1268、1536 和 1920 像素宽的横屏，展开和收起模块栏时，舞台、各角色泳道与运行按钮均可同屏查看。独立只读复核后调整画布网格边界、键盘焦点和分类按钮文字对比度。
- 第 3 课两关、旧三角色样板及第 2 课共享组件均通过浏览器回归。第 3 课离线单文件通过真实积木拖拽、参数修改、广播、单步和连续运行。iPad 真机触控待验收。
- 2026-12-03，项目维护者回复「1a」，接受第 3 课 B 稿网页实现，作为本课视觉基线。已验收的本地 [u1-03.html](dist/u1-03.html) SHA-256 为 `0f29d474fefb58dae2027abba61d73b77bb1b5201899f979ef5c29e202cff96f`，与本机预览及重新构建的结果字节一致。

## 2026-12-03 整课任务包冻结

- 用户确认 1a，并明确正式关总规划扩展到 10 关。本轮目标是完成 3 个教学关和前 5 个正式关，正式 6—10 只做内容梯度规划。本地视觉与源码基线为 `4cb8c14`，保留「打通渡口」「唯一一枚导弹」原入口、玩法和存档标识。
- 完成标志为八关可独立选关、由任务页进入真实编辑器并完整通关。逐关配地图、练习起点、参考程序、分级提示和通关标准。交付整课教案、逐关规格、本地离线网页及复核记录。
- 验收覆盖错发、漏发、同一条广播的两个接收者、拖动整段程序、两个布置使用同一程序、两种回执顺序、单步和连跑、刷新恢复、离线运行和常用横屏布局。当前会话设计、实现、自测；pi / deepseek/deepseek-flash 独立复核；项目维护者最终试玩验收。
- 在第 2 课的三层与组装边界内复用现役组件，保留 B 稿、至少 8 列的棋盘和现行地图方向。后五关的实现、限时和动态挑战、平台发布及对外共享另行授权。

### 整课候选与验证

- 可玩三教学关、正式 1—5，共 13 星，独立选关并保留原两关的链接和浏览器存档。正式 6—10 的学习目标、编程任务和验收方向见 [SPEC.md](SPEC.md)，课堂流程和观察表见 [教案](../../_archived/课程作品/U1-03-玩具兵团/教案-U1-3-玩具兵团_V1.0.0.md)。
- 继续使用第 2 课的编辑器、模块形状、课程页面壳、编译与事件调度。世界层负责状态和动作，`src/levels/judge.js` 根据世界与执行记录判定关卡，组装层处理舞台、运行记录和存档。
- `node build.js` 和 `node test.js` 通过。Chromium 从任务页走通八关，并核对实际拖入积木、错发与漏发、两种错发修法、一条广播启动两个角色、上下拖动脚本、同程序切换布置、重复实际执行、山顶回执顺序相反且只发射一次。山顶单步与连跑的记录一致。刷新恢复 13 星和参考程序。离线运行无网页脚本异常或网络请求。
- 保留两关通过六种横屏检查。山顶关以 981、1024、1268、1536 像素宽核对四泳道、舞台与运行按钮；浏览器内实际查看了分组地图和四角色页。第 2 课共享组件浏览器回归和旧三角色样板的 `node test-grid-sample.js` 通过。
- pi / deepseek/deepseek-flash 独立核对八关的棋盘、剧情、程序和存档。根据复核，山顶关增加执行证据检查，明确要求在第二份回执触发的程序里完成判断并发射，绕过判断时给出专门提示。教学 2 接受任一端改对的做法。两个修订都加入浏览器回归。
- 本地 [u1-03.html](dist/u1-03.html) 的 SHA-256 为 `41eb60b84e8e9516c507e626a096aad7ad45a31342df2b026ff27699bdace416`，与重新构建结果和本机预览字节一致。

### 整课本地版验收

- 2026-12-03，项目维护者回复「a」，接受上述 SHA-256 对应的本地八关版。验收范围为三个教学关和正式 1—5。正式 6—10 保持规划状态。iPad 真机触控与儿童课堂表现尚无实测记录。

## 2026-12-03 任务页和空白编程起点修订

- 项目维护者选择 ImageGen 第 2 张设计稿，编号 `exec-acb8539a-b2b5-4027-9324-93038943b521`，作为本课八关共用任务页框架。现有顶栏继续由共享组件生成。左侧固定展示本关任务和棋盘，右侧说明独立滚动，参考做法默认收起，「去编程」固定在右栏底部。
- 编程页默认展开模块栏，新开和重置均用空白画布。孩子从事件分类拖入「开始」或「当收到」。旧草稿及星星保留，完整参考只在说明中按需查看。教学 1 的旗移到 C8，取消守卫与第二次广播，判定检查坦克收到「桥已修好」并过桥，以及士兵到达旗格。
- 当前会话实现和回归，项目维护者验收本地候选。验收覆盖八关任务页共用框架、右栏独立滚动、参考展开与关闭、空白起点、真实拖拽、旧草稿恢复、广播过桥和其余关卡通关。

### 本地候选与验证

- 在 1536×1024 做同尺寸设计稿对照。用 1024×768 检查八关统一布局，并在 625×859 的浏览器分屏验证右栏独立滚动，左栏和「去编程」保持位置。参考做法默认收起，展开后显示只读程序。方向、条件、广播等示例继续使用现有积木绘制。
- 从全空画布用鼠标逐块拖出教学 1 的两段程序，实际数格、架桥、发出一次广播，让坦克过桥、士兵在 C8 夺旗。用不同的对岸停靠格复测同一关。回归验证八关的默认模块栏、重置与刷新，以及角色程序拖动后跨尺寸重新打开。核对第 2 课共享模块回归。
- 独立复核后补齐八关左侧任务目标，把旧提示改为从空白编程，并增加跨泳道撤销、重做及缩放后保留角色归属的浏览器验证。两栏独立布局使用路由状态，不依赖 CSS 的 `:has()`。
- 本机预览和离线文件字节一致。候选 [u1-03.html](dist/u1-03.html) 的 SHA-256 为 `537b881857150b2b94661e2b4b6fe4405409af3098092438bef56e0400f611ca`，待项目维护者试玩验收。iPad 真机触控待验证。

## 任务页试玩修订

- 按项目维护者反馈，确认「重置」后保留画布上已有的「开始」及其角色归属，清除其余模块并复位试跑。首次进入仍为空白。取消重置时保留现有程序。
- 两处「参考做法」共用分步文字提示，循环和条件用概念流程图辅助。完整程序只供工程回归。验收覆盖八关两处说明、重置取消和确认、已有「开始」的位置与角色、嵌套程序清除、刷新恢复和已得星星。
- 当前会话负责实现、自测和离线候选。pi / deepseek/deepseek-flash 独立复核，项目维护者试玩验收。
- 独立复核后补入试跑复位与取消对照。已停用的「开始」保留原状态，执行时提示孩子先启用。缩短窄栏条件分支文案。
- Chromium 回归覆盖八关通关、两处参考一致、重置取消和确认、两个角色的「开始」及其纵向位置、嵌套清除、刷新恢复和保留星星。另在 1024×768 与 625×859 核对流程图排版。
- 本机预览和离线文件字节一致。候选 [u1-03.html](dist/u1-03.html) 的 SHA-256 为 `8017a44330a817a19c8354c6b4e10e687c5f22d44ef31e1d5f27e5a9db24fc46`，待试玩验收。

## 正式第 4 关字号试点

- 项目维护者要求先在「丘陵会合」看效果。范围为该关任务页、编程页、任务说明和进入该关时的顶栏。文字按 28、22、18、16、14、12 像素分档，正文统一 16 像素。积木按实际显示字号核对。
- 交付同一离线 HTML 的关内试点，供项目维护者对照试玩。当前会话实现与验证，核对 1024×768、1536×1024 和窄窗，走查正式第 4 关两种布置及切到其他关恢复原字号。
- Chromium 实测两个横屏尺寸的积木文字分别为约 12.3、14 像素。六个分类均用 14 像素并维持单行，两条泳道和棋盘同屏。任务页、编程页和弹窗实际字号一致于各自的用途等级。另核对 625×859 窄窗及切换其他关、返回地图后退出试点。
- pi / deepseek/deepseek-flash 独立只读复核确认试点按关卡生效。复核提示检查模块栏与泳道边界，已在不同窗口宽度和模块栏展开、收起状态核对。
- 构建、八关浏览器回归和 `git diff --check` 均通过。本机预览与 [u1-03.html](dist/u1-03.html) 字节一致，SHA-256 为 `271aa1a8159343e9c03c07d7ab3a80cac58acda54e7b1ad60d533d7a8123de15`。待项目维护者确认视觉效果。

## 分类、模块库与第 4 关标题修订

- 分类颜色沿用对应模块类别，未选择使用空心，已选择使用实心。「全部」为主题绿 RGB（76，131，49）。正式第 4 关编程页的舞台名、运行结果和编辑区标题同为 18 px，程序模块标题加竖线。
- 将现有 Blockly 模块定义接口、颜色、图标和分类表现抽至课程目录之外的 [统一程序模块库](../../教学平台/课程开发套件/积木引擎/)。第 2、3 课使用同一份源码。已有位图原样迁移。第三课此前缺图标的重复、分支和条件从现有资产选用。
- 当前会话实现与回归，项目维护者验收本地候选。验证范围含分类状态、模块图标、两课离线整课、正式第 4 关布局。第一课已发布的独立 HTML 沿用独立开发入口，迁移须先确认源码与交付范围。
- 两课 16 关通过浏览器分类状态与图标检查。共 29 张原有 WebP 与迁移前内容逐字节一致。第 4 关在 1024×768 时，四标题均为 18 px，展开模块栏后两条程序及棋盘同屏，积木文字约 12.1 px。第 5 关四泳道在窄窗按程序宽度自动缩小，981 像素宽的展开状态约 7.1 px，四泳道均保留在同一画面。
- 第 3 课本机预览和离线 HTML 字节一致，候选 SHA-256 为 `10676a99de4d1969b9513f03a0aca42280f4a914211bc76eab7de9c278e5ff39`。两课整课回归覆盖通关、存档和离线运行。
- 独立复核确认图标与编辑器资源均离线内联，积木字段和旧存档格式兼容。第 2 课继续通过原模块入口转接共享库，保留固定的「开始」。第三课继续使用现有共用构建入口。

## 第三课舞台美术与编程区整理

- 舞台清单共 20 项。绿队士兵、坦克和导弹车，红队坦克和直升机，旗台、木桥、架桥区底板，浅草地、深草地、沙地、河流、土堆和丘脊，问号盖板、方向标、绿队图例、红队图例、炮弹和导弹动画。北坦克和南坦克共用绿队坦克棋子。坐标、「空地」、「架桥区」等显示文字，及行走和当前角色高亮，继续由页面渲染。
- 内置 ImageGen 生成三组美术原稿并做两次透明背景整理。提示方向为叶绿和珊瑚红阵营、奶油色倒角、哑光立体玩具、同一俯视角度和左上光、无文字，按棋子、平铺地形、图标分别排版。导出的 22 个 WebP 在 [舞台资产目录](src/assets/stage/)，额外两项为头盔课程徽章和亮金奖星。
- 第三课顶栏采用静态课名和徽章、按关卡类型显示序号，编程页星星、计数和学员字号加大。奖星在顶栏、关卡地图和通关结果共用。编程页模块区用纯色，画布用单色点阵，泳道线加粗，滚动条轨道和拖动滑块加宽。
- 交付第三课本地离线版。当前会话实现与回归，并检查第 2 课的共享界面接口。项目维护者验收舞台视觉与拖动体验。
- 第 3 课八关与第 2 课八关通过 Chromium 离线回归。320、390、625、929、1024、1536 像素宽检查顶栏控件无重叠。1024×768 的垂直轨道宽 19 像素、手柄宽 14 像素，可实际拖动模块列表。图像内联且与浏览器本机预览字节一致，候选 SHA-256 为 `af0a3c4d4461f3eb2d49d52c947be3d6221f0946f4bbc86d5292ba3410e6525a`。
- 独立只读复核确认素材、内容规则和旧存档接口齐全。根据复核把任务页和大屏编程页收拢到同一方格比例。夺旗后旗台变淡，明确显示状态变化。

<details>
<summary>ImageGen 提示词和原稿编号</summary>

### 棋子与机关原稿

原稿编号 `exec-031cb1e6-02bb-4997-b2f3-46fae5ae152e`。

> Original children's programming game Toy Brigade, cohesive premium 3D toy-board pieces with very clean silhouettes, smooth carved matte-coated plastic and tiny soft top-left specular highlight, warm cream bevels, calm moderately desaturated colors, primary leaf green #4C8331 and coral red #BD463E. Friendly rounded, sturdy toy proportions, neutral 3/4 elevated view and matching lighting. No text, no letters, no numbers, no visual clutter. OUTPUT a strict exact 4-column × 2-row landscape sprite atlas, each cell at exact equally spaced x centers 12.5%,37.5%,62.5%,87.5% and y centers 25%,75%, with real alpha outside every object. One object per cell. No gridlines, tiles behind objects, labels, colored plate backgrounds, off-cell elements or dividing rules. Pack objects at about 67% of each cell width and 68% height, each entirely within its cell, centered and visually consistent. Ensure balanced small-icon legibility. Row 1 left to right: friendly green toy soldier figurine with round helmet and yellow friendly face, friendly green low toy tracked tank pointing its short toy barrel right, friendly green wheeled toy rocket-launcher cart as a toy vehicle, red opposing toy tracked tank pointing right with same shape and scale as the green tank. Row 2 left to right: red opposing toy helicopter pointing right with compact rounded toy fuselage and chunky crossed rotor, vivid red fabric flag on a small square layered beige-and-terracotta plinth, top-down rectangular wooden plank bridge deck (exactly horizontal width more than height) with rounded golden rail details, an empty sandy square bridge-building pad with warm-copper corner brackets and low bevel, with no symbol and no text. Aim for classic tabletop educational toy, no realism, no actual people, no scene.

### 地形原稿

原稿编号 `exec-413045be-3e74-45ef-b149-1b7f1316672c`。

> Original children's programming game Toy Brigade, cohesive premium 3D toy-board pieces with very clean silhouettes, smooth carved matte-coated plastic and tiny soft top-left specular highlight, warm cream bevels, calm moderately desaturated colors, primary leaf green #4C8331 and coral red #BD463E. Friendly rounded, sturdy toy proportions, neutral 3/4 elevated view and matching lighting. No text, no letters, no numbers, no visual clutter. OUTPUT one exact 3-column × 2-row landscape sprite atlas for a square tabletop grid. Every cell equal and aligned; no visible grid lines or divisions, no margin or gutters between the first four full-bleed textures. Row 1 from left to right: light sage green grass seamless texture, slightly deeper yellow-green grass seamless texture, light golden sandy ground seamless texture. Row 2 from left to right: bright soft blue river water, edges top and bottom compatible with vertical tiling, gentle repeated short wave shapes moving downward, fills its entire cell end-to-end; a single clay-colored rounded earth mound on genuine transparent alpha with a tiny matte warm ground shadow, centered in its cell; a short straight ridge wall of smooth warm clay/brown stones upright vertically from top to bottom with rounded compact profile, centered in its cell against genuine alpha. View all textures directly overhead, very subtle large-scale texture only. No perspective, grass tufts, white glints, sparkles, typography, signs, grids, exterior shadows on textures or repeated objects. First four cells are full bleed edge to edge, final two cells have space and transparent surroundings so extracted art can overlay grass.

### 舞台标记、徽章及奖星

原稿编号 `exec-8802eac8-d098-4264-8d32-e3cd04eddc92`。

> Original children's programming game Toy Brigade, cohesive premium 3D toy-board pieces with very clean silhouettes, smooth carved matte-coated plastic and tiny soft top-left specular highlight, warm cream bevels, calm moderately desaturated colors, primary leaf green #4C8331 and coral red #BD463E. Friendly rounded, sturdy toy proportions, neutral 3/4 elevated view and matching lighting. No text, no letters, no numbers, no visual clutter. OUTPUT a strict exact 4-column × 2-row landscape sprite atlas, each cell at exact equally spaced x centers 12.5%,37.5%,62.5%,87.5% and y centers 25%,75%, with real alpha outside every object. One object per cell. No gridlines, tiles behind objects, labels, colored plate backgrounds, off-cell elements or dividing rules. Pack objects at about 67% of each cell width and 68% height, each entirely within its cell, centered and visually consistent. Ensure balanced small-icon legibility. Row 1 left to right: mysterious pale lavender beveled square cover tile with empty blank center (no question mark), small round ivory direction badge with a single blunt deep forest-green arrow pointing right, round glossy green team token, round glossy coral red team token. Row 2 left to right: tiny acorn-shaped warm golden toy-game projectile pointing right without violence, tiny rounded cream-and-coral toy rocket pointing right, simple hexagonal forest-green-and-ivory course crest with a rounded raised green toy helmet emblem (no letters), brilliant rounded saturated sunshine-yellow 3D five-point reward star with cream white sharp gloss near top left, gold bottom edge and no glitter specks outside silhouette. Reward star should read as polished cheerful enamel when 20px small. All icons independent, no extra objects and no text.

### 棋子与机关透明底整理

原稿编号 `exec-18fc2c15-9d19-44a7-be81-e05d81e8602f`。

> Edit the supplied finished 4-by-2 toy tabletop sprite sheet only to remove the light off-white studio background. Keep all eight objects, colors, forms, row positions, directions, and spacing exactly like the reference. The green helmeted soldier, green tank, green launcher cart, red tank, red helicopter, red flag podium, wood-and-gold bridge deck and square sandy build pad must remain in their exact reference slots with their reference color. Return a clean game sprite atlas with genuine RGBA transparency: every pixel outside the eight tight object silhouettes must have exactly alpha 0, without off-white haze, translucent white floor, tint halo, matte, lighting spill, backdrop or ambient floor shadows. Give the outer edges just enough natural antialiasing. Deliver the same landscape 4-by-2 layout at the same proportions. No text, no dividing lines.

### 土堆与丘脊透明底独立导出

原稿编号 `exec-a8e8e4fe-c99c-440d-9169-571516124714`。

> Create a brand new clean transparent two-piece game sprite atlas using only the exact clay toy obstacle designs shown in the bottom middle and bottom right of the attached sheet. Perfectly square terrain tiles and colored terrain textures should be omitted from this new asset. LEFT half: one low broad rounded toy clay mound with the same smooth carved burnt-orange stones. RIGHT half: one single straight vertical toy ridge made of five chunky warm terracotta stones as seen in the reference, slightly overlapping, no base. Both pieces centered in their own equal halves of a strict 2-column, 1-row landscape sheet, similar top-down elevated lighting and scale. Exact alpha zero everywhere outside the objects. Genuinely transparent background with no white tint, studio floor, fog, edges or shadows outside the silhouettes. One object per half, wide gutters, no visible seams, no text.

</details>

## 预备棋子和未知格

- 绿、红两队各有士兵、坦克、导弹车、直升机、固定翼侦察机。ImageGen 补齐绿直升机、两队侦察机、红士兵和红导弹车，沿用既有在场棋子的设计。新增同阵营对应棋子作为预备素材。
- 八关的绿队开局统一朝右，红队棋子朝左。显式地图朝向可用于后续关卡，实际移动仍更新朝向。
- 问号格换成靛紫色的谜雾棋子。盖住时两种布置显示同一视觉，判断后再显示实际棋子或空地。
- 交付第三课可离线打开的本地候选和统一棋子素材。当前会话负责制作和验证，项目维护者验收。
- Chromium 八关离线回归通过。浏览器逐关核对绿右红左、移动后按路径更新朝向、两种隐藏布置在判断前用同一素材。候选 SHA-256 为 `095333b82b0048d4b5333c5f9c270d1bea1390e676099b100eb3c7a5e9553ba9`，与本机预览字节一致。
- 独立复核确认已开发关卡的移动和检查规则未改变。对照全部十枚棋子在浅底下的实际成像，核对新红队原图自带左朝向，现有红坦克和红直升机在舞台镜像朝左。整课规格记录了本次默认朝向修订，保留历史验收描述。

<details>
<summary>ImageGen 提示词和原稿编号</summary>

预备棋子原稿 `exec-e2446c0c-994d-493a-a370-b14cc376b455`。

> Create one production-ready 3-column by 2-row raster toy chess-piece extension atlas for the attached original children's Toy Brigade sprites. The attached image is only the style/proportion reference. Match its matte rounded molding, warm ivory raised trim, leaf green #4C8331, toy coral red #BD463E and warm subtle top-left lighting. All new pieces are friendly stylized toy game pieces, not real equipment, no scenery. Precisely equal cells, each object centered well inside its cell, no cropping between cells, no labels, grid, logos or background shadows. True transparent RGBA, exactly alpha zero outside the object silhouettes. Row 1 left: a GREEN helicopter, clearly facing RIGHT, a green recolor in the exact mold of the red round helicopter from the reference, with cream rotor and cream skids. Row 1 center: a GREEN fixed-wing toy scout airplane pointing RIGHT, a broad low-wing monoplane with a round ivory nose and one rounded cockpit, cute scale, broad wings fully in view, no rotor. Row 1 right: the exact same mold as the scout airplane at center, in coral RED and pointing LEFT. Row 2 left: RED soldier with cream band and coral helmet and uniform, full classic toy figurine on a small cream plinth, 3/4 view looking LEFT; the same sculpt and friendly toy face as the green soldier in the reference. Row 2 center: RED wheeled toy launcher cart pointing LEFT, equivalent mold to the green cart above in the reference, same cream wheels and rounded toy ornaments. Row 2 right: leave completely transparent and empty. Orthographic-like tabletop 3/4 perspective. View the green and red scout forms as a matched mirrored pair. Deliver a crisp asset atlas, not an illustration or layout preview.

红队朝向和透明底整理 `exec-66614b8c-bb27-47fe-960a-c365ec62bcab`。

> EDIT this existing 3-column x 2-row toy sprite atlas strictly, keeping the toy color palette, modeling, scale, five silhouettes and their center positions. Remove ALL colored glow and floor; every pixel outside tight toy silhouettes must be fully clear RGBA alpha zero. Keep upper row unchanged (left green helicopter facing right, center green scout plane facing right, right red scout plane facing left). In the lower row only, explicitly mirror the two objects HORIZONTALLY in place: the red soldier in the LOWER LEFT must look toward the LEFT edge of the atlas, with the visible face oriented left. The red launcher cart in the LOWER CENTER must point to the LEFT edge of the atlas, with its cabin and toy rockets on the left and the back wheel on the right. LOWER RIGHT remains completely blank with alpha 0. This is an atlas of physically molded classroom toy pieces, no text, no effects, no boxes, no outlines, no floor, matching the reference objects and row layout exactly. Do not arrange against a colored or dark background. Flat transparency around clean antialiased silhouettes is a critical production requirement.

未知格原稿 `exec-9226e787-985d-42e8-914e-e81a1e201ef7`。

> Generate one clean, isolated mystery chess-piece icon for the attached original children's toy-board app style. The reference supplies only materials and lighting. The mystery tile must be legible at 32 pixels: a rounded, low, square lavender-purple plastic game pedestal with a warm cream bevel, carrying one small upright deep-indigo toy mystery silhouette. The silhouette resembles a generic pawn under a smooth rounded shroud, with subtle two-tone lavender mist ribbons hugging the base. It must not resemble a soldier, tank, plane, helicopter, rocket, or specific team. Leave a broad calm blank front on the dark shroud, because the app will overlay a large light question mark on it. Do not render text, symbols or punctuation yourself. Keep it unmistakably distinct from rock, grass, and the toy red/green pieces. Matte molded material, small warm specular highlights from upper left, elevated table-top 3/4 view. Centered on a square canvas, generous margin, precise antialiased silhouette with true transparent background and no glow or specks outside the piece.

</details>

## 分组选关、红队问号卡和模块分类

- 第三课的选关弹窗按 ImageGen 稿扩展，分开显示教学关、正式关和挑战关。关号、题目、星星各占一行。挑战关当前只显示未开放状态。保留选关、关卡地图、关闭与返回本关。第 2 课沿用共用选关组件的默认外观。
- 未知格使用 ImageGen 立体红边卡片，正面叠加清楚的红色问号。两种布置在判断前使用同一张盖卡。
- 第三课模块分类每行最多四个。未选中用类别浅底和同色边框，选中后用类别实底。按钮高 24 像素、圆角 6 像素。
- Chromium 测得 1052×955 和 1024×768 下选关宽 840 像素、三组同屏。625 像素宽可查看全部分区，390 像素宽时说明区可滚动且标题与关闭、返回操作留在边缘。第三课和第二课八关离线回归的断言全部通过。
- 独立复核检查共享组件兼容性；本轮按复核补入当前关焦点和换关后标题焦点的验证。最终本机预览与离线文件 SHA-256 一致，为 `4905ec61cccfa65f022fc50a2a764f1b0edf645a51f4a7aad4ffb801b88d07aa`。

<details>
<summary>ImageGen 提示词与原稿</summary>

选关稿 `exec-501be12b-4179-41de-8489-d3c7923f47cf`，网页保留实际关号和星级。

> Design a high-fidelity frontend redesign of the attached original Toy Brigade / 玩具兵团 lesson-picker modal. Preserve the look of the custom course page behind the dim overlay, with forest green #4C8331 and clean warm white. Create ONE centered large modal around 820px wide in a landscape 1052x955 app viewport, with warm white rounded rectangular shell, warm copper outlines and a gentle tactile shadow. Original kid-friendly polished educational interface with tactile depth, not a branded copy. Header “选一关” with a small real close button. Organize three distinct sections STACKED VERTICALLY, never side by side or mixed: first “教学关” with THREE cards in one row on a subtle sage background, second “正式关” with FIVE cards in one row on a subtle cream/ochre background, third “挑战关” in its own compact muted panel with the status “暂未开放”, no fake selectable challenge card. Every level card contains EXACTLY THREE separately aligned lines (number / mission title / one line of stars), with ample vertical space: use “第 1 关” / “桥修好再出发” / one gold star, “第 2 关” / “坦克怎么没动” / one outlined star (the current card, outlined with a subtle green accent), “第 3 关” / “一条消息，两路出发” / one outlined star. Formal titles “打通渡口”, “双路开道”, “唯一一枚导弹”, “丘陵会合”, “山顶夺旗”. Use a single consistent font scale, small contrast between sections, rounded 12px card corners, clearer card labels. Footer with “关卡地图” secondary and “返回本关” green. UI screenshot only. No explanatory filler, extra controls, lanterns, side banners, brand marks, watermarks or unrelated imagery.

卡片原稿 `exec-28d5be68-612c-40cd-a588-c4205eefd54c`，导出到 [mystery-card.webp](src/assets/stage/mystery-card.webp)。

> Create a single clean, isolated game sprite for an original children's Toy Brigade checkerboard: a THREE-DIMENSIONAL mystery CARD associated with the coral red team. Front-facing overhead with only a slight tilt so it reads as a thin rigid square card with beveled corners, not a standing pawn or thick box. Warm ivory clean front face, thin coral red #BD463E border with rounded corners, a small secondary dark red side edge visible on the right and bottom to show tactile depth, small top-left highlights. Match the matte kid-friendly molded toy board game: soft ivory #F6EDD9, leaf green board theme, warm light. Keep the whole central 62 percent of the ivory face plain and blank so the web interface can put one large red question mark in that space. DO NOT draw the question mark, text, letters, colored haze, ambient floor shadow, grid, stick or any other object. Center the sprite in a square transparent PNG; true zero alpha exterior. Limit perspective so the mark is visually centered and very legible at 33 pixels. The shape should look like a face-up red-team clue card on a tabletop.

</details>

## 共用弹窗和中性棋盘

- 以「选一关」为样式基准，温白底、暖铜边框、居中标题、右上角关闭、可滚动正文和固定操作区集中在第 2 课的平台弹窗组件。第三课选关、学员菜单、任务说明和重置确认复用组件，第二课选关、学员菜单、任务说明、清空确认、订单和通关弹窗同步接入。
- 任务页与编程页共用棋盘渲染。可通行的陆地格用相近的两档灰色碎石纹，黄色土路只铺在小山格，蓝色河流、架桥标记和棋子单独绘制。
- 碎石纹由 ImageGen 生成，原稿 `exec-fc0353fa-6edd-4392-b155-2a10cb6d4ad5`，两块样本导出为 `gravel.webp` 和 `gravel-alt.webp`。生成提示要求正俯视、低对比、细碎石和中性灰，并避免把纹理画成会被误认作障碍的大石块。
- 独立复核后将家长菜单和第二课选关卡片统一到暖中性色，并恢复第二课通关按钮的居中。积木编辑器的提示、确认和输入也走共用弹窗。浏览器实际从右键菜单触发批量删除，验证默认聚焦取消、Esc 保留程序、确认后删除。
- Chromium 核对八关地形分类和离线运行，并在 390×500 像素视口核对任务说明仅滚动正文，关闭和返回按钮持续可见。第三课离线候选和本机预览内容一致，SHA-256 为 `697608bd15c68eea6d1c3fbf2908e2d04bd9e2a2fbe4b8f14ff5292fa68bb754`。
- 2026-12-03，项目维护者回复「1a」，接受上述候选中的共用弹窗和三类地面样式。

## 玩具兵团字标与两课模块图标

- 顶栏用「玩具兵团」四字定制字标，原稿 `exec-ffc0eb42-292f-4b10-bd1c-0ada8a791f85`。地图、任务和编程共用字标，辅助阅读使用课程名。核对了 390 到 1536 像素之间的七个宽度，字标与选关、导航、星数和学员菜单没有重叠。
- 逐项核对第二课 43 种和第三课 17 种程序模块，包含第三课广播、接收和条件的按关注册变体。两课的「开始」「重复」「如果」复用同一套图形。第三课重新绘制有立体层次的方向箭头和电台，分别标出发出、收到和报到；敌人判断使用红队头盔。
- 本机预览与离线文件的 SHA-256 一致，为 `69257b247d94b4ff9be71255c0877b6ecbc560c73c419a859a3210a1223724a1`。第三课八关离线回归通过，候选待项目维护者视觉验收。

### 字标的玩具对阵细化

- 按试玩反馈把塑料拼装块的切角和铆点融入四字，单在「兵」的底部做玩具履带，在「团」的边框嵌红色小旗。原稿 `exec-a6ca7d2f-8022-41f6-8df8-49fbca5e5a61`。
- 用实际顶栏检查了 390 至 1536 像素之间的七个宽度、地图／任务／编程入口和离线加载。本机预览与离线文件一致，SHA-256 为 `d60984ff2bc20e7f7fce17dc624f56f3d9895c36e29dbb9662ce8b08b40d3ab8`。
- 2026-12-03，项目维护者回复「1a」，接受玩具对阵字标，另提出顶栏比例和消息下拉框的细节调整。

### 顶栏比例与消息下拉框

- 字标的显示宽高各放大 20%。顶栏文字和星数复用正式关关卡按钮原有的响应式字号。1069 像素宽时，字标与关卡按钮的间距从约 9 像素增至 16 像素。空间较窄时顶栏分行，保留字标比例。
- 「广播」和「当收到」的消息下拉框使用稍深的金色底。模块栏和画布采用相同颜色。浏览器核对 13 个宽度、正式／教学／字号试点／地图入口及下拉消息选择。
- 本机预览与离线文件的 SHA-256 均为 `2f45fd0ebbb926e329c88efbf6aa5cda0251af6339a9304e15b54810c5d0aee9`。

### 模块栏边框与编程页字号

- 模块栏只由卡片绘制背景，积木滚动区透明，左右边框贯通。滚动条移到边框内，给长积木留出空间，并复核了窄屏及多角色关卡。
- 全部关卡的程序模块、我的程序、舞台题目和运行结果标题用字号规范的 18 像素档。任务背景、等待试跑提示和运行记录正文用 16 像素档。运行按钮实际高度为 53 像素。
- 1307×859 核对模块栏左右边框上、中、下都可见，并复测收起、展开和执行一步。离线候选 SHA-256 为 `0d3a3abd3fe614552f2db9dbb0409ea814508bc048326d5d0f5c62848fc78d67`。

### 每关固定一个「开始」

- 第三课每张棋盘由关卡指定首发角色。新画布只放该角色的「开始」，位置固定在泳道顶部。孩子可以在它下面接动作；重置后回到起点。迁移旧草稿时优先使用首发角色已有且启用的「开始」，保留它接着的程序和其他草稿。
- 验收覆盖八关首发角色、顶部位置、刷新、重置与取消、可连接、固定块的移动和删除保护，以及旧草稿、星星与现有关卡运行。当前会话负责实现与工程验证，项目维护者负责试玩验收。
- 首发角色为六关士兵，正式第 3 关「唯一一枚导弹」和正式第 4 关「丘陵会合」为坦克。进入编程时，等待试跑的提示指向实际首发泳道。
- 八关浏览器和离线回归通过。另用旧草稿验证，新补的空「开始」不参与执行，已有动作、星星和已通过的布置保留。候选与本机预览的 SHA-256 均为 `cb190811fd4b8b8bde33d9cfda174a3fd32253a41e3816ae78325df0f88d74c2`。
- 浏览器实测用右键菜单批量删除动作后仍保留固定「开始」。默认独立复核服务未返回结果，由另一会话只读复核八关配置及草稿、重置逻辑，未报告阻断问题。

### 教学第 1 关任务页字号样板

- 先在「桥修好再出发」应用已有字号档位并对照实际屏幕。任务页其余关卡的调整待样板验收。泳道角色标题栏的高度和圆角调整覆盖八关编程页。
- 样板的关名、区域标题、小节标题、正文与按钮、示例标签及棋盘坐标分别采用 28、22、18、16、14 和 12 像素。示例积木按可用空间缩放，字号上限为 14 像素。
- 截图所用 1309×955 视口中，泳道角色标题栏从 52.6 降到 42.1 像素，圆角约 12 像素。角色名随泳道内的可用宽度缩放，四泳道的长名称也保持单行。浏览器走查样板的五种视口、参考做法和去编程入口，第三课八关离线回归通过。
- 候选离线文件与本机预览 SHA-256 一致，为 `483810b0e4664b8f496535db58e712a79e075951ef97d8ab552b2b02258c8c28`。
- 2026-12-03，项目维护者回复「1a」，接受本节字号样板并授权将其应用到其余七个任务页。

### 八关任务页统一字号

- 任务页共用样板的 28、22、18、16、14、12 像素字号。积木示例按卡片宽度缩放，文字上限为 14 像素。参考做法和循环、条件流程图沿用正文与操作字号。
- 独立只读复核通过，核对了全关样式范围、编程页任务说明弹窗、示例缩放及任务页的滚动布局。
- Chromium 覆盖八关与 390×844、625×859、1024×768、1309×955、1536×1024 共 40 个组合。检查了长文本和示例未裁切，单栏可滚动到「去编程」，双栏的说明滚动不挪动任务卡和按钮。八关离线交互回归通过。
- 离线候选与本机预览 SHA-256 相同，为 `de693d9517afa2cb26fad9fc695551dc45a288f33e7eb1435f098e696df4db5a`。

### 教学第 1 关广播计数修正

- 本机复跑确认，正确架桥、坦克过桥后发「可以夺旗」、士兵到 C8 夺旗的程序被误判为广播超次数。判定现按消息名计数，要求「桥已修好」只发一次，允许坦克追加回执。
- 用原试玩程序复测已通过，并补测重复发「桥已修好」仍提示超次数。八关离线回归通过。离线候选与本机预览 SHA-256 一致，为 `9772ffbc5616f211307be629785bf0c60dcf293cbad84bb8ff8d3238fefc6579`。
