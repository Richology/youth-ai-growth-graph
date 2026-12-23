# 网站更新与部署

- 维护官网时先读[海岛版交接](docs/site/island/README.md)、[维护说明](docs/site/island/AGENTS.md)和[海岛设计系统](docs/site/island/DESIGN.md)。[旧版交接](docs/site/handoff.md)仅供历史追溯。

- 用户要求（2026-12-10）：网站每轮更新完成并通过必要验证后，及时提交并推送到 `main`，沿用现有 Vercel 集成部署到 `itsnot.school`，无需逐次确认。
- 每轮使用独立 commit，保留可回退记录；部署后检查线上页面和相关入口。
- 保留 `/graph` 成长图谱，以及 `/mentor` 试卷风格的创造者计划详情页。
- 用户要求：顶部导航各 tab 分别使用独立页面（`/programs`、`/works`、`/stories`、`/approach`）；`/mentor` 试卷页仅作为导师计划中的一个入口，不作为这些栏目共同的落点。
- 7 项作品的资料位于 `site/src/data/works.json`。沿用提供的简介与链接，不补写未提供的作者年龄或创作经历。游戏和工具封面为 AI 宣传插画，展示时保留说明。
- 海岛版的套餐咨询跳到本页微信联系区。Lucas 案例通过五站雪道切换，照片支持放大。书架打开作品详情后，关闭时返回原书并暂停媒体。保留减少动态效果和 WebGL 不可用时的平面模式。
