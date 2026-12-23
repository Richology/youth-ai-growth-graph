import "./how.css";

const projects = [
  [
    "游戏",
    "lost-star-expedition",
    "遗星远征",
    "如果让你决定，下一款游戏怎么玩？导师陪你把规则讲给 AI，做出第一版，再交给真正的玩家试试。",
  ],
  [
    "短剧",
    "mercury-letter",
    "水星来信",
    "如果收到一封来自水星的信，你会怎么回？导师陪你写下故事，用 AI 做分镜，再剪成自己的第一部短剧。",
  ],
  [
    "播客",
    "island-talks",
    "岛岛几句",
    "哪件事让你想聊上一整晚？导师陪你用 AI 整理采访提纲，约来嘉宾，录下第一期播客。",
  ],
];
const firsts = [
  [
    "做出原型",
    "挑一个最想做的功能，先让它跑起来。比如让滑雪游戏里的人物转个弯。",
  ],
  ["公开发布", "把作品放到网上，署上自己的名字，发出第一条可以打开的链接。"],
  [
    "收到反馈",
    "请一个不认识你的人试用。先忍住别讲解，看看对方在哪一步停了下来。",
  ],
  [
    "更新版本",
    "挑一条有用的反馈，改好再发给那个人。上次卡住的地方，这次顺利吗？",
  ],
  ["尝试收费", "给解决了真实问题的作品标个价，看看有没有人愿意为它付钱。"],
];
const support = [
  [
    "随时提问",
    "Ask Anytime",
    "最晚 24 小时回复",
    "把报错截图和试过的办法发给导师，一起找出下一步可以怎么试。",
  ],
  [
    "展开说说",
    "双向邮件",
    "保存在成长档案里",
    "写下这周做了什么、为什么这样选。导师回信追问，来往邮件就成了你的项目日志。",
  ],
  [
    "演示作品",
    "Let Me Show You",
    "每周一对一 · 90 分钟",
    "共享屏幕，亲手演示最新版本。导师和你一起拆解难题，定下周要交付的那一小步。",
  ],
  [
    "专题咨询",
    "Open Clinic",
    "每月 60 分钟 · 季度和年度计划",
    "留出整段时间讨论一个大问题，比如怎样找到第一批用户，或怎样给产品定价。",
  ],
];
const tools = [
  [
    "Codex",
    "改游戏教程",
    "codex",
    "Lucas 把关卡里的问题描述给 Codex，逐版调整 SlopeHop 的新手教程。",
  ],
  [
    "Tripo",
    "做产品模型",
    "tripo",
    "滑雪板太重，能不能拖着走？Lucas 把拖轮的想法做成一个可以转着看的 3D 模型。",
  ],
  [
    "Aholo Lux3D",
    "让角色动起来",
    "skier",
    "在滑雪游戏 RidgeLine 里，Lucas 给滑雪者绑上骨骼，让角色能做出滑雪动作。",
  ],
];

