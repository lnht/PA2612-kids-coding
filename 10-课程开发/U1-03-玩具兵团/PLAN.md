# U1-03 玩具兵团

## 2026-12-05 课程套件迁移候选

第三课改从公共套件加载编辑、执行、页面外壳和编程区样式。11 关及现有草稿和星星通过离线回归。 见[套件迁移与验证记录](../lesson-kit/迁移与验证记录-V0.1.0.md)。

## 已验收基线

- 教学平台 V0.1.2 收录第 1、2 课。本课仍在开发，复用第 2 课的程序模块、编辑器、执行器、广播调度和离线构建。
- 2026-12-02，项目维护者在对话中回复「1a」，接受本地三角色样板 [u1-03-parallel-sample.html](u1-03-parallel-sample.html)。源码基线为 `fdfbb77`，验收文件的 SHA-256 为 `f968114794a951a8392266959c3e6bec3a18f0b418349b45cddb9c2f1b7632e5`。
- 同一轮试玩反馈是「坦克必须向下移动一格」。基线的「过桥」把下移和转向包含在一个模块里。这条反馈作为下一修订的需求，样板验收与修订验收分别记录。

## 2026-12-02 棋盘移动修订

**范围与交付**：在第 3 课的 4 行 8 列本地样板里显式拆开坦克下移、左转和过桥，交付修订候选与本计划的验证记录。课程目标仍用一条「桥已修好」广播启动坦克和直升机。

- 士兵先到第 3 行第 3 列架桥，再沿本行前进到第 6 列让出桥头，最后广播。
- 坦克收到后依次执行「前进 1 格」「左转」「过桥」「前进 2 格」。下移后停在第 3 行第 3 列，左转当步只改朝向，过桥沿同一行到第 5 列，最后经过士兵所在格，到第 7 列。
- 验收对照包括移除下移模块、移除转向模块、士兵占住桥头以及漏发广播。检查单步和连跑的结果一致，已启动的另一角色可继续完成自己的任务。
- 当前会话负责实现与自测，pi / deepseek/deepseek-flash 独立复核，项目维护者负责试玩验收。

### 验证与候选

- 在本目录执行 `node build.js` 生成 [u1-03-parallel-sample-grid.html](u1-03-parallel-sample-grid.html)，再执行 `node test.js`。使用 Chromium 以 1024×768 打开离线文件，单步、整段运行和真实拖拽均通过回归。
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

- 构建与自测在本目录运行 `node build.js`、`node test.js`。本地候选为 [u1-03.html](u1-03.html)，SHA-256 为 `ba1ad62f351fb38fa26241c08e8977e3359d51f9b4b5de8b93db442a3286cd28`。本机 HTTP 预览与离线文件字节一致。
- 第一关通过 Chromium 实测，练习程序漏发时坦克原地等待，拖入真实广播模块后坦克出发。参考程序逐步验证下移、原地转向、过桥、清敌和夺旗。上下移动整段坦克脚本后，单步与暂停续跑的动作记录相同。
- 第二关同一程序通过布置 A 和 B。另跑空地对照，确认「否则」直接通知士兵且导弹未消耗。规则测试覆盖未查看的问号、丘脊、导弹耗尽、空地发射及未清敌夺旗。
- Chromium 验证 1024、1203、1536 像素宽横屏，离线运行无页面异常或网络请求。旧三角色样板回归使用 `node test-grid-sample.js`。
- pi / deepseek/deepseek-flash 独立复核了棋盘、两条路线与播报逻辑。根据复核意见，把 C8 空地分支预接在初始程序中，并将丘脊放在实际生效的格边。教师和儿童真人试玩及 iPad 真机触控待验收。
- 使用第 2 课原有断言和当前共享源码，在临时目录重建验证，第 2 课浏览器回归通过。独立跟进复核确认 C8 预接分支和丘脊格边位置，未发现阻断。

## 2026-12-02 两关试玩修订

