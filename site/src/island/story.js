import "./story.css";

const stops = [
  [
    "上线",
    "RidgeLine",
    "把雪场搬进浏览器",
    "第一关，找到雪屋！穿上橙色滑雪服，沿着旗门滑向山脚。Lucas 把他喜欢的滑雪做成了 30 关的 3D 游戏。",
    "ridgeline",
    "第一关「寻找雪屋」实机画面",
    "https://ridgeline.scriptlabs.ca",
  ],
  [
    "角色",
    "Aholo Lux3D",
    "让橙衣小人动起来",
    "滑雪时膝盖怎么弯？手臂怎么摆？Lucas 给游戏里的滑雪者绑上骨骼，从肩膀到脚踝，逐个对准关节。",
    "skier",
    "RidgeLine 滑雪者的骨骼绑定",
  ],
  [
    "参赛",
    "Aholo Hackathon",
    "带着游戏去参赛",
    "11 月 17 日，Lucas 把 RidgeLine 投进了黑客松的游戏应用赛道。一起交上去的，还有演示视频、项目报告和源代码。",
    "hackathon",
    "黑客松提交记录",
  ],
  [
    "迭代",
    "SlopeHop",
    "第 66 版，等等新玩家",
    "在另一款滑雪作品里，路线还没生成，教程就跳到了下一步。Lucas 和 Codex 一起改了这个细节，等路线画好，再带玩家进入预览。",
    "codex",
    "Lucas 和 Codex 的对话与发布记录",
    "https://slopehop.scriptlabs.ca",
  ],
  [
    "建模",
    "Tripo",
    "给雪板装上轮子",
    "离开雪道，沉甸甸的雪板怎么搬？Lucas 还探索了一个能在现实里用的点子。他用 3D 建模工具，试着给雪板做一副拖轮。",
    "tripo",
    "Tripo 中的雪板拖轮模型",
  ],
];
const points = [
  [175, 90],
  [355, 167],
  [117, 242],
  [313, 320],
  [172, 407],
];
const trail =
  "M175 90 C225 82 425 110 355 167 S75 183 117 242 S387 243 313 320 S91 330 172 407";
