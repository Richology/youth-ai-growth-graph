# 海岛版维护说明

适用范围为 Richology/youth-ai-growth-graph 中的 site/ 海岛页面。本文供交接使用，仓库原有 AGENTS.md 保留。开始前阅读[交接首页](README.md)和[设计系统](DESIGN.md)，检查当前分支、最新提交和未提交改动。

## 修改边界

- 正式站从 GitHub main 经 Vercel 发布到 www.itsnot.school。ChatGPT Site 是独立预览副本，两边不会自动同步。维护正式站请在 Astro 仓库改动。
- 保持首页、/programs、/approach、/works、/stories 独立可直接打开。保留 /how 别名、/graph、/mentor、已有作品与故事详情链接。改路由时同步检查 src/pages、src/island/main.js 和导航。
- 简介、作者和链接以 site/src/data/works.json 为准，未提供的署名、年龄和经历留空。保留游戏和工具封面的 AI 插画说明。报价、赠品和名额以负责人确认的信息为准。
- 书架测试要覆盖拖动、左右键、打开、Esc 返回和媒体停止。保留无 WebGL 以及减少动态效果时的 CSS 模式。Lucas 地图的五个站点可点击切换，照片可放大关闭。
- 全站基础样式见 src/island/style.css。新栏目样式按模块限定选择器，避免影响图谱和试卷页。

## 验证与发布

在 site/ 运行以下命令。macOS 测试默认使用系统 Chrome，其他平台可先运行 npx playwright install chromium。

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4388
```

另开终端，在 site/ 执行以下命令。

```bash
PLAYWRIGHT_BASE_URL=http://127.0.0.1:4388 npm run test:e2e -- tests/home.spec.ts
PLAYWRIGHT_BASE_URL=http://127.0.0.1:4388 npm run test:e2e
git diff --check
```

构建目录为 site/dist。勿提交依赖、构建产物、测试录像或密钥。一次改动对应一个可回退的提交。合入 main 会部署正式站，交接本身不授予仓库或 Vercel 写权限。发布后核对目标提交的 Vercel 状态及 GitHub Actions 结果，并检查正式域名。

```bash
PLAYWRIGHT_BASE_URL=https://www.itsnot.school npm run test:e2e -- tests/home.spec.ts
```

若要回退，确认有问题的提交和后续依赖，使用 git revert 生成逆向提交，按同一流程构建、验证、发布。