- 架桥后直接用「前进」过桥。四方向模块只改原地朝向；「发射炮弹」打坦克正前方相邻一格，山丘或丘脊会挡住炮弹。两关脚手架、参考程序、任务说明同步调整。
- 绿地配沙地、河流和山丘。敌方坦克和飞机显示为红色并朝左，终点使用立体红旗台。两课使用同一个顶部栏、选关和学员菜单组件、地图框架、程序模块编辑器和只读积木预览组件。
- 第 3 课两关 Chromium 离线回归通过，覆盖普通前进过桥、四方向不移格、朝错方向不能命中、丘脊挡炮弹、红军朝左、导航弹窗及旧模块草稿备份。第 2 课原有浏览器回归通过。
- 本地候选 [u1-03.html](u1-03.html) 的 SHA-256 为 `a45a0919a02000d5d4ecf9d4484e70fcaf145f1b23e304e8462e32877dfe90ab`。本机预览与离线文件一致，等待项目维护者验收。
- 独立复核覆盖两关脚本和共享顶部栏。根据复核补齐朝向棋盘外及遇到丘脊的炮弹反馈。三种横屏宽度对照检查了两课顶部栏的结构和选中状态。

## 2026-12-02 方向模块与编程区调整

- 两关改为「向上 N 格」「向下 N 格」「向左 N 格」「向右 N 格」。移动成功后角色朝向移动方向，旧「前进」和原地朝向积木已退出本轮工具箱。遇到不兼容的旧草稿时追加备份，载入新版练习起点。
- 敌我坦克使用相同显示尺寸。敌军及立体旗台直接显示在格内。编程区增加模块阴影、角色居中卡片、浅绿模块栏及更清楚的分隔。
- 本地候选 [u1-03.html](u1-03.html) 的 SHA-256 为 `34d9d7f7103cbff8286f9946fcce03f125ebc6fe1741c4e831e0cbc2067e169a`。本机预览和离线文件一致，等待项目维护者验收。
- 两关 Chromium 离线回归通过。验证了实际编辑格数、跨桥路径、桥面只在架桥后显示、敌我坦克同尺寸、立体旗台无框和文字，以及三种横屏尺寸下角色标题居中。已复核两关路线并逐项核对独立复核反馈。
- 2026-12-02，项目维护者回复「1a」，接受上述 SHA-256 对应的本地候选。舞台尺寸、模块栏开关与视觉设计作为下一轮调整。

## 2026-12-02 宽屏与视觉调整

- 来自 ImageGen 的界面稿采用浅绿工具栏、奶油色舞台边框和厚边按钮。试玩版保留现有共享页面结构，按界面稿调整视觉层次。
- 程序模块列的图标可展开或收起模块，收起后保留窄条，键盘可操作并保留焦点。
- Chromium 实测 1536 像素窗宽时，两关舞台栏从 503 增至 660 像素，棋盘从 459 增至 602 像素，内容总宽从 1324 增至 1512 像素。1920 像素窗宽下内容总宽为 1716 像素。1024 像素窗宽时，三角色关展开模块栏的舞台栏从 326 增至 356 像素，收起后从 365 增至 474 像素。
- 复核了图标开关、四种横屏宽度下的展开与收起、舞台和程序同屏及两关运行流程。独立只读复核未发现阻断。iPad 真机待验证。
- 本地候选 [u1-03.html](u1-03.html) 的 SHA-256 为 `a4ec2d98c5d32b729de8b36137b0b1634a83092a783aa0c2976c4a005cbdeb47`，本轮待项目维护者试玩验收。
- 浏览器批注修订。分类按钮移至工具栏下方，与角色泳道标题同排。Chromium 实测 1268 像素第一关和 1024 像素第二关的标题行均为 41 像素，第二关五个分类均为单行。四种横屏宽度的展开与收起及两关离线回归均通过。
- 含批注修订的当前候选 SHA-256 为 `081759cc620cc5d450ece18edbd1452938000134d56dfd5699d04535488b4d68`，本机预览与离线文件一致。

## 2026-12-03 平台候选配色

- 共享模板增加四个颜色变量。主色 RGB（76，131，49）用于主按钮与选中态。图标 RGB（219，199，153）用在奖励和常用导航图标上，细节用深棕描边。浅边框 RGB（245，237，208），大面积背景使用白色。
- 第 3 课在编程、任务和选关页试用该配色。Chromium 核对页面、顶部栏、编辑区标题、舞台和运行结果卡片的白底，以及主按钮、模块栏图标、舞台外框的 RGB。第 2 课原有浏览器回归和第 3 课两关离线回归均通过。
- 本地候选 [u1-03.html](u1-03.html) 的 SHA-256 为 `8946d73e7736965ff532b843246afd09fb3d2ad249425d01bbe4cd81f298614b`。待验收后再确定平台配色基线。
- 独立复核后将角色泳道的配色限定在第 3 课，并通过离线构建与实际浏览器样式确认共享颜色变量正确继承。

