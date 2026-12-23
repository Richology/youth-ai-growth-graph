# It’s Not School · 海岛版交接

正式站 [www.itsnot.school](https://www.itsnot.school/) · [GitHub 仓库](https://github.com/Richology/youth-ai-growth-graph) · [这份交接对应的版本 10aeb8c](https://github.com/Richology/youth-ai-growth-graph/tree/10aeb8c7a02f6d386f10735aec9874cb0eceec33)

设计同事先看 [海岛设计系统](DESIGN.md) 和 [十张桌面、手机截图](screens/)。开发同事先看 [维护说明](AGENTS.md)。[网站源码](../../../site/)和[成长图谱设计规范](../../../DESIGN.md)也在本仓库。仓库旧交接中关于海报墙、滚动雪道、月付价格和原地咨询的描述已过时。

![正式版首页](screens/home-1440.jpg)

## 运行正式站

安装 Node.js 24 和 Python 3.12，从仓库根目录保留完整目录结构。网站构建会读取上级目录的图谱数据和脚本。

```bash
git clone https://github.com/Richology/youth-ai-growth-graph.git
cd youth-ai-growth-graph/site
npm ci
npm run dev
```

打开终端显示的本地地址，通常是 http://localhost:4321 。若只需复现截图，可在安装依赖前执行 `git switch --detach 10aeb8c`。日常开发从最新 main 新建分支。

## 先找对文件

下表路径相对于 [site/](https://github.com/Richology/youth-ai-growth-graph/tree/10aeb8c/site)。Astro 负责各路由的 HTML 外壳，海岛页面由浏览器端 JS 渲染。

| 需求 | 修改入口 | 一起检查 |
|---|---|---|
| 首页、导航、页脚、微信、FAQ | src/island/main.js | 页脚出现在全部海岛页面，二维码在 public/img/wechat.jpg |
| 报价和权益 | main.js 的 plans、programs()、change() | 首页和 /programs 共用。首批优惠条件、周期及六周小组期数需同步核对 |
| 学生作品 | src/data/works.json、public/portfolio/ | src/island/books/ 下的 index.js、stage.js、stage-gl.js、book-covers.js。新增作品要查计数、封面和测试中的数字 7 |
| Lucas 雪道 | src/island/story.js 的 stops、points、trail | 文字、图片、定位和路径一起改。独立 /stories/lucas 另读 src/data/growth-stories.ts |
| 我们怎么做 | src/island/how.js | /approach 和 /how 共用，作品样例单独配置 |
| 标题、描述、图标 | src/layouts/Island.astro、src/pages/ 各入口 | main.js 还会设置浏览器标题 |
| 试卷和成长图谱 | public/mentor/index.html、src/pages/graph.astro | 维持独立风格，保留图谱 URL 参数 |

## 验收状态

10aeb8c 已发布到正式域名。针对构建预览和生产域名的 9 项网站测试均通过。[同一提交的 GitHub Actions](https://github.com/Richology/youth-ai-growth-graph/actions/runs/51284641124) 记录了 18 项通过、10 项失败，分别为图谱 8 项、水面动效 1 项、旧链接检查 1 项。最后一项在 /mentor/ 收到非成功响应。CI 用开发服务器，构建预览和生产环境能访问该路径。建议先比较这两个环境的静态目录路由，再单独排查图谱初始化和加载超时。原因尚未确认。

游戏和播客依赖外部平台。首月、季度优惠请向负责人核实剩余名额，六周小组请核实当前期次。参考站装饰图的商用授权尚未确认。学生照片、作品和导师微信资料请按既有发布范围使用。
