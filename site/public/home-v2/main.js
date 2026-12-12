// NOT · itsnot.school · v2
// 试卷只负责提问（卷头、第一题、答题卡），撕开以后的页面负责回答。
// 笔触沿用 ../mark.js 的 WebGL 带状网格；滚动编排用 GSAP ScrollTrigger + Lenis。

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { D2R, MARKS, ribbon, VERT, FRAG } from './mark.js';

const { gsap, ScrollTrigger, Lenis } = window;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const live = !!(gsap && ScrollTrigger) && !reduce;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (a, b, v) => Math.min(b, Math.max(a, v));
let W = innerWidth, H = innerHeight;
// 桌面端（PC first）和手机是两套排版；跨过断点就重新载入，省得两套动效互相打架
const mqDesk = matchMedia('(min-width:1000px)'), desk = mqDesk.matches;
mqDesk.addEventListener('change', () => location.reload());
const rip = { gone: 0 };   // 撕开以后，画在整张卷子上的笔触要收起来（两半张上用的是它们的快照）
if (live) { document.documentElement.classList.add('js'); gsap.registerPlugin(ScrollTrigger); }

/* ---------- 渲染器与笔触 ---------- */
const canvas = $('#ink');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
const DPR = Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.autoClear = false;
const scene = new THREE.Scene();
const cam = new THREE.OrthographicCamera(0, W, 0, -H, -10, 10);
const RED = new THREE.Color('#E3241C'), HOT = new THREE.Color('#FF4034'), BLUE = new THREE.Color('#1F3FBF');

class Mark {
  constructor(el, i) {
    this.el = el; this.def = MARKS[el.dataset.brush]; this.played = false; this.k = 1;
    this.manual = 'manual' in el.dataset; this.delay = parseFloat(el.dataset.delay || 0);
    this.group = new THREE.Group(); scene.add(this.group);
    const color = el.dataset.color === 'blue' ? BLUE : el.closest('.dark') ? HOT : RED;
    this.strokes = this.def.strokes.map((s, j) => {
      const { geo, len } = ribbon(s.p, s.w);
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { uReveal: { value: 0 }, uLen: { value: len }, uWidth: { value: s.w }, uSeed: { value: (i * 7.13 + j * 3.71) % 17 },
          uDry: { value: s.dry }, uDpr: { value: DPR }, uColor: { value: color } },
      });
      this.group.add(new THREE.Mesh(geo, mat));
      return { mat, len, w: s.w, rev: 0 };
    });
  }
  update() {
    const r = this.el.getBoundingClientRect();
    if (!r.width || r.bottom < -60 || r.top > H + 60 || (this.onSheet && rip.gone > .5 && !this.force)) { this.group.visible = false; return; }
    this.group.visible = true;
    const vb = this.def.vb, sx = r.width / vb[2], sy = r.height / vb[3];
    this.k = Math.sqrt(sx * sy);
    this.group.position.set(r.left - vb[0] * sx, -(r.top - vb[1] * sy), 0);
    this.group.scale.set(sx, sy, 1);
    for (const s of this.strokes) {
      const u = s.mat.uniforms;
      u.uLen.value = s.len * this.k; u.uWidth.value = s.w * this.k; u.uReveal.value = s.rev;
    }
  }
  play(delay = this.delay) {
    if (this.played) return; this.played = true;
    if (!live) { this.strokes.forEach(s => s.rev = 1.06); this.done = true; return; }
    const tl = gsap.timeline({ delay, onComplete: () => { this.done = true; } });
    this.strokes.forEach(s => tl.to(s, { rev: 1.06, duration: clamp(.16, .5, s.len * this.k / 1500), ease: 'power2.inOut' }, '>-0.03'));
  }
}
const marks = $$('[data-brush]').map((el, i) => { const m = new Mark(el, i); el._mark = m; return m; });
const markIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target._mark.play(); markIO.unobserve(e.target); } }), { threshold: .45 });
marks.forEach(m => { if (!m.manual) markIO.observe(m.el); else if (!live) m.play(); });

/* 画在整张卷子上的笔触（得分栏的 NOT、选项上的叉和圈）：WebGL 画布盖在全页最上层，没法跟着纸被撕成两半。
   所以写完以后从画布上抠一张快照，贴到上下两半张对应的位置（[data-k] 相同的元素），撕的时候换成快照。 */
const sheetMarks = [];
function sheetMark(el, brush, delay = 0) {
  el.dataset.brush = brush;
  const m = new Mark(el, marks.length + 3); m.onSheet = true; el._mark = m; marks.push(m); sheetMarks.push(m); m.play(delay);
  return m;
}
const snapCv = document.createElement('canvas'), snapCx = snapCv.getContext('2d');
function snapMarks() {
  const todo = sheetMarks.filter(m => !m.snapped && (m.done || rip.gone > .5));
  if (!todo.length) return;
  todo.forEach(m => { m.strokes.forEach(s => s.rev = 1.06); m.force = true; m.update(); });
  renderer.clear(); renderer.render(scene, cam);
  for (const m of todo) {
    const r = m.el.getBoundingClientRect(), w = Math.round(r.width * DPR), h = Math.round(r.height * DPR);
    m.force = false; m.snapped = true;
    if (!w || !h) continue;
    snapCv.width = w; snapCv.height = h;
    snapCx.drawImage(canvas, Math.round(r.left * DPR), Math.round(r.top * DPR), w, h, 0, 0, w, h);
    const url = `url(${snapCv.toDataURL()})`;
    $$(`.half:not(.whole) .mk[data-k="${m.el.dataset.k}"]`).forEach(e => e.style.setProperty('--snap', url));
  }
}

