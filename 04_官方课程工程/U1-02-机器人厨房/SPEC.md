# U1-02 课程规格

基础关规格以教学平台 V0.1.2 为起点。第 8 关优化及十站进阶见后续章节。

| 关卡 | 验收条件 | 星级 |
|---|---|---:|
| 1 汉堡包 | 底面包、肉饼、生菜、芝士、顶面包按顺序叠放并装盘 | 1 |
| 2 蛋炒饭 | 米饭和鸡蛋下锅，用同一块「重复 8 次」执行八次翻炒，再装盘 | 1 |
| 3 炒鸡蛋 | 同一程序用「重复到 蛋变金黄色」处理小份和大份，自动检查另一份 | 2 |
| 4 西红柿炒蛋 | 鸡蛋炒到金黄后盛出，西红柿炒到软后倒回鸡蛋、混匀并装盘，两段循环都实际执行 | 2 |
| 5 回锅肉 | 用条件循环煮好整块肉，捞到砧板切片，再放回锅用条件循环炒到卷起并装盘 | 3 |
| 6 甜咸订单 | 先炒蛋到金黄，再让同一份程序用「如果／否则」根据运行中所选口味调味并装盘 | 3 |
| 7 两份炒蛋餐盒 | 外层重复两次完整的备料、炒制和装盒。内层按鸡蛋颜色停止，一次运行交付两盒 | 3 |
| 8 创意菜 | 两种以上不同食材炒熟或焖熟，装盘并起菜名 | 3 |

课程地图支持直接进入八关。「任务」提供说明、片段和参考做法，「编程」提供模块编辑、运行、单步、定位提示和清空。通过后可以继续本关或进入下一关，第 18 关完成后默认返回关卡地图。

浏览器存储包含各关程序、星星、最近关卡和最近一次命名的菜。兼容已有 `robot-kitchen.u1-02.v1` 存档的行为由 `src/progress.js` 和回归用例维护。同一个存储环境内重开时检验程序和星星是否恢复。

## 创意菜候选

构思入口用于让孩子在编程前选食材、炒或焖，以及一个自己的变化。完成条件沿用至少两种食材、熟化、装盘、命名。开放鸡蛋金黄、西红柿变软和肉片卷起作为停止条件。程序查询甜咸订单时，需以正确的单次调味交付。

## 世界美食大赛

第 9 关在任务双栏上方显示比赛邀请函。「本关任务」包含当站目标、旅行插画、国家介绍和美食介绍。国家介绍包含卡通地图及地理文化短文。美食介绍以菜名作标题，说明口味、材料、做法和注意事项。「任务帮助」提供小课堂及默认收起的「参考解法」。小课堂按关说明循环或分支要看的状态、适用例子及一个可以在试跑前回答的问题。展开参考解法后显示完整的文字步骤和流程图。第 16、18 关的自选做法在「本关任务」内。所有关卡可从课程地图直接进入。

| 关 | 地区与菜品 | 两种试跑和关键判定 |
|---|---|---|
| 9 | 日本 · 饭团 | 一次运行中问三位顾客，每位可自由选择鲑鱼或梅干。分支在循环内，交到正确馅料即可。 |
| 10 | 越南 · 鲜春卷 | 一次运行处理两张厚薄不同的米纸，运行时按顾客选择包对虾或豆腐。 |
| 11 | 印度 · Dosa 薄饼 | 冷锅或热锅。连续两张，锅温合适才摊，边翘才揭。 |
| 12 | 土耳其 · 奶酪薄饼 | 两种厚薄顺序。每张两面各等到金黄，之间只翻一次。 |
| 13 | 意大利 · 那不勒斯披萨 | 右侧炉火更旺。送入披萨，发现右半边更熟时立刻转半圈，随后每次烤 5 秒并再检查，两半熟了才取出。另自动检查火力均匀的场景。 |
| 14 | 摩洛哥 · 蔬菜粗麦粒 | 两种熟成顺序。粗麦粒蒸后拨松，麦粒和蔬菜分别及时出锅。 |
| 15 | 塞内加尔 · 鱼饭 | 两种鱼块大小、汤量。鱼菜分别及时取出，补足汤底，放一份米，再煮到米饭吸足汤，最后合成一盘。 |
| 16 | 秘鲁 · 夹馅土豆冷盘 | 泥偏干或适中。保留孩子选的馅和形状，用「重复 2 次」铺对三层并连续脱模两份。 |
| 17 | 墨西哥 · 软玉米饼塔可 | 一次运行问四位顾客，每单独立选择馅料和辣度，不串单。 |
| 18 | 巴西 · 芝士面包 | 冷炉两单或暖炉加单。保留孩子选的大小和变化，用条件循环处理盘数、每盘数量与火候，最后起名。 |

