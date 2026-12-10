// NOT 标志的唯一定义：笔画坐标、带状网格、墨迹着色器。
// 网站（main.js）和规范手册（brand/manual.js）都从这里取，改这里两边一起变。

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

/* ---------- 笔画定义（坐标在各自的 viewBox 里） ---------- */
export const D2R = Math.PI / 180;
export const seg = (a, b, n = 18) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
export const quad = (a, c, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
});
export const arc = (cx, cy, rx, ry, a0, a1, n = 72, spiral = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, a = (a0 + (a1 - a0) * t) * D2R, k = 1 + spiral * t;
  return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
});
// NOT 的整体姿态：先右倾 12°，再整体上扬 7°
export const notXf = ([x, y]) => {
  x += Math.tan(-12 * D2R) * y;
  const a = -7 * D2R, dx = x - 150, dy = y - 110;
  return [150 + dx * Math.cos(a) - dy * Math.sin(a), 110 + dx * Math.sin(a) + dy * Math.cos(a)];
};
export const N = pts => pts.map(notXf);

export const MARKS = {
  not: { vb: [-110, -50, 520, 330], strokes: [
    { p: N(seg([0, -6], [0, 146])), w: 30, dry: .5 },
    { p: N(seg([-2, -2], [80, 142])), w: 30, dry: .65 },
    { p: N(seg([78, 146], [78, -8])), w: 30, dry: .85 },
    { p: N(arc(164, 70, 44, 70, -75, -75 - 392)), w: 28, dry: .8 },
    { p: N(seg([230, 0], [346, 0])), w: 28, dry: .6 },
    { p: N(seg([288, -4], [288, 148])), w: 28, dry: .9 },
    { p: N(quad([-36, 197], [160, 181], [358, 190])), w: 22, dry: 1.05 },
    { p: N(quad([-12, 237], [150, 223], [324, 230])), w: 22, dry: 1.15 },
  ] },
  tick: { vb: [0, 0, 60, 48], strokes: [
    { p: seg([5, 25], [20, 42]), w: 7, dry: .3 },
    { p: quad([19, 42], [34, 22], [56, 4]), w: 7, dry: 1 },
  ] },
  cross: { vb: [0, 0, 48, 48], strokes: [
    { p: seg([7, 7], [41, 41]), w: 7, dry: .8 },
    { p: seg([42, 6], [6, 42]), w: 7, dry: 1 },
  ] },
  circle: { vb: [0, 0, 110, 64], strokes: [
    { p: arc(55, 32, 50, 27, -115, -115 - 405, 90, -.07), w: 4.6, dry: .9 },
  ] },
  double: { vb: [0, 0, 120, 40], strokes: [
    { p: quad([3, 13], [60, 3], [117, 8]), w: 7, dry: 1 },
    { p: quad([12, 31], [60, 22], [106, 26]), w: 7, dry: 1.15 },
  ] },
};

/* ---------- 带状网格 ---------- */
export function ribbon(pts, w) {
  const n = pts.length, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [];
  const L = [0];
  for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = L[n - 1], hw = w * .64;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
    const nx = -ty, ny = tx, [x, y] = pts[i];
    pos.set([x + nx * hw, -(y + ny * hw), 0, x - nx * hw, -(y - ny * hw), 0], i * 6);
    uv.set([L[i] / len, 0, L[i] / len, 1], i * 4);
    if (i < n - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return { geo, len };
}

export const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uReveal, uLen, uWidth, uSeed, uDry, uDpr;
uniform vec3 uColor;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*noise(p); p *= 2.03; a *= .5; } return s; }
void main(){
  float s = vUv.x, y = vUv.y*2.0-1.0, px = s*uLen, w = max(uWidth, 1.0);
  // 笔的轻重：起笔顿一下，收笔变细
  float prof = mix(1.0, .58, smoothstep(.68, 1.0, s)) * mix(.86, 1.0, smoothstep(0.0, .1, s));
  // 毛边
  float edgeN = fbm(vec2(px/w*1.6 + uSeed*7.0, y*1.4 + uSeed)) - .5;
  float d = abs(y)/(.78*prof) + edgeN*.26;
  float a = 1.0 - smoothstep(.9, 1.0, d);
  // 起笔圆头、收笔拖尾
  a *= smoothstep(0.0, w*.3, px + (1.0-y*y)*w*.42 - w*.3 + edgeN*w*.5);
  float tail = noise(vec2(y*7.0 + uSeed*3.0, 2.0));
  a *= smoothstep(0.0, w*.4, (uLen-px) + (1.0-y*y)*w*.3 - w*.25 - tail*w*1.5*uDry);
  // 飞白：笔毛的条纹沿笔画方向拉长，越到后面墨越少
  float br = noise(vec2(y*8.0 + uSeed*13.0, px/w*.34))*.55 + noise(vec2(y*27.0 + uSeed*5.0, px/w*.9))*.45;
  float dry = smoothstep(.22, 1.0, s) * uDry;
  float thr = dry*.74;
  float ink = smoothstep(thr-.12, thr+.05, br + (1.0-dry)*.32);
  // 纸面吃墨：墨少的时候只沾到纸的凸起
  float tooth = noise(gl_FragCoord.xy/uDpr*.9)*.6 + noise(gl_FragCoord.xy/uDpr*.33)*.4;
  ink *= smoothstep(dry*.6-.3, dry*.6+.1, tooth + .22);
  a *= mix(ink, 1.0, .0);
  // 书写进度
  a *= 1.0 - smoothstep(uReveal-.03, uReveal, s);
  // 墨色：浓处更深
  vec3 col = mix(uColor, uColor*.8, br*.5*(1.0-dry) + (1.0-smoothstep(0.0,.12,s))*.2);
  col *= .98 + tooth*.14;
  gl_FragColor = vec4(col, a*.95);
}`;