/* ---------- 纸飞机 ---------- */
const pScene = new THREE.Scene();
const pCam = new THREE.PerspectiveCamera(40, W / H, 1, 20000);
const plane = new THREE.Group(); pScene.add(plane);
{
  const P = { n: [0, 0, 1.35], wl: [-.98, .04, -1], wr: [.98, .04, -1], il: [-.15, 0, -1], ir: [.15, 0, -1], b: [0, -.45, -1] };
  const tris = [['n', 'wl', 'il', .93], ['n', 'ir', 'wr', .86], ['n', 'il', 'b', .7], ['n', 'b', 'ir', .58]];
  const pos = [], col = [];
  tris.forEach(([a, b, c, g]) => { [a, b, c].forEach(k => { pos.push(...P[k]); col.push(g, g * .98, g * .93); }); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const body = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), new THREE.LineBasicMaterial({ color: 0x1a1a1a }));
  const inner = new THREE.Group(); inner.add(body, edges); inner.scale.setScalar(64); plane.add(inner);
  plane.visible = false;
}
const anchor = $('.plane-anchor');
const flight = { on: false, t: 0, curve: null };
const tmp = new THREE.Vector3();
function idlePlane(time) {
  const r = anchor.getBoundingClientRect();
  if (r.bottom < 0 || r.top > H) { plane.visible = false; return; }
  plane.visible = true;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2 + Math.sin(time * 1.6) * 6;
  plane.position.lerp(tmp.set(cx, -cy, 0), .14);
  plane.lookAt(plane.position.x + 100, plane.position.y + 34, 70);
  plane.rotateZ(-.55 + Math.sin(time * 1.1) * .12);
}
const dlg = $('#dlg');
function launch(from) {
  if (flight.on) return;
  $('#dlgMsg').textContent = message();
  if (!live) { dlg.showModal(); return; }
  let p0;
  if (plane.visible) p0 = plane.position.clone();
  else { const r = from.getBoundingClientRect(); p0 = new THREE.Vector3(r.left + r.width / 2, -(r.top + r.height / 2), 0); plane.position.copy(p0); }
  flight.curve = new THREE.CatmullRomCurve3([
    p0,
    new THREE.Vector3(p0.x + W * .16, p0.y + 40, 240),
    new THREE.Vector3(p0.x - W * .2, p0.y + H * .22, 520),
    new THREE.Vector3(p0.x + W * .08, p0.y + H * .42, 260),
    new THREE.Vector3(W + 400, 260, -500),
  ]);
  flight.on = true; flight.t = 0; plane.visible = true;
  gsap.to(flight, { t: 1, duration: 2, ease: 'power1.in', onComplete() { plane.visible = false; dlg.showModal(); } });
}
dlg.addEventListener('close', () => { flight.on = false; });
$$('[data-submit]').forEach(b => b.addEventListener('click', () => launch(b)));

/* ---------- 尺寸 ---------- */
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setSize(W, H, false);
  cam.right = W; cam.bottom = -H; cam.updateProjectionMatrix();
  pCam.aspect = W / H; pCam.position.set(W / 2, -H / 2, H / (2 * Math.tan(20 * D2R))); pCam.lookAt(W / 2, -H / 2, 0); pCam.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- 平滑滚动 ---------- */
let lenis = null;
if (live && Lenis) {
  lenis = new Lenis({ lerp: .1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const id = a.getAttribute('href'); if (id.length < 2) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(id, { offset: -10, duration: 1.4 }); else $(id).scrollIntoView();
}));

/* ---------- 跑马灯：滚得越快，字越斜 ---------- */
const tracks = $$('[data-marquee]').map(el => ({ el, dir: +el.dataset.marquee, x: 0, half: 0 }));
let skew = 0;

/* ---------- 主循环 ---------- */
function frame(time) {
  const vel = lenis ? lenis.velocity : 0;
  if (live) {
    skew += (clamp(-12, 12, vel * -.45) - skew) * .12;
    for (const t of tracks) {
      if (!t.half) t.half = t.el.scrollWidth / 2;
      t.x = (t.x + t.dir * (.9 + Math.abs(vel) * .32)) % t.half;
      const x = t.dir < 0 ? t.x : t.x - t.half;
      t.el.style.transform = `translate3d(${x}px,0,0) skewX(${skew * -t.dir}deg)`;
    }
  }
  snapMarks();
  for (const m of marks) m.update();
  if (flight.on) {
    plane.position.copy(flight.curve.getPoint(flight.t));
    plane.lookAt(flight.curve.getPoint(Math.min(1, flight.t + .02)));
    plane.rotateZ(Math.sin(flight.t * 9) * .7 * (1 - flight.t));
  } else idlePlane(time);
  renderer.clear();
  renderer.render(scene, cam);
  renderer.clearDepth();
  renderer.render(pScene, pCam);
}
if (gsap) gsap.ticker.add(frame); else (function loop(t) { frame(t / 1000); requestAnimationFrame(loop); })(0);

/* ---------- 手写字 ---------- */
const HIDE = 'inset(-25% 102% -25% -4%)', SHOW = 'inset(-25% -4% -25% -4%)';
function write(el, delay = 0) {
  if (!live) { el.style.clipPath = 'none'; return; }
  gsap.fromTo(el, { clipPath: HIDE }, { clipPath: SHOW, duration: .35 + el.textContent.length * .045, ease: 'none', delay });
}

/* ---------- 逐字打出（保留占位，不引起版面跳动） ---------- */
function typer(el) {
  const full = el.textContent;
  el.textContent = '';
  const on = document.createElement('span'), off = document.createElement('span');
  off.className = 't-off'; off.textContent = full; el.append(on, off);
  return { el, len: full.length, set(n) { n = clamp(0, full.length, Math.round(n)); on.textContent = full.slice(0, n); off.textContent = full.slice(n); el.classList.toggle('t-cur', n > 0 && n < full.length); } };
}

function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const stage = $('#tear'), sheet = $('.sheet');
const mk = (cls, tag = 'div') => { const e = document.createElement(tag); e.className = cls; return e; };

/* 撕开（跟滚动走）：横虚线从左画到右 → 上半张以右端为轴抬起，口子从左边裂开 → 上半向后翻着被提走，下半掉下去。
   每半张 = 两层白色纸芯（一层毛边、一层拉长的飞白）+ 印刷面 + 一排纤维丝；底下的名字从暗处慢慢浮上来。 */