## 2026-12-03 标题与区域层级调整

- 平台候选配色增加结构色 RGB（150，125，57）。第 3 课以浅暖铜用于区域分隔及标题底，原色用于标题短标记。页面主表面为白色，运行主操作为 RGB（76，131，49）。
- 合并棋盘内外装饰框的视觉层级，去掉主要面板投影，简化泳道、分类与次要操作的边线。运行区域集中显示操作提示和结果。
- Chromium 核对统一标题色、主表面、绿色主操作及实际阴影，并通过四种横屏布局和两关离线回归。
- 当前候选 [u1-03.html](u1-03.html) SHA-256 为 `f96e335670c4c8dc704067924ac4d9f9b57ce37492e4dceeffdf62b96e6b1a3a`，本机预览与离线文件一致。

## 2026-12-03 B 稿网页验收

- 项目维护者选择绿色顶部栏的 B 稿。第 3 课使用 RGB（76，131，49）的顶栏和主按钮，以及白底、浅铜边线、立体胶囊控件。编程页按样稿把模块栏与泳道画布分成独立区域，保留分类行、共享编辑器和原有两关。棋盘内联河流纹理，保留实际坐标与关卡程序。
- 用 1536×1024 的同尺寸 Chromium 截图对照样稿。另检查两关在 981、1024、1203、1268、1536 和 1920 像素宽的横屏，展开和收起模块栏时，舞台、各角色泳道与运行按钮均可同屏查看。独立只读复核后调整画布网格边界、键盘焦点和分类按钮文字对比度。
- 第 3 课两关、旧三角色样板及第 2 课共享组件均通过浏览器回归。第 3 课离线单文件通过真实积木拖拽、参数修改、广播、单步和连续运行。iPad 真机触控待验收。
- 2026-12-03，项目维护者回复「1a」，接受第 3 课 B 稿网页实现，作为本课视觉基线。已验收的本地 [u1-03.html](u1-03.html) SHA-256 为 `0f29d474fefb58dae2027abba61d73b77bb1b5201899f979ef5c29e202cff96f`，与本机预览及重新构建的结果字节一致。

## 2026-12-03 整课任务包冻结

- 用户确认 1a，并明确正式关总规划扩展到 10 关。本轮目标是完成 3 个教学关和前 5 个正式关，正式 6—10 只做内容梯度规划。本地视觉与源码基线为 `4cb8c14`，保留「打通渡口」「唯一一枚导弹」原入口、玩法和存档标识。
- 完成标志为八关可独立选关、由任务页进入真实编辑器并完整通关。逐关配地图、练习起点、参考程序、分级提示和通关标准。交付整课教案、逐关规格、本地离线网页及复核记录。
- 验收覆盖错发、漏发、同一条广播的两个接收者、拖动整段程序、两个布置使用同一程序、两种回执顺序、单步和连跑、刷新恢复、离线运行和常用横屏布局。当前会话设计、实现、自测；pi / deepseek/deepseek-flash 独立复核；项目维护者最终试玩验收。
- 在第 2 课的三层与组装边界内复用现役组件，保留 B 稿、至少 8 列的棋盘和现行地图方向。后五关的实现、限时和动态挑战、平台发布及对外共享另行授权。

### 整课候选与验证