function porthole() {
  return `<div class="how-scope">
    <div class="how-glass">
      <img src="/portfolio/${projects[0][1]}.webp" alt="${projects[0][2]}">
      <svg viewBox="0 0 400 400" aria-hidden="true">
        <circle cx="200" cy="200" r="181" fill="none" stroke="#592f31" stroke-width="38"/>
        <circle cx="200" cy="200" r="181" fill="none" stroke="#e5a350" stroke-width="30"/>
        <circle cx="200" cy="200" r="192" fill="none" stroke="#ffdf90" stroke-width="5"/>
        <circle cx="200" cy="200" r="169" fill="none" stroke="#ae5e35" stroke-width="5"/>
        ${Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${30 * i} 200 200)"><circle cx="200" cy="19" r="6" fill="#ffe6ad" stroke="#753623" stroke-width="3"/><path d="M196 23l8-8" stroke="#753623" stroke-width="2"/></g>`).join("")}
        <path d="M73 150Q96 92 155 73" stroke="#fff" stroke-width="12" fill="none" opacity=".36" stroke-linecap="round"/>
      </svg>
      <strong aria-live="polite">${projects[0][2]}</strong>
    </div>
    <div class="how-picks">${choices(projects)}</div>
  </div>`;
}

function choices(items) {
  return items
    .map(
      ([name], i) =>
        `<button type="button" aria-pressed="${!i}">${name}</button>`,
    )
    .join("");
}

export function how() {
  return `<div class="how">
    <section class="how-top paper"><div class="how-pair">
      <div>
        <b class="how-label">我们怎么做 / AI 与未来</b>
        <h1>用 AI 做一件<br><em>你想做的事</em></h1>
        <p aria-live="polite">${projects[0][3]}</p>
        <a class="btn" href="/works">看学生作品 ↗</a>
      </div>
      ${porthole()}
    </div></section>
    <section class="how-block">
      <h2>获得你的「第一次」</h2>
      <div class="how-route">
        <svg viewBox="0 0 1000 170" preserveAspectRatio="none" aria-hidden="true"><path d="M100 108 C180 108 203 32 300 32S394 108 500 108 S597 32 700 32 S831 108 900 108" fill="none" stroke="#78422e" stroke-width="4" stroke-dasharray="10 10"/></svg>
        ${firsts.map(([name], i) => `<button type="button" aria-pressed="${!i}"><span>0${i + 1}</span>${name}</button>`).join("")}
      </div>
      <div class="how-note paper" aria-live="polite"><img src="/summer/shell.png" alt=""><p>${firsts[0][1]}</p></div>
    </section>
    <section class="how-support paper">
      <b class="how-label">一对一导师计划</b>
      <h2>沟通四步法</h2>
      <div class="how-mail">
        ${support
          .map(
            (
              [name, label, time, description],
              i,
            ) => `<details ${i === 0 ? "open" : ""}>
          <summary><span>0${i + 1}</span><strong>${name}</strong><small>${time}</small></summary>
          <p><b>${label}</b>　${description}</p></details>`,
          )
          .join("")}
      </div>
    </section>
    <section class="how-block how-lab">
      <h2>和科技巨头用同样的工具</h2>
      <div class="how-pair">
        <button type="button" class="how-shot" aria-label="放大查看操作截图"><img loading="lazy" src="/img/codex.jpg" alt="改游戏教程"></button>
        <dialog class="how-view" aria-label="操作截图"><button type="button" aria-label="关闭截图">×</button><img alt=""></dialog>
        <div>
          <div class="how-tools">${choices(tools)}</div>
          <div aria-live="polite"><h3>${tools[0][1]}</h3><p>${tools[0][3]}</p></div>
          <a href="/stories">看 Lucas 的成长故事 →</a>
        </div>
      </div>
    </section>
    <section class="how-end paper">
      <b class="how-label">Do → Ask → Write → Show → Plan</b>
      <h2>陪跑结束，你还在创造</h2>
      <p>每周做一点，遇到问题就问，写下尝试，展示新版本，再定一个小目标。慢慢地，你开始自己安排下一周。</p>
      <a class="btn" href="/#plans">选择陪跑计划 →</a>
    </section>
  </div>`;
}

export function initHow() {
  const page = document.querySelector(".how");
  if (!page) return;
  function bind(selector, change) {
    const buttons = page.querySelectorAll(selector + " button");
    buttons.forEach((button, i) =>
      button.addEventListener("click", () => {
        buttons.forEach((item) =>
          item.setAttribute("aria-pressed", String(item === button)),
        );
        change(i);
      }),
    );
  }
  bind(".how-picks", (i) => {
    const [, slug, title, copy] = projects[i];
    page.querySelector(".how-top p").textContent = copy;
    const cover = page.querySelector(".how-glass img");
    cover.src = "/portfolio/" + slug + ".webp";
    cover.alt = title;
    page.querySelector(".how-glass strong").textContent = title;
  });
  bind(".how-route", (i) => {
    const note = page.querySelector(".how-note p");
    note.textContent = firsts[i][1];
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      note.animate(
        [
          { transform: "translateY(7px)", opacity: 0.3 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 240 },
      );
  });
  const view = page.querySelector(".how-view");
  page.querySelector(".how-shot").onclick = () => {
    const shot = page.querySelector(".how-shot img");
    view.querySelector("img").src = shot.src;
    view.querySelector("img").alt = shot.alt;
    view.showModal();
  };
  view.onclick = () => view.close();
  bind(".how-tools", (i) => {
    const [, title, slug, description] = tools[i];
    const shot = page.querySelector(".how-shot img");
    shot.src = "/img/" + slug + ".jpg";
    shot.alt = title;
    page.querySelector(".how-lab h3").textContent = title;
    page.querySelector(".how-lab p").textContent = description;
  });
}