if (live) {
  const src = $('#q1face'), html = src.innerHTML, n = 34, r = rng(20261125), f = v => +v.toFixed(2);
  const xs = Array.from({ length: n + 1 }, (_, i) => f(i * 100 / n)), base = []; let d = 0;
  for (let i = 0; i <= n; i++) { d = (d + (r() - .5) * 1.4) * .8; base.push(49 + d + (r() - .5) * 1.1); }
  const jit = (a, b) => base.map(v => v + a + r() * (b - a));
  const up = ys => `polygon(0 0,100% 0,${xs.map((x, i) => `${x}% ${f(ys[i])}%`).reverse().join(',')})`;
  const down = ys => `polygon(${xs.map((x, i) => `${x}% ${f(ys[i])}%`).join(',')},100% 100%,0 100%)`;
  const fibres = s => Array.from({ length: 26 }, () => { const i = 1 + Math.floor(r() * (n - 1)), x = xs[i] + (r() - .5) * 2, y = base[i] + s * (.2 + r() * .6), L = .5 + r() * .9, dx = (r() - .5) * 2; return `M${f(x)} ${f(y)}q${f(dx / 2 + (r() - .5))} ${f(s * L / 2)} ${f(dx)} ${f(s * L)}`; }).join('');
  function half(side) {
    const top = side === 't', el = mk('half ' + side), s = top ? 1 : -1;
    const core = (top ? up : down)(top ? jit(.25, 1) : jit(-.55, 0));
    ['ft', 'fz'].forEach(k => { const w = mk(k), c = mk('core'); c.style.clipPath = core; w.append(c); el.append(w); });
    const face = mk('face paper'); face.innerHTML = html; face.style.clipPath = (top ? up : down)(top ? jit(-.5, -.15) : jit(.5, .95)); face.setAttribute('aria-hidden', !top);
    el.append(face);
    if (top) el.append(mk('shade'));
    el.insertAdjacentHTML('beforeend', `<svg class="fib" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${fibres(s)}"/></svg>`);
    return el;
  }
  const B = half('b'), T = half('t');
  const whole = mk('half whole'), wf = mk('face paper'); wf.innerHTML = html; whole.append(wf);
  src.replaceWith(B, T, whole);
  T.querySelector('.face').setAttribute('aria-hidden', 'true');
  const dash = $('.dash'), shade = $('.shade', T);
  $('path', dash).setAttribute('d', 'M' + xs.map((x, i) => `${x} ${f(base[i])}`).join('L'));
  gsap.set(dash, { clipPath: 'inset(0 100% 0 0)' });
  gsap.set('.under-in', { scale: .9, opacity: .3 });

  const flecks = $('.flecks');
  const bits = Array.from({ length: 10 }, () => {
    const b = document.createElement('i'), i = 2 + Math.floor(r() * (n - 3));
    b.style.left = xs[i] + '%'; b.style.top = base[i] + '%'; flecks.append(b);
    return { b, dx: (r() - .5) * 90, dy: 120 + r() * 200, rot: (r() - .5) * 700, at: xs[i] / 100 };
  });

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: stage, pin: true, start: 'top top', end: '+=280%', scrub: .5, anticipatePin: 1, invalidateOnRefresh: true },
  });
  tl.to({}, { duration: .5 })
    // 一、虚线从左往右画出来
    .to(dash, { clipPath: 'inset(0 0% 0 0)', duration: 1.8 })
    .to(sheet, { scale: .95, duration: .8, ease: 'power2.inOut' })
    // 二、口子从左边裂开
    .addLabel('rip')
    .set(whole, { autoAlpha: 0 }, 'rip')
    .set(rip, { gone: 1 }, 'rip')
    .to('.desk-props', { autoAlpha: 0, y: 40, duration: .7, ease: 'power2.in' }, 'rip-=.5')
    .to(dash, { opacity: 0, duration: .3 }, 'rip')
    .to(T, { rotation: -3.5, rotationX: 4, yPercent: -.6, duration: 1.4, ease: 'power2.in' }, 'rip')
    .to(B, { rotation: .8, yPercent: .8, duration: 1.3, ease: 'power2.in' }, 'rip+=.15')
    .to(T, { rotation: -7, rotationX: 20, yPercent: -7, duration: 1 })
    .to(B, { rotation: 2, yPercent: 3, duration: 1 }, '<')
    // 三、上半提走，下半掉下去；名字从暗处浮上来
    .addLabel('gone')
    .to(T, { rotation: -13, rotationX: 62, yPercent: -88, duration: 2.4, ease: 'power1.in' }, 'gone')
    .to(B, { rotation: 7, yPercent: 68, duration: 2.4, ease: 'power1.in' }, 'gone')
    .to(shade, { opacity: .42, duration: 3 }, 'rip+=.8')
    .to('.under-in', { scale: 1, opacity: 1, duration: 2.6, ease: 'power2.inOut' }, 'gone-=.3')
    .to({}, { duration: 1.2 });
  // 名字里的 NOT 跟着滚动一笔一笔写出来，往回滚会收回去（不然会盖在试卷上）
  { const m = $('.lockup-mk')._mark; m.played = true; tl.to(m.strokes, { rev: 1.06, duration: .5, stagger: .28, ease: 'power2.inOut' }, 'gone+=1.7'); }
  stage._tl = tl;
  bits.forEach(({ b, dx, dy, rot, at }) => {
    tl.fromTo(b, { opacity: 0, x: 0, y: 0, rotation: 0 }, { opacity: 1, duration: .05 }, `rip+=${.5 + at * 1.2}`)
      .to(b, { x: dx, y: dy, rotation: rot, duration: 1.6, ease: 'power1.in' }, '<')
      .to(b, { opacity: 0, duration: .3 }, '>-.3');
  });
}

/* =====================================================================
   其余各屏
   ===================================================================== */
