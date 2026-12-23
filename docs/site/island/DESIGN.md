# It’s Not School · 海岛设计系统

本页记录 [10aeb8c 的实际样式](https://github.com/Richology/youth-ai-growth-graph/blob/10aeb8c/site/src/island/style.css)。颜色和尺寸目前直接写在 CSS 中。下表是交接用的对照表，代码中尚未抽取统一变量，也没有配套 Figma 组件库。

## 视觉样本

| 页面 | 桌面 1440 × 900 | 手机 390 × 844 | 核心交互 |
|---|---|---|---|
| 首页 | [桌面](screens/home-1440.jpg) | [手机](screens/home-390.jpg) | 工坊进书架，灯塔进成长案例 |
| 参与计划 | [桌面](screens/programs-1440.jpg) | [手机](screens/programs-390.jpg) | 切换首月、季度、年度，咨询滚到微信区 |
| 我们怎么做 | [桌面](screens/approach-1440.jpg) | [手机](screens/approach-390.jpg) | 舷窗换作品、首次体验路线、工具实证 |
| 学生作品 | [桌面](screens/works-1440.jpg) | [手机](screens/works-390.jpg) | 木架选书、打开内容、回到原书 |
| 成长案例 | [桌面](screens/stories-1440.jpg) | [手机](screens/stories-390.jpg) | 五站雪道、项目截图、试玩入口 |

![书架](screens/works-1440.jpg)

## 用色和材质

| 用途 | 实际取值 | 位置 |
|---|---|---|
| 深棕墨色 | `#432D26` | 默认文字 |
| 海图蓝 | `#97D8F8` | body 叠加 bg_blue.svg，右下对齐、铺满 |
| 羊皮纸 | `#FFF1D3` 到 `#EFCF9F` | .paper 径向渐变，paper.png 正片叠底 |
| 旗帜红 | `#D84D30` | .flag 左上角船旗 |
| 主行动橙 | `#ED7948` 到 `#DE572C` | .btn，文字 `#FFF5DB` |
| 次行动米色 | `#FFF1D3` 到 `#F5D6A5` | .btn.pale，文字 `#583525` |
| 焦点青 | `#007780` | 键盘焦点轮廓 3px，外偏移 5px |

海图用于探索，纸张承载需要仔细读的报价、说明与照片。海岛图和导航图形负责指路。涉及学生成果时优先放实际截图，封面插画和实机截图分开标注。

## 排版和布局

- 正文 Fredoka，中文回退到苹方、微软雅黑和系统无衬线。桌面 18px、手机 16px，行高 1.65。
- 标题 DynaPuff，中文回退到苹方和系统无衬线。常规二级标题 clamp(30px, 3.3vw, 54px)，三级标题 25px，行高 1.3。首页英文标志是 art.js 中的 SVG，指南针嵌在字母里。
- 首屏内容宽度为 min(87%, 1330px)，左侧 46%、右侧 52%、间距 2%。950px 以下收紧间距，760px 及以下改为文字在上、岛在下，导航收进菜单。新增栏目同时检查 320px、390px、768px、1440px。
- 主按钮内边距 12px 28px、圆角 13px、2px 深棕边框，上沿有 3px 内高光，底部硬阴影 4px。悬停抬高 3px、逆时针转 1°，按下下移 3px。
- 首屏标题区 6 秒上下浮动 8px，岛屿跟随指针轻移。支持方式的小船随滚动走航线。减少动态效果模式下保留所有入口，关闭连续动画与视差。

## 组件与资产

通用组件在 site/src/island/style.css，导航为 .mast，纸张为 .paper，按钮为 .btn 和 .btn.pale。首页字标、罗盘和图标在 art.js。专属样式见 how.css、story.css、books/books.css。修改岛图时同时校准 .workshop 和 .light 两个百分比热点。

主图在 site/public/img/island.png，帆船标志在 site/public/boat.svg。海图、纸纹和部分装饰取自 [Summer of Making](https://github.com/hackclub/summer-of-making)，字体随附 OFL 文件，不能据此推断插画授权。图谱与试卷页使用各自的视觉规范。

## 文案

首屏先交代服务对象和可做的事，接着给出看作品和了解计划两个入口。评价成长时写出作品、动作与证据，例如“Lucas 给滑雪角色绑好骨骼，把游戏提交到黑客松”。优惠范围紧邻价格。未核实的获奖、收入和学习效果不写进文案。
