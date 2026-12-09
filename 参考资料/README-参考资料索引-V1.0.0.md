# 参考资料索引

## 这个目录是干什么的

存放**外部原始资料**——标准全文、官方课程包、教师手册这类"别人做好的、我们直接拿来用"的东西。

和 `01-知识体系/` 的分工：

| | 内容性质 | 出了问题找谁 |
|---|---|---|
| `01-知识体系/` | 我读完之后的**消化笔记**（中文、有取舍、有我的判断） | 可能是我理解偏了 |
| `09-参考资料/` | **未经加工的原文**（多数是英文原件，个别是官方材料的中译） | 只看原作者 |

保留原文的意义在于：我的笔记一定会有理解偏差和简化，随时可以回到原文核对。尤其是设计教案时对某条标准的具体措辞有疑问，必须查原文而不是查我的摘要。

## 目录结构

```
09-参考资料/
├── CSTA-2017/
│   └── CSTA2017-标准原文表-EN.xlsx
├── CAL-Tufts/
│   └── CAL-AnimatedGenres-K2原版课程包-EN.pdf
├── CAL-动画类型课程-K2中文版-V1.0.0.md      ← 上面那份 PDF 的中文译本，按课节读
└── README-参考资料索引-V1.0.0.md   ← 本文件
```

---

## 0. CAL 动画类型课程 · 中文版（先读这份）

