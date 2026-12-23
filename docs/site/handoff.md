# itsnot.school 旧版网站交接

> 当前官网请从[海岛版交接](island/README.md)开始。下文保留旧版实现和发布记录，价格、页面交互与代码入口均以新版为准。

更新于 2026 年 12 月 10 日。生产站由 [Richology/youth-ai-growth-graph](https://github.com/Richology/youth-ai-growth-graph) 的 `main` 分支触发 Vercel 部署。网站代码在仓库的 `site/`，本地开发见 [网站 README](../../site/README.md)。线上从 [itsnot.school](https://www.itsnot.school/) 访问。

## 旧版页面和交互

| 入口 | 当前行为 |
| --- | --- |
| [首页](https://www.itsnot.school/) | PC 优先的导航首页，包含参与计划、学员作品入口和默认显示的 Lucas 成长路线。 |
| [参与计划](https://www.itsnot.school/programs) | 成长诊断 ¥49、Awakening 六周小组第 000 期 ¥199、一对一导师计划 ¥4,980/月或 ¥59,760/年。咨询信息在当前套餐卡内展开。月付与年付使用现有页面的展示金额。 |
| [学员作品](https://www.itsnot.school/works) | 首屏是七张可点击的海报拼墙，下方列表按类型筛选。点击海报或卡片原地展开为可滚动的全屏详情，首屏可试玩游戏、打开工具、播放短剧或前往收听区，向下查看简介、署名和体验区。左上角「返回查看更多作品」或 Escape 缩回原位，保留列表位置和筛选状态，并暂停媒体。直接访问 `/works/<slug>` 也可查看同一份内容。 |
| [成长案例](https://www.itsnot.school/stories) | Lucas 的路线随页面直接显示，首页同样如此。左侧纵向雪道的进度和圆点跟随滚动，右侧依次呈现文字和实证素材，节点可以点击定位。参考的是 Marble 首页「Welcome to Marble」的纵向滚动段落。 |
| [我们怎么做](https://www.itsnot.school/approach) | 单独的栏目页面。 |
| [试卷版介绍](https://www.itsnot.school/mentor) | 原 v2 创造者计划落地页，已做桌面适配，从导师计划进入。 |
| [成长图谱](https://www.itsnot.school/graph?view=terrain) | 保留星图和地形视图及原有 URL 参数。 |

顶部四个栏目保留独立地址和浏览器历史。Astro ClientRouter 在同一文档里切换内容，导航下划线滑动，旧内容轻沉、新内容浮现。作品从封面放大约 540 毫秒、缩回约 430 毫秒。遮罩与新旧画面交叉淡化，原卡片始终留在底层，减少交接时的闪屏。保留系统「减少动态效果」设置。

Lucas 实证集中在 [growth-stories.ts](../../site/src/data/growth-stories.ts)。四站依次记录角色骨骼绑定、上线 30 关滑雪游戏 RidgeLine、提交 Aholo 黑客松、修订并发布 SlopeHop 路线教程。RidgeLine 和 SlopeHop 是两个项目。`/stories/ridgeline` 会转到 `/stories/lucas`，旧里程碑锚点保留。设计参考为 [Marble 首页](https://withmarble.com/)。

## 作品来源和待补资料

- 用户提供的《作品合集_7项完整版.zip》包含 4 款游戏、1 个工具、1 部短剧和 1 档播客。作品标题、简介和署名维护在 [works.json](../../site/src/data/works.json)，素材说明在 [portfolio-import.md](portfolio-import.md)。
- 《水星来信》可在站内播放。《岛岛几句》内嵌小宇宙第一期页面，也可用站内音频播放器收听。工具 Bili Tagger 链接到官网。
- 遗星远征、音律世界、Space Hopper、单词创世界有直达试玩入口。用户仍希望四款能在详情的小窗里试玩。Yoooov 的作品页和游戏运行地址都返回 `X-Frame-Options: SAMEORIGIN` 和 `frame-ancestors 'self'`，已用浏览器确认拦截。素材包没有游戏运行文件。接入小窗需要可部署的 HTML5 导出包，或 Yoooov 提供允许 `itsnot.school` 加载的嵌入地址。
- 《水星来信》和 Bili Tagger 的署名显示「署名待补充」。游戏和工具的封面保留 AI 宣传插画说明。新增学员记录时依据已提供的公开素材和可核实证据填写。

## 常用代码入口

| 修改内容 | 文件 |
| --- | --- |
| 首页、栏目、独立详情路径 | [site/src/pages](../../site/src/pages/) |
| 顶部栏与切页动效 | [SiteLayout.astro](../../site/src/layouts/SiteLayout.astro)、[navigation.css](../../site/src/styles/navigation.css) |
| 套餐金额、权益与咨询入口 | [ProgramCards.astro](../../site/src/components/ProgramCards.astro) |
| 作品海报墙、全屏动效与媒体 | [WorkShowcase.astro](../../site/src/components/WorkShowcase.astro)、[WorkViewer.astro](../../site/src/components/WorkViewer.astro)、[work-viewer.css](../../site/src/styles/work-viewer.css)、[WorkDetails.astro](../../site/src/components/WorkDetails.astro)、[WorkMedia.astro](../../site/src/components/WorkMedia.astro) |
| Lucas 封面、纵向雪道与记录 | [StoryCard.astro](../../site/src/components/StoryCard.astro)、[GrowthRoute.astro](../../site/src/components/GrowthRoute.astro)、[stories.css](../../site/src/styles/stories.css) |
| 网站功能回归 | [home.spec.ts](../../site/tests/home.spec.ts) |

## 开发、推送和验证

1. 用 `git status --short --branch`、`git worktree list` 和 `git fetch origin` 确认当前 checkout 和 `origin/main`。有未提交改动时保留它们。
2. 从仓库根目录进入 `site/`。用 `npm run dev` 起本地服务，然后运行 `npm run build` 和 `npm run test:e2e -- tests/home.spec.ts` 验证。用构建产物测试时，可在另一个终端运行 `npm run preview -- --host 127.0.0.1 --port 4321`。
3. 用户已授权每轮检查通过后独立提交并推送到 `main`，Vercel 会自动上线。Vercel 项目为 `richologys-projects/itnotschool`。
4. 用 `gh api repos/Richology/youth-ai-growth-graph/commits/<提交SHA>/status` 查看 Vercel 状态。发布后打开真实页面，按需用 `PLAYWRIGHT_BASE_URL=https://www.itsnot.school npm run test:e2e -- tests/home.spec.ts` 验证线上交互。

2026 年 12 月 10 日，`d840ae4` 已部署。线上通过了 4 项回归，覆盖顶部栏目切换、作品展开和缩回时的交叉淡化、手机尺寸下的七张作品卡、Lucas 默认显示及节点定位。使用 macOS Chrome 和 Playwright 验证。

## 本轮相关提交

| 提交 | 改动 |
| --- | --- |
| `0f26fc3`、`ba75cab` | 接入 v2，迁移到 PC 导航首页并保留试卷和成长图谱。 |
| `1d1348d`、`69a64d3`、`7f9f3f4` | 录入 7 项作品、拆分栏目、做 Lucas 四站及证据。 |
| `0448f82`、`5ea9afe` | 咨询原地展开、套餐布局、全屏作品与顶部栏动效。 |
| `9c58198` | 作品详情可滚动，加入署名、播放器、小宇宙节目页和试玩入口。 |
| `a8f72eb`、`9e5f03e` | 详情与封面同步淡入，初版滚动雪道。 |
| `36b0329`、`8c72cc4` | 放慢作品转场，Lucas 改为左侧贯穿页面的竖向雪道。 |
| `5ea6009`、`d840ae4` | 修复作品和栏目切换的闪屏交接，Lucas 成长路线默认显示。 |

## 2026-12-13 至 12-14：作品页书架、`/mentor` 换配色、首页导览卡

这几轮是从另一个项目目录发起的，完整交接记录在那边：`/Users/hehuo/clauddy/build/itsnot-school/HANDOFF.md` 的“2026-12-14 · 作品页书架”一节（GitHub 上是 itsnot-school 仓库的 `blender-r1` 分支）。这里只记要点。

- `/works` 上半屏是立体书架：`site/src/scripts/works-book-covers.ts` 画 7 本封面和书脊，`site/src/scripts/works-stage-gl.ts` 是 three.js 场景，`site/src/components/WorkStage.astro` 管 DOM 和交互。760px 以下、关闭动效或没有 WebGL 时显示平面书封。原来的 `WorkShowcase.astro` 已删除。
- `/mentor` 现在是 `site/public/mentor/index.html` 静态页，配套资源在 `site/public/home-v2/`，由 itsnot-school 仓库的 `tools/sync_site.py` 同步过来；`src/pages/mentor.astro` 已删除。
- 首页在参与计划下面加了四张导览卡（`index.astro` 的 `.explore-four`，样式在 `home.css` 末尾）。
- 提交：`52ee6a6`、`04bd46b`、`f5f1ccf`、`dfd7f66`、`747d064`。
- 已知未修：测试“tabs switch content”在 `/mentor` 的网址断言上失败。