- 可玩三教学关、正式 1—5，共 13 星，独立选关并保留原两关的链接和浏览器存档。正式 6—10 的学习目标、编程任务和验收方向见 [SPEC.md](SPEC.md)，课堂流程和观察表见 [教案](../../02-课程体系/教案-U1-3-玩具兵团_V1.0.0.md)。
- 继续使用第 2 课的编辑器、模块形状、课程页面壳、编译与事件调度。世界层负责状态和动作，`src/levels/judge.js` 根据世界与执行记录判定关卡，组装层处理舞台、运行记录和存档。
- `node build.js` 和 `node test.js` 通过。Chromium 从任务页走通八关，并核对实际拖入积木、错发与漏发、两种错发修法、一条广播启动两个角色、上下拖动脚本、同程序切换布置、重复实际执行、山顶回执顺序相反且只发射一次。山顶单步与连跑的记录一致。刷新恢复 13 星和参考程序。离线运行无网页脚本异常或网络请求。
- 保留两关通过六种横屏检查。山顶关以 981、1024、1268、1536 像素宽核对四泳道、舞台与运行按钮；浏览器内实际查看了分组地图和四角色页。第 2 课共享组件浏览器回归和旧三角色样板的 `node test-grid-sample.js` 通过。
- pi / deepseek/deepseek-flash 独立核对八关的棋盘、剧情、程序和存档。根据复核，山顶关增加执行证据检查，明确要求在第二份回执触发的程序里完成判断并发射，绕过判断时给出专门提示。教学 2 接受任一端改对的做法。两个修订都加入浏览器回归。
- 本地 [u1-03.html](u1-03.html) 的 SHA-256 为 `41eb60b84e8e9516c507e626a096aad7ad45a31342df2b026ff27699bdace416`，与重新构建结果和本机预览字节一致。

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
- 本机预览和离线文件字节一致。候选 [u1-03.html](u1-03.html) 的 SHA-256 为 `537b881857150b2b94661e2b4b6fe4405409af3098092438bef56e0400f611ca`，待项目维护者试玩验收。iPad 真机触控待验证。

## 任务页试玩修订

- 按项目维护者反馈，确认「重置」后保留画布上已有的「开始」及其角色归属，清除其余模块并复位试跑。首次进入仍为空白。取消重置时保留现有程序。
- 两处「参考做法」共用分步文字提示，循环和条件用概念流程图辅助。完整程序只供工程回归。验收覆盖八关两处说明、重置取消和确认、已有「开始」的位置与角色、嵌套程序清除、刷新恢复和已得星星。
- 当前会话负责实现、自测和离线候选。pi / deepseek/deepseek-flash 独立复核，项目维护者试玩验收。
- 独立复核后补入试跑复位与取消对照。已停用的「开始」保留原状态，执行时提示孩子先启用。缩短窄栏条件分支文案。
- Chromium 回归覆盖八关通关、两处参考一致、重置取消和确认、两个角色的「开始」及其纵向位置、嵌套清除、刷新恢复和保留星星。另在 1024×768 与 625×859 核对流程图排版。
- 本机预览和离线文件字节一致。候选 [u1-03.html](u1-03.html) 的 SHA-256 为 `8017a44330a817a19c8354c6b4e10e687c5f22d44ef31e1d5f27e5a9db24fc46`，待试玩验收。

## 正式第 4 关字号试点

- 项目维护者要求先在「丘陵会合」看效果。范围为该关任务页、编程页、任务说明和进入该关时的顶栏。文字按 28、22、18、16、14、12 像素分档，正文统一 16 像素。积木按实际显示字号核对。
- 交付同一离线 HTML 的关内试点，供项目维护者对照试玩。当前会话实现与验证，核对 1024×768、1536×1024 和窄窗，走查正式第 4 关两种布置及切到其他关恢复原字号。
- Chromium 实测两个横屏尺寸的积木文字分别为约 12.3、14 像素。六个分类均用 14 像素并维持单行，两条泳道和棋盘同屏。任务页、编程页和弹窗实际字号一致于各自的用途等级。另核对 625×859 窄窗及切换其他关、返回地图后退出试点。
- pi / deepseek/deepseek-flash 独立只读复核确认试点按关卡生效。复核提示检查模块栏与泳道边界，已在不同窗口宽度和模块栏展开、收起状态核对。
- 构建、八关浏览器回归和 `git diff --check` 均通过。本机预览与 [u1-03.html](u1-03.html) 字节一致，SHA-256 为 `271aa1a8159343e9c03c07d7ab3a80cac58acda54e7b1ad60d533d7a8123de15`。待项目维护者确认视觉效果。

## 分类、模块库与第 4 关标题修订

- 分类颜色沿用对应模块类别，未选择使用空心，已选择使用实心。「全部」为主题绿 RGB（76，131，49）。正式第 4 关编程页的舞台名、运行结果和编辑区标题同为 18 px，程序模块标题加竖线。
- 将现有 Blockly 模块定义接口、颜色、图标和分类表现抽至课程目录之外的 [统一程序模块库](../program-modules/)。第 2、3 课使用同一份源码。已有位图原样迁移。第三课此前缺图标的重复、分支和条件从现有资产选用。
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