if (live) {
  // 卷头入场
  gsap.from('.title .ln>span', { yPercent: 112, duration: 1.1, ease: 'power4.out', stagger: .12, delay: .1 });
  gsap.from('[data-hero]', { y: 22, opacity: 0, duration: .9, ease: 'power3.out', stagger: .09, delay: .45 });
  gsap.from('.title-wave path', { strokeDashoffset: 1, duration: .9, ease: 'power2.inOut', delay: 1.05 });
  // NOT 写完，阅卷的红笔被随手搁到卷面上
  gsap.from('.pen', { x: 70, y: -28, rotation: 11, opacity: 0, duration: 1, ease: 'power3.out', delay: 2.5 });

  /* ---------- 桌面端首屏：横版试卷落到桌上，文具跟着摆上来 ---------- */
  if (desk) {
    const whole = $('.half.whole');
    gsap.from(sheet, { y: 46, opacity: 0, duration: 1.1, ease: 'power3.out' });
    gsap.from('.p1 > :not(.seal):not(.title):not(.title-wave), .q1 > *', { y: 18, opacity: 0, duration: .8, ease: 'power3.out', stagger: { each: .05, from: 'start' }, delay: .35 });
    sheetMark($('.p1 .score-mk', whole), 'not', 1.5);
    $$('.p1 .score-note').forEach(el => { gsap.set(el, { clipPath: HIDE }); write(el, 2.7); });

    // 文具：一件件落到桌上；鼠标移动时按远近错开一点（景深）；可以拿起来拖
    const props = $$('.dp').map(el => ({ el, depth: +el.dataset.depth, dx: 0, dy: 0, qx: gsap.quickTo(el, 'x', { duration: .7, ease: 'power3' }), qy: gsap.quickTo(el, 'y', { duration: .7, ease: 'power3' }) }));
    gsap.from('.dp', { y: -90, opacity: 0, scale: 1.12, duration: .9, ease: 'bounce.out', stagger: .14, delay: 2.2 });
    let mx = 0, my = 0;
    const place = () => props.forEach(p => { if (!p.held) { p.qx(p.dx + mx * p.depth); p.qy(p.dy + my * p.depth); } });
    addEventListener('pointermove', e => { if (scrollY > H) return; mx = e.clientX / W - .5; my = e.clientY / H - .5; place(); }, { passive: true });
    props.forEach(p => {
      p.el.addEventListener('pointerdown', e => {
        p.held = { x: e.clientX - p.dx, y: e.clientY - p.dy }; p.el.setPointerCapture(e.pointerId); p.el.classList.add('drag');
        gsap.to(p.el, { scale: 1.06, duration: .18, ease: 'power2.out' });
      });
      p.el.addEventListener('pointermove', e => { if (!p.held) return; p.dx = e.clientX - p.held.x; p.dy = e.clientY - p.held.y; gsap.set(p.el, { x: p.dx + mx * p.depth, y: p.dy + my * p.depth }); });
      const drop = () => { if (!p.held) return; p.held = null; p.el.classList.remove('drag'); gsap.to(p.el, { scale: 1, duration: .45, ease: 'bounce.out' }); };
      p.el.addEventListener('pointerup', drop); p.el.addEventListener('pointercancel', drop);
    });

    // 第一题可以真的作答：选错，红笔打叉；选 D，红笔圈出来，卷子自己撕开
    const NO = { a: '不是', b: '也不是', c: '还不是' };
    $$('[data-opt]', whole).forEach(li => li.addEventListener('click', () => {
      const k = li.dataset.opt; if (li._done) return; li._done = true;
      if (k === 'd') {
        sheetMark($('.opt-mk', li), 'circle');
        const st = stage._tl.scrollTrigger;
        if (lenis && scrollY < st.end - 10) gsap.delayedCall(.55, () => lenis.scrollTo(st.end, { duration: 4.2, easing: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 }));
      } else {
        sheetMark($('.opt-mk', li), 'cross');
        $$(`[data-opt="${k}"]`).forEach(x => x.classList.add('no'));
        gsap.fromTo(li, { x: 0 }, { x: 5, duration: .07, repeat: 5, yoyo: true, ease: 'power1.inOut', clearProps: 'x' });
      }
    }));
  }

  $$('[data-reveal]').forEach(el => gsap.from(el, { y: 44, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
  $$('[data-lines]').forEach(el => gsap.from($$('.ln>span', el), { yPercent: 115, rotate: 4, transformOrigin: '0 100%', duration: 1.1, ease: 'power4.out', stagger: .1, scrollTrigger: { trigger: el, start: 'top 84%' } }));
  $$('[data-write]').forEach(el => {
    gsap.set(el, { clipPath: HIDE });
    ScrollTrigger.create({ trigger: el, start: el.closest('#top') ? 'top bottom' : 'top 86%', once: true, onEnter: () => write(el, parseFloat(el.dataset.wdelay || .15)) });
  });

  // 导师：数字跳到 15，履历一行一行划出来
  $$('[data-count]').forEach(el => {
    const o = { v: 0 }, to = +el.dataset.count;
    gsap.to(o, { v: to, duration: 1.6, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 85%' }, onUpdate: () => { el.textContent = String(Math.round(o.v)).padStart(2, '0'); } });
  });
  $$('[data-row]').forEach((li, i) => {
    gsap.from(li.children, { yPercent: 120, duration: .9, ease: 'power4.out', stagger: .06, scrollTrigger: { trigger: li, start: 'top 92%' } });
    gsap.fromTo(li, { '--sx': 0 }, { '--sx': 1, duration: 1.1, ease: 'power3.inOut', scrollTrigger: { trigger: li, start: 'top 92%' } });
  });

  // 工具：终端把那句真实的指令打出来
  $$('[data-term]').forEach(term => {
    const t = typer($('[data-type]', term)), outs = $$('[data-term-out]', term), o = { n: 0 };
    t.set(0); gsap.set(outs, { opacity: 0, y: 8 });
    gsap.timeline({ scrollTrigger: { trigger: term, start: 'top 70%', once: true } })
      .from(term, { y: 60, opacity: 0, scale: .96, duration: .9, ease: 'power3.out' }, 0)
      .to(o, { n: t.len, duration: t.len * .055, ease: 'none', onUpdate: () => t.set(o.n) }, .5)
      .to(outs, { opacity: 1, y: 0, duration: .45, stagger: .5, ease: 'power2.out' }, '>.45');
  });

  /* ---------- 自己循环的小场景：进到屏幕里才播，出去就停 ---------- */
  const lit = (h, i, on = true) => { const l = $$('.pts li', h); if (i < 0) l.forEach(x => x.classList.remove('on')); else l[i].classList.toggle('on', on); };
  function loop(h, build) {
    const tl = gsap.timeline({ repeat: -1, repeatDelay: .35, paused: true, defaults: { ease: 'power2.out' } });
    build(tl, s => $$(s, h), h);
    new IntersectionObserver(([e]) => e.isIntersecting ? tl.play() : tl.pause(), { threshold: .3 }).observe(h);
  }
  const C = '50% 50%';

  // 写邮件：零散的纸条飞到信纸上排成一封有结构的信，然后装进信封寄出去
  loop($('#dMail'), (tl, q, h) => {
    const r = rng(11), fr = q('.frag').map(() => ({ x: (r() - .5) * 230, y: (r() - .5) * 130, rot: (r() - .5) * 150 }));
    tl.call(() => { lit(h, -1); lit(h, 0); }, null, 0)
      .set(q('#mDoc'), { scale: 1, opacity: 1 }, 0)
      .set(q('#mEnv'), { opacity: 0, x: 0, y: 0, rotation: 0, scale: .5, transformOrigin: C }, 0)
      .set(q('#mTrail'), { opacity: 0 }, 0)
      .fromTo(q('#mSheet'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .45 }, 0)
      .fromTo(q('.frag'), { x: i => fr[i].x, y: i => fr[i].y, rotation: i => fr[i].rot, opacity: 0, transformOrigin: C }, { opacity: 1, duration: .35, stagger: .08 }, .1)
      .to(q('.frag'), { x: i => fr[i].x * .8, y: i => fr[i].y * .8 - 6, rotation: i => fr[i].rot * .5, duration: .7, ease: 'sine.inOut' }, .65)
      .to(q('.frag'), { x: 0, y: 0, rotation: 0, duration: .7, stagger: .16, ease: 'back.out(1.4)' }, 1.3)
      .call(() => { lit(h, 0, false); lit(h, 1); }, null, 3.3)
      .to(q('#mDoc'), { scale: .35, opacity: 0, duration: .4, ease: 'power2.in' }, 3.3)
      .to(q('#mEnv'), { opacity: 1, scale: 1, duration: .45, ease: 'back.out(2)' }, 3.55)
      .to(q('#mEnv'), { x: -14, rotation: 5, duration: .28 }, 4.1)
      .to(q('#mTrail'), { opacity: 1, duration: .12 }, 4.38)
      .to(q('#mEnv'), { x: 170, y: -60, rotation: -16, scale: .6, duration: .5, ease: 'power3.in' }, 4.38)
      .to(q('#mEnv'), { opacity: 0, duration: .15 }, 4.75)
      .fromTo(q('#mPing'), { scale: .4, opacity: 1, svgOrigin: '262 40' }, { scale: 3.4, opacity: 0, duration: .8, repeat: 1, immediateRender: false }, 4.8)
      .to({}, { duration: .2 });
  });

  // 每周 1V1：学生的铅笔先在草稿纸上画出弯弯绕绕的一条线，这周做的三件事一张张拍上去；导师的红笔再把它拉成一个方向
  loop($('#dMeet'), (tl, q, h) => {
    const wave = q('#tWave')[0], line = q('#tLine')[0], pencil = q('#tPencil')[0], pen = q('#tPen')[0];
    const WL = wave.getTotalLength(), LL = line.getTotalLength();
    const P0 = { x: 40, y: 122 }, R0 = { x: 250, y: 92 };   // 两支笔摆在 HTML 里时，笔尖所在的点
    const s = { w: 0, l: 0 }, temp = q('.tc, .tck, #tWave, #tLine, #tHead');
    const draw = (path, len, k, el, base) => {
      const pt = path.getPointAtLength(k * len);
      gsap.set(el, { x: pt.x - base.x, y: pt.y - base.y });
      path.style.strokeDashoffset = 1 - k;
    };
    tl.call(() => { lit(h, -1); lit(h, 0); }, null, 0)
      .set(temp, { opacity: 1 }, 0)
      .set([wave, line], { strokeDashoffset: 1 }, 0)
      .set(q('#tHead'), { opacity: 0 }, 0)
      .set(q('.tck'), { scale: 0, transformOrigin: C }, 0)
      .set(pencil, { x: -26, y: 30, opacity: 0 }, 0)
      .set(pen, { x: 30, y: 34, opacity: 0 }, 0)
      .to(pencil, { x: 0, y: 0, opacity: 1, duration: .45 }, .05)
      .fromTo(s, { w: 0 }, { w: 1, duration: 2.3, ease: 'sine.inOut', onUpdate: () => draw(wave, WL, s.w, pencil, P0) }, .5)
      .fromTo(q('.tc'), { y: -40, scale: 1.3, opacity: 0, transformOrigin: C }, { y: 0, scale: 1, opacity: 1, duration: .32, stagger: .6, ease: 'power3.in' }, .7)
      .to(pencil, { x: 236, y: 16, opacity: 0, duration: .45, ease: 'power2.in' }, 2.9)
      .call(() => { lit(h, 0, false); lit(h, 1); }, null, 3.1)
      .to(pen, { x: P0.x - R0.x, y: P0.y - R0.y, opacity: 1, duration: .5 }, 3.1)
      .to(wave, { opacity: .3, duration: .5 }, 3.4)
      .fromTo(s, { l: 0 }, { l: 1, duration: .8, ease: 'power2.inOut', immediateRender: false, onUpdate: () => draw(line, LL, s.l, pen, R0) }, 3.65)
      .set(q('#tHead'), { opacity: 1 }, 4.42)
      .to(pen, { x: 18, y: -20, duration: .45, ease: 'power2.out' }, 4.5)
      .to(q('.tck'), { scale: 1, duration: .28, stagger: .14, ease: 'back.out(3)' }, 4.5)
      .to([...temp, pen], { opacity: 0, duration: .4 }, 6.5);
  });

  // 一周：一根线扫过七天，自己做的日子长出进度，见面的日子弹出 1V1，卡住的那天冒出一封信
  loop($('#scWeek').closest('.span'), (tl, q, h) => {
    const T = 3.2, at = el => (+el.dataset.d * 42.67 + 18) / 292 * T, temp = q('.wk-fill, .wk-meet, #wkMail');
    tl.call(() => { lit(h, -1); lit(h, 0); }, null, 0)
      .set(temp, { opacity: 1 }, 0)
      .set(q('.wk-fill'), { scaleY: 0, transformOrigin: '50% 100%' }, 0)
      .set(q('.wk-meet'), { scale: 0, transformOrigin: C }, 0)
      .set(q('#wkMail'), { scale: 0, y: 0, transformOrigin: '50% 100%' }, 0)
      .fromTo(q('#wkHead'), { x: 0, opacity: 1 }, { x: 292, duration: T, ease: 'none' }, 0)
      .to(q('#wkHead'), { opacity: 0, duration: .3 }, T);
    q('.wk-fill').forEach(el => tl.to(el, { scaleY: 1, duration: .55, ease: 'back.out(1.4)' }, at(el)));
    q('.wk-meet').forEach((el, k) => { tl.to(el, { scale: 1, duration: .45, ease: 'back.out(2.6)' }, at(el)); if (!k) tl.call(lit, [h, 1], at(el)); });
    q('#wkMail').forEach(el => tl.to(el, { scale: 1, y: -6, duration: .45, ease: 'back.out(2.6)' }, at(el) + .35).call(lit, [h, 2], at(el) + .35));
    tl.to(temp, { opacity: 0, duration: .35 }, T + 1.8);
  });

  // 一月：四周一格格走完，窗口里的东西一块块长出来，贴上 v1；然后是报告和路线图
  loop($('#scMonth').closest('.span'), (tl, q, h) => {
    const temp = q('.mo-wk, .mo-blk, #moV1, .mo-bar, #moRoute, .mo-node');
    tl.call(() => lit(h, -1), null, 0)
      .set(temp, { opacity: 1 }, 0)
      .set(q('.mo-wk'), { scaleX: 0, transformOrigin: '0 50%' }, 0)
      .set(q('.mo-blk, #moV1, .mo-node'), { scale: 0, transformOrigin: C }, 0)
      .set(q('.mo-bar'), { scaleY: 0, transformOrigin: '50% 100%' }, 0)
      .set(q('#moRoute'), { strokeDashoffset: 1 }, 0)
      .to(q('.mo-wk'), { scaleX: 1, duration: .5, stagger: .5, ease: 'none' }, .2)
      .to(q('.mo-blk'), { scale: 1, duration: .45, stagger: .5, ease: 'back.out(1.8)' }, .45)
      .call(lit, [h, 0], 2.2)
      .to(q('#moV1'), { scale: 1, duration: .5, ease: 'back.out(3)' }, 2.2)
      .call(lit, [h, 1], 2.9)
      .fromTo(q('#moRep'), { y: 8 }, { y: 0, duration: .4 }, 2.9)
      .to(q('.mo-bar'), { scaleY: 1, duration: .45, stagger: .14, ease: 'back.out(1.6)' }, 2.9)
      .call(lit, [h, 2], 3.7)
      .fromTo(q('#moMap'), { y: 8 }, { y: 0, duration: .4 }, 3.7)
      .to(q('#moRoute'), { strokeDashoffset: 0, duration: .8, ease: 'power2.inOut' }, 3.7)
      .to(q('.mo-node'), { scale: 1, duration: .3, stagger: .3, ease: 'back.out(3)' }, 3.75)
      .to(temp, { opacity: 0, duration: .35 }, 6);
  });

  // 一年：十二个月亮完，作品集摊开，路演开场，底下的对勾排成一长串
  loop($('#scYear').closest('.span'), (tl, q, h) => {
    const temp = q('.yr-m, .yr-tick, .yr-aud'), fan = [-17, 0, 17];
    tl.call(() => lit(h, -1), null, 0)
      .set(temp, { opacity: 1 }, 0)
      .set(q('.yr-m, .yr-tick, .yr-aud'), { scale: 0, transformOrigin: C }, 0)
      .set(q('.yr-card'), { rotation: 0, x: 0, transformOrigin: '193px 96px' }, 0)
      .set(q('#yrScreen'), { scale: .9, opacity: .35, svgOrigin: '280 40' }, 0)
      .to(q('.yr-m'), { scale: 1, duration: .3, stagger: .09, ease: 'back.out(2.4)' }, .15)
      .call(lit, [h, 0], 1.4)
      .to(q('.yr-card'), { rotation: i => fan[i], x: i => fan[i] * .9, duration: .7, ease: 'back.out(1.8)' }, 1.4)
      .call(lit, [h, 1], 2.4)
      .to(q('#yrScreen'), { scale: 1, opacity: 1, duration: .45, ease: 'back.out(2.4)' }, 2.4)
      .to(q('.yr-aud'), { scale: 1, duration: .35, stagger: .12, ease: 'back.out(2.6)' }, 2.6)
      .call(lit, [h, 2], 3.4)
      .to(q('.yr-tick'), { scale: 1, duration: .28, stagger: .07, ease: 'back.out(3)' }, 3.4)
      .to(temp, { opacity: 0, duration: .35 }, 6.1)
      .to(q('.yr-card'), { rotation: 0, x: 0, duration: .35, ease: 'power2.inOut' }, 6.1);
  });

  // firsts：这一屏钉住，跟着滚动一条条点亮：图标亮起、红色的部分弹出来、打勾、计数加一；往回滚会倒回去
  {
    const fc = $('#fc'), rows = $$('[data-first]'), LEAD = .35;
    let shown = -1;
    const count = n => { if (n === shown) return; shown = n; fc.textContent = n; gsap.fromTo(fc, { yPercent: 28, scale: .8 }, { yPercent: 0, scale: 1, duration: .45, ease: 'back.out(2.6)', overwrite: true }); };
    gsap.set(rows, { opacity: .26 });
    gsap.set('.firsts-list .fa', { scale: 0, transformOrigin: '50% 50%' });
    const tl = gsap.timeline({
      defaults: { ease: 'power2.out' },
      onUpdate() { count(clamp(0, rows.length, Math.floor(tl.time() - LEAD + .45))); },
      scrollTrigger: { trigger: '#firsts', pin: true, start: 'top top', end: '+=230%', scrub: .4, anticipatePin: 1 },
    });
    tl.to({}, { duration: LEAD });
    rows.forEach((li, i) => {
      const t = LEAD + i, fi = $('.fi', li), m = $('.mk', li)._mark; m.played = true;
      tl.to(li, { opacity: 1, duration: .3 }, t)
        .fromTo(fi, { '--k': 0, scale: 1, rotate: 0 }, { '--k': 1, scale: 1.12, rotate: -6, duration: .25 }, t + .05)
        .to(fi, { scale: 1, rotate: 0, duration: .35, ease: 'back.out(3)' }, t + .3)
        .to($$('.fa', li), { scale: 1, duration: .35, stagger: .12, ease: 'back.out(2.6)' }, t + .22)
        .to(m.strokes, { rev: 1.06, duration: .3, stagger: .12, ease: 'power2.inOut' }, t + .4);
    });
    tl.to({}, { duration: .7 });
    count(0);
  }

  // 一周 / 一月 / 一年：竖着排，划到就自己填实
  $$('[data-span]').forEach(el => {
    const big = $('.big', el);
    gsap.fromTo(big, { '--fill': '0%' }, { '--fill': '100%', duration: 1.2, ease: 'power2.inOut', scrollTrigger: { trigger: big, start: 'top 78%' } });
    gsap.from($('.scn', el), { y: 40, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: big, start: 'top 72%' } });
  });
  // 照片和作品：一张张落到桌面上
  $$('[data-shot]').forEach((f, i) => gsap.from(f, { y: 70, rotate: (i % 2 ? 9 : -9), opacity: 0, scale: .92, duration: 1, ease: 'power3.out', delay: (i % 2) * .1, scrollTrigger: { trigger: f, start: 'top 92%' } }));
  // 导师照片：从下往上揭开
  $$('[data-photo]').forEach(f => {
    gsap.fromTo(f, { clipPath: 'inset(100% 0 0 0 round 18px)' }, { clipPath: 'inset(0% 0 0 0 round 18px)', duration: 1.3, ease: 'power4.inOut', scrollTrigger: { trigger: f, start: 'top 82%' } });
    gsap.fromTo($('img', f), { scale: 1.14 }, { scale: 1, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: f, start: 'top 82%' } });
  });
  // 工具：8 颗键帽从上面掉下来；之后像有人在打字，一颗颗被按下去，按下时键底漏出这个工具自己颜色的光
  {
    const tiles = $$('#stack li'); let k = -1, timer = null;
    gsap.from(tiles, { y: -38, opacity: 0, duration: .75, ease: 'bounce.out', stagger: .07, scrollTrigger: { trigger: '#stack', start: 'top 82%' } });
    const press = (t, ms) => { clearTimeout(t._up); t.classList.add('on'); if (ms) t._up = setTimeout(() => t.classList.remove('on'), ms); };
    const next = () => { k = (k + 1) % tiles.length; press(tiles[k], 300); };
    ScrollTrigger.create({ trigger: '#stack', start: 'top 80%', end: 'bottom 10%', onToggle: self => { clearInterval(timer); if (self.isActive) timer = setInterval(next, 640); } });
    tiles.forEach(t => {
      // 鼠标移上去就按下（键底漏出这个工具自己的光），移开弹起
      t.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') press(t, 0); });
      t.addEventListener('pointerdown', () => press(t, 0));
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => t.addEventListener(e, () => { clearTimeout(t._up); t._up = setTimeout(() => t.classList.remove('on'), 90); }));
    });
  }

  // 尾：最后那个 NOT
  {
    const mk = $('.finale-mk');
    ScrollTrigger.create({ trigger: mk, start: 'top 62%', once: true, onEnter: () => mk._mark.play(0) });
    gsap.fromTo(mk, { scale: .8, rotate: -4 }, { scale: 1, rotate: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: mk, start: 'top 80%' } });
    gsap.from('.finale-t .ln>span', { yPercent: 115, duration: 1.1, ease: 'power4.out', stagger: .14, scrollTrigger: { trigger: '.finale-t', start: 'top 88%' } });
  }

  // 答题卡底下：涂卡的铅笔滚进来，橡皮掉下来
  gsap.from('.pencil', { x: -70, rotation: -7, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.props', start: 'top 94%' } });
  gsap.from('.eraser', { y: -34, rotation: 14, opacity: 0, duration: .8, ease: 'bounce.out', delay: .25, scrollTrigger: { trigger: '.props', start: 'top 94%' } });
  // 答题卡从深色页面底下升上来
  gsap.from('.card-in', { y: 60, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '#card', start: 'top 80%' } });
}

/* ---------- 桌面俯拍场景：里面按 300×162 摆，整体跟着容器宽度缩放 ---------- */
{
  const base = f => parseFloat(f.style.getPropertyValue('--w')) || 300;
  const fit = new ResizeObserver(es => es.forEach(e => e.target.style.setProperty('--k', e.contentRect.width / base(e.target))));
  $$('.flat').forEach(f => { f.style.setProperty('--k', f.clientWidth / base(f)); fit.observe(f); });
}

/* ---------- 履历：六行一屏列完。高亮自己一行行往下走（点哪行就停在哪行），亮起的那行展开一句说明，其余退后 ---------- */
{
  const list = $('#cv'), rows = $$('li', list);
  let cur = 0, lock = 0;
  const place = () => { const r = rows[cur]; list.style.setProperty('--hy', (r.offsetTop - 2) + 'px'); list.style.setProperty('--hh', (r.offsetHeight + 4) + 'px'); };
  const pick = i => { if (i === cur) return; cur = i; rows.forEach((r, j) => r.classList.toggle('on', j === i)); place(); };
  rows.forEach((r, i) => {
    r.addEventListener('click', () => { lock = performance.now() + 8000; pick(i); });
    r.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { lock = performance.now() + 2500; pick(i); } });
  });
  new ResizeObserver(place).observe(list);
  let timer = null;
  new IntersectionObserver(([e]) => {
    clearInterval(timer);
    if (e.isIntersecting && live) timer = setInterval(() => { if (performance.now() > lock) pick((cur + 1) % rows.length); }, 2600);
  }, { threshold: .4 }).observe(list);
  place();
  if (live) gsap.from(rows, { y: 34, opacity: 0, duration: .8, ease: 'power3.out', stagger: .07, clearProps: 'opacity,transform', scrollTrigger: { trigger: list, start: 'top 84%' } });
}

