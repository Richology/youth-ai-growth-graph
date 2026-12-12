// 做出来的东西：作品墙（左看片 + 右目录）。
// 没有 JS 时是一组普通链接卡片；≥1000px 时这里把它升级成 tablist / tab / tabpanel。
// gsap / ScrollTrigger 缺失或用户要求减少动效时，一切照常可用，只是不动。

const root = document.querySelector('[data-works]');
if (root) init(root);

function init(root) {
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = !!gsap && !reduce;
  const desktop = matchMedia('(min-width: 1000px)');
  const $ = s => root.querySelector(s);

  const view = $('[data-works-view]');
  const frame = $('[data-works-frame]');
  const stack = $('[data-works-stack]');
  const list = $('[data-works-list]');
  const bar = $('[data-works-bar]');
  const text = $('[data-works-text]');
  const elType = $('[data-works-type]');
  const elNote = $('[data-works-note]');
  const elTitle = $('[data-works-title]');
  const elBlurb = $('[data-works-blurb]');
  const open = $('[data-works-open]');
  const rows = [...list.querySelectorAll('.works-row')];
  if (!view || !rows.length) return;

  const items = rows.map(row => ({
    row,
    li: row.parentElement,
    src: row.querySelector('img').getAttribute('src'),
    title: row.querySelector('.works-name').textContent,
    type: row.querySelector('.works-kind').textContent,
    blurb: row.querySelector('.works-desc').textContent,
    href: row.getAttribute('href'),
    ai: row.hasAttribute('data-ai'),
    layer: null, img: null,
  }));

  let live = false;      // 桌面模式是否生效
  let cur = -1;          // 当前选中
  let z = 1;             // 封面叠放计数：新选中的永远在最上面
  let textTl = null;
  let entered = !motion || !ScrollTrigger;
  let st = null;
  let tilt = null;
  let ro = null;
  // 触屏：第一下只选中，第二下才打开
  let downType = 'mouse', downWasCur = true;

  /* ---------- 封面层：一次建好，顺带预加载 ---------- */
  function buildLayers() {
    if (items[0].layer) return;
    items.forEach(it => {
      const layer = document.createElement('div');
      layer.className = 'works-layer';
      const img = new Image();
      img.alt = '';
      img.decoding = 'async';
      img.src = it.src;
      layer.appendChild(img);
      stack.appendChild(layer);
      it.layer = layer; it.img = img;
    });
  }

  function hideOthers(i) {
    items.forEach((it, k) => { if (k !== i) it.layer.style.visibility = 'hidden'; });
  }

  function showCover(i, animate) {
    const { layer, img } = items[i];
    layer.style.zIndex = String(++z);
    layer.style.visibility = 'visible';
    if (motion && animate) {
      // 重新进入的层从头开始擦；下面的层爱播到哪播到哪，反正被盖住，播完统一收掉
      gsap.fromTo(layer, { '--p': 0 }, {
        '--p': 1, duration: .55, ease: 'power3.out', overwrite: true,
        onComplete: () => { if (cur === i) hideOthers(i); },
      });
      gsap.fromTo(img, { scale: 1.08 }, { scale: 1, duration: .75, ease: 'power3.out', overwrite: true });
    } else {
      if (motion) { gsap.killTweensOf([layer, img]); gsap.set(layer, { '--p': 1 }); gsap.set(img, { scale: 1 }); }
      hideOthers(i);
    }
  }

  function fillText(i) {
    const it = items[i];
    elType.textContent = it.type;
    elTitle.textContent = it.title;
    elBlurb.textContent = it.blurb;
    elNote.hidden = !it.ai;
  }

  function showText(i, animate) {
    if (textTl) { textTl.kill(); textTl = null; }
    if (motion && animate) {
      textTl = gsap.timeline()
        .to([text, elType, elNote], { opacity: 0, duration: .1, ease: 'power1.in', overwrite: true })
        .add(() => fillText(i))
        .fromTo(text, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: .3, ease: 'power2.out' })
        .to([elType, elNote], { opacity: 1, duration: .3, ease: 'power2.out' }, '<');
    } else {
      fillText(i);
      if (motion) gsap.set([text, elType, elNote], { opacity: 1, y: 0 });
    }
  }

  function placeBar() {
    if (!live || cur < 0) return;
    const li = items[cur].li;
    list.style.setProperty('--hy', li.offsetTop + 'px');
    list.style.setProperty('--hh', li.offsetHeight + 'px');
  }

  function select(i, { animate = true, focus = false } = {}) {
    i = (i + items.length) % items.length;
    if (focus) items[i].row.focus({ preventScroll: false });
    if (i === cur) return;
    cur = i;
    const it = items[i];
    items.forEach((o, k) => {
      o.row.setAttribute('aria-selected', k === i ? 'true' : 'false');
      o.row.tabIndex = k === i ? 0 : -1;
    });
    view.setAttribute('aria-labelledby', it.row.id);
    // 链接立刻换，不等动画：任何时刻按钮指向的都是当前选中的作品
    open.href = it.href;
    open.setAttribute('aria-label', '打开看看：' + it.title);
    placeBar();
    showCover(i, animate && entered);
    showText(i, animate && entered);
  }

  /* ---------- 事件（一直挂着，非桌面模式下直接放行） ---------- */
  rows.forEach((row, i) => {
    row.addEventListener('pointerenter', e => { if (live && e.pointerType === 'mouse') select(i); });
    row.addEventListener('pointerdown', e => { downType = e.pointerType || 'mouse'; downWasCur = i === cur; });
    row.addEventListener('focus', () => { if (live) select(i); });
    row.addEventListener('click', e => {
      if (!live) return;
      const first = downType !== 'mouse' && !downWasCur && e.detail !== 0;
      select(i);
      if (first) e.preventDefault();
      downType = 'mouse'; downWasCur = true;
    });
    row.addEventListener('keydown', e => {
      if (!live) return;
      downType = 'mouse'; downWasCur = true;
      let to = null;
      if (e.key === 'ArrowDown') to = i + 1;
      else if (e.key === 'ArrowUp') to = i - 1;
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = items.length - 1;
      else if (e.key === ' ') { e.preventDefault(); select(i); return; }   // 不让空格滚页面；Enter 走链接原生行为
      if (to === null) return;
      e.preventDefault();
      select(to, { focus: true });
    });
  });

  /* ---------- 封面跟着鼠标微微倾斜 ---------- */
  function bindTilt() {
    if (!motion || tilt) return;
    gsap.set(frame, { transformPerspective: 1100 });
    const rx = gsap.quickTo(frame, 'rotationX', { duration: .6, ease: 'power3.out' });
    const ry = gsap.quickTo(frame, 'rotationY', { duration: .6, ease: 'power3.out' });
    const tx = gsap.quickTo(stack, 'x', { duration: .7, ease: 'power3.out' });
    const ty = gsap.quickTo(stack, 'y', { duration: .7, ease: 'power3.out' });
    const move = e => {
      if (!live || e.pointerType !== 'mouse') return;
      const r = frame.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - .5) * 2));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - .5) * 2));
      ry(nx * 3); rx(-ny * 3); tx(-nx * 8); ty(-ny * 8);
    };
    const leave = () => { rx(0); ry(0); tx(0); ty(0); };
    const host = frame.parentElement;
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    tilt = { leave };
  }

  /* ---------- 进场 ---------- */
  function bindEntrance() {
    if (entered || st) return;
    const lis = items.map(it => it.li);
    const rest = [elType, elNote, text, open];
    gsap.set(frame, { clipPath: 'inset(100% 0% 0% 0%)' });
    gsap.set(lis, { opacity: 0, y: 18 });
    gsap.set(bar, { opacity: 0 });
    gsap.set(rest, { opacity: 0, y: 14 });
    st = ScrollTrigger.create({
      trigger: root.querySelector('.works-body'), start: 'top 80%', once: true,
      onEnter: () => {
        entered = true;
        gsap.to(frame, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power3.out', clearProps: 'clipPath' });
        gsap.fromTo(items[cur].img, { scale: 1.08 }, { scale: 1, duration: 1.2, ease: 'power3.out', overwrite: true });
        gsap.to(rest, { opacity: 1, y: 0, duration: .6, ease: 'power3.out', stagger: .06, delay: .25, overwrite: 'auto' });
        gsap.to(lis, { opacity: 1, y: 0, duration: .6, ease: 'power3.out', stagger: .06, delay: .1, clearProps: 'transform' });
        gsap.to(bar, { opacity: 1, duration: .5, delay: .2 });
      },
    });
  }

  /* ---------- 模式切换 ---------- */
  function enable() {
    if (live) return;
    live = true;
    buildLayers();
    root.classList.add('is-live');
    view.hidden = false;
    bar.hidden = false;
    view.setAttribute('role', 'tabpanel');
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-orientation', 'vertical');
    list.setAttribute('aria-label', '做出来的东西');
    bar.setAttribute('role', 'presentation');
    items.forEach(it => {
      it.li.setAttribute('role', 'presentation');
      it.row.setAttribute('role', 'tab');
      it.row.setAttribute('aria-controls', view.id);
    });
    const keep = cur < 0 ? 0 : cur;
    cur = -1;
    select(keep, { animate: false });
    bindTilt();
    bindEntrance();
    if (!ro && 'ResizeObserver' in window) { ro = new ResizeObserver(placeBar); ro.observe(list); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeBar);
  }

  function disable() {
    if (!live) return;
    live = false;
    root.classList.remove('is-live');
    view.hidden = true;
    bar.hidden = true;
    view.removeAttribute('role');
    view.removeAttribute('aria-labelledby');
    ['role', 'aria-orientation', 'aria-label'].forEach(a => list.removeAttribute(a));
    items.forEach(it => {
      it.li.removeAttribute('role');
      ['role', 'aria-controls', 'aria-selected', 'tabindex'].forEach(a => it.row.removeAttribute(a));
    });
    if (motion) {
      if (st) { st.kill(); st = null; }
      entered = true;   // 进场只属于桌面版第一次出现；切回来就不再演
      gsap.killTweensOf([frame, bar, text, elType, elNote, open, ...items.map(it => it.li)]);
      gsap.set([frame, bar, text, elType, elNote, open, ...items.map(it => it.li)], { clearProps: 'opacity,transform,clipPath' });
      if (tilt) tilt.leave();
    }
  }

  const sync = () => (desktop.matches ? enable() : disable());
  desktop.addEventListener ? desktop.addEventListener('change', sync) : desktop.addListener(sync);
  window.addEventListener('resize', placeBar);
  sync();
}