「如果／否则」要填条件和两个分支；某一边无需改变厨房状态时，用「什么也不做」。它不推进火候、模拟时间或出餐进度。旧版「看一眼」类模块随旧草稿继续运行。

十个进阶关均为 3 星。点一次运行即可得到完整结果。菜单关在程序走到订单时请孩子扮演顾客；第一次出餐成功后，用量或设备状态类关卡会自动检查另一种条件。过关后保存星星、程序和自选做法；决赛另存作品名。所有烹饪状态与时长为游戏模拟。

## 任务页文化资料与地图来源

地图按 Natural Earth 1:50m Admin 0 Map Units v5.1.2 的公共领域轮廓绘制。地图用于认识旅行站点，点位为大致位置，省略部分小离岛。任务页只保留课内导航。

| 国家 | 地点及文化 | 美食 |
|---|---|---|
| 日本 | [富士山](https://www.japan.travel/en/fuji-guide/mt-fuji-more-than-a-mountain/) | [日本农林水产省的饭团](https://www.maff.go.jp/e/policies/market/japan-cuisine/japan/7/index.html) |
| 越南 | [湄公河水上市集](https://vietnam.travel/things-to-do/chasing-floating-flavour-mekong-deltas-floating-markets/) | [越南旅游局](https://vietnam.travel/things-to-do/10-delicious-vietnamese-rolls/) |
| 印度 | [泰米尔纳德邦的海岸神庙](https://www.incredibleindia.gov.in/en/tamil-nadu/mamallapuram/shore-temple) | [印度旅游局](https://www.incredibleindia.gov.in/en/tamil-nadu/chennai/a-foodies-guide-to-trying-local) |
| 土耳其 | [卡帕多奇亚的岩谷](https://goturkiye.com/branding/press-releases/autumn-brings-out-the-best-of-cappadocia) | [土耳其文化和旅游部](https://www.ktb.gov.tr/EN-99062/gozleme-with-cheese.html) |
| 意大利 | [那不勒斯的披萨手艺](https://ich.unesco.org/en/Decisions/12.COM/11.b.17) | [那不勒斯披萨协会](https://www.pizzanapoletana.org/public/pdf/Disciplinare_AVPN_2022_en.pdf#page=3) |
| 摩洛哥 | [摩洛哥的海岸、山脉和沙漠](https://www.visitmorocco.com/en/discover-morocco/geography-morocco) | [联合国教科文组织](https://ich.unesco.org/en/decisions/15.COM/8.b.14) |
| 塞内加尔 | [圣路易岛](https://whc.unesco.org/en/list/956) | [联合国教科文组织](https://ich.unesco.org/en/RL/ceebu-jen-a-culinary-art-of-senegal-01748) |
| 秘鲁 | [安第斯山地的土豆](https://www.peru.travel/experiences/parque-de-la-papa) | [秘鲁旅游局](https://www.peru.travel/stories/hurrah-the-peruvian-potato-learn-about-4-emblematic-peruvian-potato-based-dishes-where-they-come-from) |
| 墨西哥 | [墨西哥节日剪纸](https://nemd.aprende.gob.mx/contenido/recurso/papel-picado/) | [联合国教科文组织](https://ich.unesco.org/en/RL/traditional-mexican-cuisine-community-family-and-communal-00400) |
| 巴西 | [奥鲁普雷图老城](https://whc.unesco.org/en/list/124/) | [米纳斯吉拉斯州政府](https://www.agenciaminas.mg.gov.br/noticia/pao-de-queijo-compoe-as-mesas-dos-convidados-do-madrid-fusion-75848) |

选关卡片的国旗使用 [country-flags 公共领域素材](https://github.com/hampusborgos/country-flags/tree/c09927e63705529bbf59ca6684cd9b23225dddad)。秘鲁采用红白红、中央不加国徽的民用国旗图样，参照[秘鲁政府的说明](https://www.gob.pe/institucion/munisantaeulalia/normas-legales/5708055-004-2024-mdse-h-l)。国旗随交付 HTML 内联。