/* ---------- 答题卡上沿：和开头那一撕呼应的毛边 ---------- */
{
  const r = rng(404), n = 60;
  const top = Array.from({ length: n + 1 }, (_, i) => `${(i / n * 100).toFixed(2)}% ${(18 + r() * 62 + Math.sin(i * .7) * 14).toFixed(1)}%`);
  $('.card-edge').style.clipPath = `polygon(0 100%,${top.join(',')},100% 100%)`;
}

/* ---------- 定价：月付 / 年付 ---------- */
{
  const seg = $('.seg'), num = $('#pNum'), unit = $('#pUnit'), extra = $('#pExtra');
  const PLAN = { month: [4980, '/ 月'], year: [59760, '/ 年'] }, fmt = v => Math.round(v).toLocaleString('en-US'), o = { v: 4980 };
  $$('button', seg).forEach(b => b.addEventListener('click', () => {
    const plan = b.dataset.plan; if ((seg.dataset.plan || 'month') === plan) return;
    seg.dataset.plan = plan;
    $$('button', seg).forEach(x => x.setAttribute('aria-selected', x === b));
    extra.classList.toggle('on', plan === 'year');
    const [to, u] = PLAN[plan];
    unit.textContent = u;
    if (live) {
      gsap.to(o, { v: to, duration: .8, ease: 'power3.out', overwrite: true, onUpdate: () => { num.textContent = fmt(o.v); } });
      gsap.fromTo(num, { y: plan === 'year' ? 18 : -18 }, { y: 0, duration: .6, ease: 'back.out(2)' });
    } else num.textContent = fmt(to);
    if (ScrollTrigger) setTimeout(() => ScrollTrigger.refresh(), 650);
  }));
}