| 项目 | 内容 |
|---|---|
| 文件名 | `CAL-动画类型课程-K2中文版-V1.0.0.md` |
| 大小 | 33 KB |
| 是什么 | 同目录 `CAL-Tufts/CAL-AnimatedGenres-K2原版课程包-EN.pdf` 的**中文全译**，保留课节结构 |
| 为什么有用 | 英文 PDF 排版密、术语多，备课时按课节查中文版快得多；有疑义再回英文原件核对措辞 |
| 结构 | 三模块（拼贴画 / 故事 / 游戏），每模块两单元：介绍课 + 自主创作课 |
| 关键结论 | 5–7 岁适用 ScratchJr；六周、每周两次、每次一小时；"有力思想"优先于具体软件技能 |
| 来源 | 塔夫茨大学 DevTech 研究组（Marina Bers）。这是中文翻译，原作见 [CAL 原版课程包](https://www.scratchjr.org/curricula/animatedgenres/full.pdf)，采用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| 加入日期 | 2026-11-30（此前只在云盘，本地缺） |

---

## 1. CSTA K-12 计算机科学标准（2017 修订版）

| 项目 | 内容 |
|---|---|
| 文件名 | `CSTA2017-标准原文表-EN.xlsx` |
| 大小 | 41 KB |
| 发布方 | Computer Science Teachers Association (CSTA)，与 ACM、Code.org 等联合制定 |
| 版本 | Revised 2017（当前仍是 K-12 领域引用最广的版本） |
| 许可 | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)。使用和署名依据 [CSTA 2017 官方标准](https://csteachers.org/2017standards/interactive/) |
| 官方主页 | https://csteachers.org/k12standards/ |
| 归档日期 | 2026-11-23 |

### 表里有什么

单 sheet，121 行（1 行表头 + **120 条标准**），9 列：

| 列名 | 含义 | 完整度 |
|---|---|---|
| `Identifier` | 标准编号，如 `1A-AP-10` | 120/120 |
| `Level` | 学段：1A / 1B / 2 / 3A / 3B | 120/120 |
| `Grades` | 对应年级，如 `K-2` | 120/120 |
| `Standard` | **标准正文**（一句话陈述，这是核心） | 120/120 |
| `Clarification` | 补充说明：这条标准具体指什么、不指什么 | 114/120 |
| `Concept` | 五大概念领域之一 | 120/120 |
| `Subconcept` | 子概念 | 120/120 |
| `Practice` | 七大实践之一 | 120/120 |
| `Subpractice` | 子实践编号，如 `1.1` | 120/120 |

按学段的数量分布：

| 学段 | 对应年级 | 条数 | 适用年龄或阶段 |
|---|---|---|---|
| **1A** | K–2 | 18 | 5–7 岁 · 课程体系阶段①② |
| **1B** | 3–5 | 21 | 8–10 岁 · 阶段③④ |
| **2** | 6–8 | 23 | 11–13 岁 · 阶段⑤⑥ |
| 3A | 9–10 | 30 | 14–15 岁 |
| 3B | 11–12 | 28 | 16–17 岁 |

### 怎么用

**别通读。** 120 条读下来只会记不住。按需查，三种查法：

1. **按学段筛** —— 打开自动筛选，`Level` 选 `1A`，看到的就是当前阶段相关的全部 18 条。这是最常用的。
2. **按概念域筛** —— `Concept` 只有 5 个值（Computing Systems / Networks and the Internet / Data Analysis / Algorithms and Programming / Impacts of Computing）。想确认"这个话题在 K-2 该不该讲"，筛一下就知道。
3. **按编号反查** —— 教案里写了 `1A-AP-10`，直接在 `Identifier` 列搜。

⚠️ **最容易踩的坑**：`Standard` 列的措辞非常克制，经常出现 "with guidance"、"collaboratively"、"simple" 这类限定词。这些词不是客套，是**难度的天花板**。比如 `1A-AP-10` 原文限定只有 sequence 和 simple loop，就意味着 K-2 不该引入条件判断和变量。设计教案时要盯着这些限定词，别按大人的理解拔高。

### 配套的中文笔记

`01-知识体系/CSTA标准概览-V1.0.0.md` —— 我把 1A 的 18 条全部译成中文，并标了 5 条最容易被忽略的标准。读原文嫌累的时候先看这个，但**做教案时请以原文为准**。

---

## 2. CAL「动画体裁」K–2 课程包

| 项目 | 内容 |
|---|---|
| 文件名 | `CAL-AnimatedGenres-K2原版课程包-EN.pdf` |
| 大小 | 380 KB，23 页 |
| 正式名称 | *Animated Genres: Classroom Curriculum for Grades K-2* |
| 作者 | Developmental Technologies (DevTech) Research Group, Tufts University |
| 负责人 | Marina Umaschi Bers 团队 |
| 许可 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。原作见 [CAL 原版课程包](https://www.scratchjr.org/curricula/animatedgenres/full.pdf) |
| 成文时间 | 2015-03（文档元数据显示为 "ScratchJr Curriculum" 工作稿） |
| 归档日期 | 2026-11-23 |

### 里面有什么

这是 CAL 体系里**唯一一份我能拿到完整原文**的课程包，也是判断 CAL 具体怎么上课的最佳样本。

结构：**3 个模块 / 8 课详细教案 / 3 个学生创作项目**，每课 1 小时（对我们是超长的，需要压缩到 40 分钟）。

| 模块 | 主题 | 课次 | 学生项目 |
|---|---|---|---|
| Module 1 | Interactive Collage（互动拼贴） | Lesson 1–4 | Collage |
| Module 2 | Interactive Story（互动故事） | Lesson 5–8 | Story（2 课时） |
| Module 3 | Game（游戏） | Lesson 1 | Game |

8 课的知识递进（这个顺序本身就是一份教学设计范本）：

1. Instructions, Sequencing, and an Introduction to ScratchJr
2. Motion
3. Green Flag, End Block, Choosing Characters
4. Choosing Backgrounds and Review Multiple Characters
5. Speed
6. Numbers and Repeating Sequences
7. Speech Bubbles, Sounds, Pages, and Wait For
8. Start on Bump, Start on Tap, Send and Receive Messages, Stop

注意第 1 课 —— 它整个建立在一个叫 **Simon Says / Program the Teacher** 的活动上：孩子发指令、老师当机器人执行。这和本项目 `02-课程体系/U1-01-指挥小车/教案-V1.3.0.md` 的设计几乎撞车，是一个很强的交叉验证。

每课的教案都含：分钟级时间分配、教师原话参考（"The teacher should say..."）、常见问题与应对。**写中文教案时，这份 PDF 的结构可以直接套。**

### 配套的中文笔记

`01-知识体系/CAL体系通读-V1.0.0.md` —— 我把这份 PDF 连同 CAL 的四个理论框架、6C's、单元组织方式一起做了 2 小时通读路径，含官方 Lesson 1 的完整分钟级拆解。

---

## 未能获取的资料（避免重复踩坑）

记下来是因为这些坑我踩过一次，下次别再花时间：

| 想拿的东西 | 现象 | 原因 |
|---|---|---|
| `CAL-ScratchJr-Emergent-Full.pdf`（非读者版课程包） | 下载得到的 15 KB 文件实为 HTML | 站点用 Google Sites 承载，直链需要 JS 渲染 / 重定向，`curl` 拿不到真文件 |
| `CAL-ScratchJr-Reader-Full.pdf`（读者版课程包） | 同上 | 同上 |
| `roadmapK.pdf`（CAL 幼儿园路线图） | 下载得到 3 KB HTML | 同上 |
| Animated Genres 的 Google Docs 原文 | `export?format=txt` 返回空；网页抓取报 fetch failed | 需要登录态，公开抓取被拦 |

**结论**：想再拿 CAL 的其他课程包，用浏览器手动下载，别用命令行直链。

---

## 待补充的资料

按优先级排，用到时再补，不必现在囤：

1. **《编程：儿童的游乐场（第二版）》**（陈翠 译）—— CAL 理论源头，`编程游乐园-导读-V1.0.0.md` 里建议只精读 4 章。纸质书或电子版，需要你买。
2. **Matatalab 4–6 岁课程手册**（Level 1–4，共 80 课，每课含教案 PDF + PPT + 评价表）—— 决定买硬件后再要，官网/经销商提供。
3. **ScratchJr 官方教师指南** —— ScratchJr 官网有免费 PDF，等阶段①正式开始用 iPad 时再下。
4. **《义务教育信息科技课程标准（2022 年版）》** —— 国内课标，用来对照本土化程度。教育部官网可免费下载。

补进来时请同步更新本文件的对应小节，并在文件名保留来源和年份。
