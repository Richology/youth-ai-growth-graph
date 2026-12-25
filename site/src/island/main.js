import "./style.css";
import { compass, mark, arrow, mail } from "./art.js";
const nav = [
  ["/", "首页"],
  ["/programs", "参与计划"],
  ["/approach", "我们怎么做"],
  ["/works", "学生作品"],
  ["/stories", "成长案例"],
  ["/graph", "成长图谱"],
];
const route = location.pathname.replace(/\/$/, "") || "/";
const page = route === "/how" ? "/approach" : route;
const header = `<header class="mast"><a class="flag" href="/" aria-label="It's Not School 首页"><img src="/boat.svg" alt=""></a>
<button class="menu" aria-expanded="false" aria-label="导航菜单">☰</button><nav>${nav.map(([url, label]) => `<a href="${url}" ${page === url ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
<a class="btn contact" href="#contact">${mail} 联系我们</a></header>`;
const footer = `<footer id="contact" class="paper"><div>${compass}<h2>想做点什么？</h2><p>加安瑟微信，聊聊你的第一个想法。</p><button class="btn" id="copy">复制微信号 · A11BERICH</button></div><img src="/img/wechat.jpg" alt="安瑟的微信二维码"><div class="end"><a href="/">It's Not School</a><a href="/graph">成长图谱</a><a href="#top">回到顶部 ↑</a></div></footer>`;
const questions = [
  [
    "还不会编程，能做什么？",
    "可以从你熟悉的事开始。录一集播客、剪一部 AI 短剧，或给自己常用的网站做一个小工具。",
  ],
  [
    "选一对一还是六周小组？",
    "想按自己的进度深入一个项目，选一对一。想和同龄人一起做出第一版、互相试用，选六周小组。",
  ],
  [
    "家长怎样了解进度？",
    "一对一计划会把每周的作品、遇到的难题和下一步写进成长档案。家长可以对照月度报告，直接看孩子做出的版本。",
  ],
  [
    "怎么开始？",
    "加安瑟微信，发一件最近在做的事或一个想解决的问题。未满 18 岁参加小组，需要监护人知晓。",
  ],
];
const cards = [
  ["/works", "学生作品", "翻开 7 件作品", "/portfolio/lost-star-expedition.webp"],
  ["/stories", "成长案例", "Lucas 的滑雪游戏", "/img/ridgeline.jpg"],
  [
    "https://richology.cn/",
    "认识导师",
    "安瑟 A11BERICH ↗",
    "/img/a11berich-unlocked-portrait.webp",
  ],
  ["#solo", "一对一导师计划", "每周 90 分钟", "/img/skier.jpg"],
  ["#group", "Awakening 六周小组", "6–8 人一起做作品", "/img/fleet.svg"],
];
const plans = [
  [
    "首月适配",
    "2,800",
    "一个月",
    "确定项目方向，做出第一版，月底收到成长报告。",
  ],
  [
    "季度",
    "8,400",
    "三个月",
    "每月可预约一次 60 分钟专题咨询，每季度和家长一起回顾。",
  ],
  [
    "年度",
    "59,800",
    "一年",
    "全年固定时段、每月一本书、年度作品集和项目路演。",
  ],
];
const home = () => `<section class="hero paper">
<div class="gridlines"></div><div class="north">${compass}</div>
<svg class="course" viewBox="0 0 1440 800" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 530 C76 552 2 730 163 718S279 824 502 766 S840 700 774 641 S672 772 946 687 S1427 478 1495 550M1150 -45Q1017 110 1230 142T1460 310" fill="none" stroke="#a36743" stroke-dasharray="8 12" stroke-linecap="round" stroke-width="3"/></svg>
<div class="intro"><div class="pitch"><h1>${mark}</h1>
<h2>青少年 AI 创造者计划</h2><p>把你想做的作品，真的做出来。</p>
<div class="actions"><a href="/works" class="btn">看学生作品 ${arrow}</a><a href="#plans" class="btn pale">了解计划</a></div></div>
<div class="island"><img fetchpriority="high" src="/img/island.png" alt="海岛创作工坊与灯塔"><a class="pin workshop" href="/works" aria-label="进入学生作品"><span>学生作品</span></a><a class="pin light" href="/stories" aria-label="查看成长案例"><span>成长案例</span></a></div></div>
<a href="#start" class="down" aria-label="往下探索"><svg width="38" height="30" viewBox="0 0 38 30"><path d="M5 5L19 16 33 5M10 17L19 24 28 17" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a></section>
<section class="sea section" id="start"><h2>学完一门课，留下了什么？</h2><p>一款朋友能玩的游戏，一个每天用的工具，或一集有人在听的播客。</p>
<div class="mapcards">${cards.map(([url, title, info, img]) => `<a href="${url}" class="paper"><img loading="lazy" src="${img}" alt=""><div><h3>${title}</h3>${info}</div></a>`).join("")}</div></section>
${programs()}`;
const programs = () => `<section class="paper pricing section" id="plans"><h2>让想做的事，每周向前一步</h2><p>有自己的项目，找导师一起攻克难点。想找同伴，就加入六周小组。</p>
<div class="choices"><article id="solo"><h3>一对一导师计划</h3><p>每周和安瑟一起看作品、拆难题，定下一个能交付的小目标。</p>
<div class="terms">${plans.map(([name], i) => `<button aria-pressed="${!i}" data-i="${i}">${name}</button>`).join("")}</div><div aria-live="polite" id="quote"></div><a href="#contact" class="btn">咨询一对一 ${arrow}</a><a class="exam-link" href="/mentor">打开试卷版介绍</a></article>
<article id="group"><h3>Awakening 六周小组</h3><p>6–8 位青少年，每周碰面 90 分钟，轮流演示自己的进展。</p><strong>第 000 期 · 公开测试</strong><div class="price">¥199 <small>/ 六周</small></div><p>做出能演示的版本，找一位目标用户试用，再根据反馈改一次。</p><a class="btn" href="#contact">咨询六周小组 ${arrow}</a><a class="exam-link" href="/programs/awakening">查看小组安排</a></article></div></section>
<section class="section support"><img src="/summer/shell.png" alt=""><h2>一对一，怎么支持你？</h2><div class="sailing"><svg viewBox="0 0 1000 108" aria-hidden="true"><path id="wake" d="M55 68C150 15 220 104 340 58S502 31 580 71S810 22 945 60" stroke="#653f2a" stroke-width="3" stroke-dasharray="9 12" stroke-linecap="round" fill="none"/><image href="/boat.svg" width="72" height="64" x="-36" y="-51" /></svg></div><div class="steps">${[
  ["随时问", "卡住就发截图，24 小时内收到回复。"],
  ["写下来", "用邮件记下尝试，积累自己的成长档案。"],
  ["每周演示", "用 90 分钟展示新版本，一起排出下周重点。"],
  ["每月深聊", "季度和年度学员每月可预约 60 分钟，攻克一个专题。"],
]
  .map(([h, p], i) => `<div><b>0${i + 1}</b><h3>${h}</h3><p>${p}</p></div>`)
  .join("")}</div><a class="btn" href="/approach">我们怎么做 ${arrow}</a></section>
<section class="section faq"><div class="paper"><h2>常见问题</h2>${questions.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></section>`;
const app = document.querySelector("#app");
app.innerHTML = `<div id="top"></div>${header}<main></main>${footer}`;
const main = document.querySelector("main");
document.body.className = page === "/" ? "home" : "inside";
document.title =
  (nav.find((x) => x[0] === page)?.[1] || "首页") + " · It’s Not School";
const menu = document.querySelector(".menu");
menu.onclick = () =>
  menu.setAttribute(
    "aria-expanded",
    menu.getAttribute("aria-expanded") !== "true",
  );
document.querySelector("#copy").onclick = async (e) => {
  const el = e.currentTarget;
  try {
    await navigator.clipboard.writeText("A11BERICH");
    el.textContent = "已复制微信号";
  } catch {
    el.textContent = "微信号 A11BERICH";
  }
};
async function render() {
  if (page === "/works") {
    main.innerHTML =
      '<section class="works"><h1>学生作品</h1><p>从游戏到播客，挑一本翻开看看。</p><div id="shelf"></div></section>';
    const { mountBooks } = await import("./books/index.js");
    mountBooks(document.querySelector("#shelf"));
  } else if (page === "/approach" || page === "/stories") {
    const mod =
      page === "/approach" ? await import("./how.js") : await import("./story.js");
    main.innerHTML = (mod.how || mod.story)();
    (mod.initHow || mod.initStory)();
  } else {
    main.innerHTML = page === "/programs" ? programs() : home();
    const tabs = document.querySelectorAll(".terms button");
    function change(el) {
      tabs.forEach((b) => b.setAttribute("aria-pressed", b === el));
      const [, price, time, info] = plans[el.dataset.i];
      document.querySelector("#quote").innerHTML =
        `<div class="price">¥${price} <small>/ ${time}</small></div>${el.dataset.i === "2" ? "" : '<b class="offer">首批 3 个家庭 · 五折共创价</b>'}<p>${info}</p>`;
    }
    tabs.forEach((el) => (el.onclick = () => change(el)));
    change(tabs[0]);
    const wake = document.querySelector("#wake");
    const ship = wake.nextElementSibling;
    function sail() {
      const progress = matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0.5
        : Math.min(
            1,
            Math.max(
              0,
              (innerHeight - wake.getBoundingClientRect().top) / innerHeight,
            ),
          );
      const point = wake.getPointAtLength(progress * wake.getTotalLength());
      ship.setAttribute(
        "transform",
        "translate(" + point.x + " " + point.y + ")",
      );
    }
    sail();
    window.addEventListener("scroll", sail, { passive: true });
    const hero = document.querySelector(".hero");
    if (hero) hero.onpointermove = (e) => {
      hero.style.setProperty("--x", (e.clientX / innerWidth - 0.5) * 16 + "px");
      hero.style.setProperty(
        "--y",
        (e.clientY / innerHeight - 0.5) * 12 + "px",
      );
    };
  }
  if (location.hash)
    document
      .getElementById(location.hash.slice(1))
      ?.scrollIntoView({ behavior: "instant" });
}
render();