/* ---------- 答题卡：三道题拼成发给导师的第一句话 ---------- */
const form = $('#omr'), msg = $('#msg');
function message() {
  const f = new FormData(form), age = f.get('age'), state = f.get('state'), topic = f.get('topic');
  let s = '你好，我想了解创造者计划。';
  if (age || state) s += `孩子${age || ''}${age && state ? '，' : ''}${state || ''}。`;
  if (topic) s += `想先聊：${topic}。`;
  return s;
}
let typing = null;
form.addEventListener('change', () => {
  const s = message();
  if (!live) { msg.textContent = s; return; }
  const from = msg.textContent, keep = [...s].findIndex((c, i) => c !== from[i]);
  const o = { n: keep < 0 ? s.length : keep };
  typing?.kill();
  typing = gsap.to(o, { n: s.length, duration: (s.length - o.n) * .035, ease: 'none', onUpdate: () => { msg.textContent = s.slice(0, Math.round(o.n)); } });
});
$('#copy').addEventListener('click', async e => {
  const b = e.currentTarget, s = message();
  try { await navigator.clipboard.writeText(s); b.textContent = '已复制 ✓'; }
  catch { const r = document.createRange(); r.selectNodeContents(msg); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); b.textContent = '已选中，请长按复制'; }
  setTimeout(() => { b.textContent = '复制这句话'; }, 2200);
});