function map() {
  const pines = [
    [77, 199, 0.85],
    [49, 215, 0.62],
    [87, 222, 0.5],
    [233, 172, 0.56],
    [265, 166, 0.73],
    [396, 254, 0.9],
    [429, 270, 0.66],
    [372, 261, 0.49],
    [94, 349, 0.92],
    [64, 342, 0.5],
    [206, 326, 0.52],
    [388, 386, 0.95],
    [420, 392, 0.55],
    [360, 400, 0.53],
  ];
  return `<div class="story-map" role="group" aria-label="选择一个雪道站点">
    <svg viewBox="0 0 480 480" aria-hidden="true">
      <defs>
        <g id="story-pine" stroke="#344f50" stroke-width="3" stroke-linejoin="round">
          <ellipse cx="4" cy="2" rx="18" ry="5" fill="#91c4d1" stroke="none"/>
          <path stroke="#815540" stroke-width="7" d="M0 -20V0"/>
          <path fill="#489790" d="M0 -68L-16 -37L-10 -38L-22 -16Q0 -4 22 -16L10 -38L16 -37Z"/>
          <path fill="#fffaf1" d="M0 -68L-16 -37Q-6 -37 0 -43Q8 -36 16 -37Z"/>
        </g>
      </defs>
      <path fill="#bc804b" stroke="#703f29" stroke-width="5" d="M23 298Q-20 240 99 186L157 107L414 184Q490 259 441 310Q510 417 351 430Q238 482 85 438Q-21 421 23 298Z"/>
      <path fill="#c2e4ec" stroke="#476576" stroke-width="4" d="M26 286Q-13 234 92 175L173 46L233 101L326 50L416 181Q495 246 438 301Q503 393 347 421Q243 457 83 427Q-14 402 26 286Z"/>
      <path fill="#f5fcf8" d="M38 277Q-8 231 104 178L180 100L387 162Q484 222 422 289Q491 393 306 414Q235 428 100 413Q-2 394 38 277"/>
      <g fill="#7da6b7" stroke="#476576" stroke-width="4" stroke-linejoin="round">
        <path d="M36 188L120 48L202 170M230 142L318 29L416 167"/>
        <path fill="#fafdf8" d="M80 115L120 48L159 106L129 94L118 114L105 94ZM265 97L318 29L368 99L334 88L313 107L302 80Z"/>
        <path fill="#92bece" d="M103 170L210 14L307 160"/>
        <path fill="#fffef5" d="M153 97L210 14L267 100L234 81L223 101L197 67L185 88L176 79Z"/>
      </g>
      <path fill="#f5fcf8" d="M28 209Q103 117 205 144Q295 172 374 136L425 194L395 221Z"/>
      ${pines.map(([x, y, s]) => `<use href="#story-pine" transform="translate(${x} ${y}) scale(${s})"/>`).join("")}
      <path d="${trail}" stroke="#aad9e6" stroke-width="26" stroke-linecap="round" fill="none"/>
      <path class="story-track" d="${trail}" stroke="#42788f" stroke-width="4" stroke-dasharray="6 10" stroke-linecap="round" fill="none"/>
      <g class="story-flakes" fill="#fff">${Array.from({ length: 32 }, (_, i) => `<circle cx="${30 + ((i * 53) % 414)}" cy="${10 + ((i * 37) % 364)}" r="${2 + (i % 3)}"/>`).join("")}</g>
      <g class="story-rider" transform="translate(175 90)" stroke="#58311f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 -18L48 -12Q55 -11 57 -15M20 -13L44 -7Q50 -6 52 -9" fill="none"/>
        <path d="M36 -16L41 -26L30 -32L30 -19" stroke-width="6" fill="#31596e"/>
        <path d="M26 -31Q29 -52 41 -46L45 -33L36 -36L35 -28Z" fill="#ef7534"/>
        <circle cx="39" cy="-52" r="10" fill="#ffb543"/>
        <path d="M37 -55L50 -54L48 -48L38 -49Z" fill="#96ecf4"/>
        <path d="M41 -36L14 -11M35 -38L20 -32"/>
      </g>
    </svg>
    ${stops.map(([label], i) => `<button type="button" data-story="${i}" style="left:${points[i][0] / 4.8}%;top:${points[i][1] / 4.8}%" aria-pressed="${i === 0}"><b>${i + 1}</b>${label}</button>`).join("")}
  </div>`;
}
function card(i) {
  const [, project, title, text, file, alt, url] = stops[i];
  return `<button class="story-photo" type="button" aria-label="放大查看${alt}"><img src="/img/${file}.jpg" alt="${alt}"><span aria-hidden="true">⤢</span></button>
    <div class="story-meta">0${i + 1} / 05 &nbsp; · &nbsp; ${project}</div>
    <h2>${title}</h2><p>${text}</p>
    ${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer">试玩 ${project} ↗</a>` : ""}`;
}

export function story() {
  return `<section class="story paper">
    <header><h1><span>Lucas</span> 的滑雪地图</h1><p>12 岁，滑雪爱好者，游戏作者。</p></header>
    <div class="story-grid">
      ${map()}
      <div class="story-notes">
        <article aria-live="polite" aria-atomic="true">${card(0)}</article>
        <div class="story-controls"><button type="button" class="story-prev" aria-label="上一站">←</button><button type="button" class="btn story-next">下一站 · 角色 →</button></div>
      </div>
    </div>
    <dialog class="story-dialog"><button type="button" aria-label="关闭大图">×</button><img alt=""><p></p></dialog>
  </section>`;
}

export function initStory() {
  const root = document.querySelector(".story");
  if (!root) return;
  const track = root.querySelector(".story-track");
  const rider = root.querySelector(".story-rider");
  const pins = [...root.querySelectorAll("[data-story]")];
  const notes = root.querySelector("article");
  const next = root.querySelector(".story-next");
  const dialog = root.querySelector("dialog");
  const total = track.getTotalLength();
  const distances = points.map(([x, y]) => {
    let best = Infinity,
      at = 0;
    for (let d = 0; d <= total; d += 2) {
      const pt = track.getPointAtLength(d);
      const diff = Math.hypot(pt.x - x, pt.y - y);
      if (diff < best) {
        best = diff;
        at = d;
      }
    }
    return at;
  });
  let active = 0,
    distance = 0,
    frame;
  function select(i) {
    if (active === i) return;
    active = i;
    pins.forEach((pin, n) => pin.setAttribute("aria-pressed", String(n === i)));
    notes.innerHTML = card(i);
    next.textContent =
      i === stops.length - 1 ? "回到山顶 ↑" : `下一站 · ${stops[i + 1][0]} →`;
    cancelAnimationFrame(frame);
    const from = distance,
      start = performance.now(),
      to = distances[i];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function glide(now) {
      const t = reduce
        ? 1
        : Math.max(
            0,
            Math.min(1, (now - start) / (360 + Math.abs(to - from) * 0.38)),
          );
      distance = from + ((to - from) * (1 - Math.cos(t * Math.PI))) / 2;
      const p = track.getPointAtLength(distance);
      rider.setAttribute("transform", `translate(${p.x} ${p.y})`);
      if (t < 1) frame = requestAnimationFrame(glide);
    }
    glide(start);
  }
  pins.forEach((pin, i) => (pin.onclick = () => select(i)));
  root.querySelector(".story-prev").onclick = () =>
    select((active + stops.length - 1) % stops.length);
  next.onclick = () => select((active + 1) % stops.length);
  notes.onclick = (e) => {
    if (!e.target.closest(".story-photo")) return;
    const img = notes.querySelector("img");
    dialog.querySelector("img").src = img.src;
    dialog.querySelector("img").alt = dialog.querySelector("p").textContent =
      img.alt;
    dialog.showModal();
  };
  dialog.onclick = () => dialog.close();
}