/* ---------- 吸底的微信入口：撕开以后出现，答题卡在屏幕上时让开 ---------- */
{
  const bar = $('#bar'); bar.hidden = false;
  const mentor = $('#tools'), card = $('#card');
  const sync = () => {
    const past = mentor.getBoundingClientRect().top < H * .85, c = card.getBoundingClientRect();
    bar.classList.toggle('on', past && !(c.top < H * .8 && c.bottom > H * .3));
  };
  addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync); sync();
}

/* ---------- 桌面端侧栏：答题卡的填涂格，滚到哪一节涂到哪一格；点一下跳过去 ---------- */
if (desk) {
  const rail = $('#rail'); rail.hidden = false;
  const items = $$('a[href^="#"]', rail).slice(1).map(a => ({ a, sec: $(a.getAttribute('href')), bar: $('i', a) }));
  const first = $('#tools');
  const sync = () => {
    rail.classList.toggle('on', first.getBoundingClientRect().top < H * .6);
    let cur = null;
    for (const it of items) {
      const r = it.sec.getBoundingClientRect(), p = clamp(0, 1, (H * .5 - r.top) / r.height);
      it.bar.style.setProperty('--p', p.toFixed(3));
      if (r.top < H * .5) cur = it;
    }
    items.forEach(it => it.a.classList.toggle('on', it === cur));
    rail.classList.toggle('tight', !!cur && cur.sec.id === 'card');
  };
  if (gsap) gsap.ticker.add(sync); else { addEventListener('scroll', sync, { passive: true }); sync(); }

  // 键盘：数字键 1–8 按下对应的键帽（工具那一屏在眼前的时候）
  const keys = $$('#stack li');
  addEventListener('keydown', e => {
    const i = '12345678'.indexOf(e.key); if (i < 0 || e.repeat || e.metaKey || e.ctrlKey || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const r = keys[i].getBoundingClientRect(); if (r.bottom < 0 || r.top > H) return;
    keys[i].classList.add('on');
  });
  addEventListener('keyup', e => { const i = '12345678'.indexOf(e.key); if (i >= 0) keys[i].classList.remove('on'); });
}

/* ---------- 不承诺的三件事：划到眼前，红笔一条条划掉 ---------- */
{
  const nots = $('#nots');
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { setTimeout(() => nots.classList.add('on'), 350); io.disconnect(); } }, { threshold: .8 }).observe(nots);
}

addEventListener('load', () => { if (live) ScrollTrigger.refresh(); });
