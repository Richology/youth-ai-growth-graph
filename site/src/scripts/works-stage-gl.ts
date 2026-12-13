import {
  BoxGeometry,
  CanvasTexture,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type Material,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * The works shelf: every work is a cloth-bound portrait book. The landscape
 * artwork is a glossy plate tipped onto the matte cloth, the lettering is foil.
 * Books stand spine-out; the selected one turns to show its cover.
 */

export interface BookInfo {
  cover: string;
  title: string;
  number: string;
  category: string;
  /** Already includes the role, e.g. "作者 · 某某". */
  byline?: string;
  author?: string;
}

export interface StageGL {
  /** Drag distance, in CSS pixels, that moves the shelf by one book. */
  readonly spacing: number;
  resize(width: number, height: number): void;
  /** position and velocity are measured in books (velocity per second). Returns true while still easing. */
  render(position: number, velocity: number, alpha: number): boolean;
  /** Pointer position over the stage, each axis in -1…1. */
  pointer(x: number, y: number): void;
  /** How many books away a click at dx pixels from the stage centre lands. */
  stepsAt(dx: number): number;
  dispose(): void;
}

/* Book proportions, in book heights. */
const BOOK_W = 2 / 3;
const BOARD = .012;
const OVERHANG = .012;
const thicknessOf = (index: number) => .1 + .03 * ((index * 37) % 5) / 4;

/* Shelf layout, in book heights. */
const SHELF_STEP = .14;
const OPEN_GAP = .31;
const OPEN_YAW = .56;
const HALF_PI = Math.PI / 2;

const CW = 1024;
const CH = 1536;
const SERIF = `'Noto Serif SC','Songti SC','STSong','Source Han Serif SC','SimSun',Georgia,serif`;
const SANS = `'Noto Sans SC',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif`;
const FOIL = '#e3c485';

type Pass = 'color' | 'orm' | 'bump';
type Ink = 'cloth' | 'ink' | 'foil' | 'plate';
interface Palette { cloth: string; ink: string }

/* roughness lives in G, metalness in B */
const ORM: Record<Ink, string> = {
  cloth: 'rgb(255,236,0)',
  ink: 'rgb(255,205,0)',
  foil: 'rgb(255,62,255)',
  plate: 'rgb(255,78,0)',
};
const BUMP: Record<Ink, string> = { cloth: '#808080', ink: '#878787', foil: '#676767', plate: '#727272' };

function tone(pass: Pass, ink: Ink, palette: Palette) {
  if (pass === 'orm') return ORM[ink];
  if (pass === 'bump') return BUMP[ink];
  if (ink === 'foil') return FOIL;
  if (ink === 'ink') return palette.ink;
  return palette.cloth;
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`cover failed: ${url}`));
    image.src = url;
  });
}

/** Cloth colour follows the artwork's dominant hue, held to one saturation and lightness so the set reads as a series. */
function paletteOf(image: HTMLImageElement): Palette {
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;
  let x = 0;
  let y = 0;
  let weight = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const chroma = max - min;
    if (chroma < .08) continue;
    let hue = max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
    hue *= Math.PI / 3;
    x += Math.cos(hue) * chroma;
    y += Math.sin(hue) * chroma;
    weight += chroma;
  }
  const hue = weight > 4 ? (Math.atan2(y, x) * 180 / Math.PI + 360) % 360 : 190;
  return { cloth: `hsl(${hue.toFixed(0)} 40% 29%)`, ink: `hsl(${hue.toFixed(0)} 34% 82%)` };
}

function weaveTile() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const over = (x % 4 < 2) !== (y % 4 < 2);
      const value = (over ? 150 : 104) + (Math.random() - .5) * 56;
      const i = (y * size + x) * 4;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

function ground(ctx: CanvasRenderingContext2D, pass: Pass, palette: Palette, weave: HTMLCanvasElement, width: number, height: number) {
  ctx.fillStyle = tone(pass, 'cloth', palette);
  ctx.fillRect(0, 0, width, height);
  if (pass === 'orm') return;
  ctx.save();
  ctx.globalAlpha = pass === 'bump' ? .6 : .11;
  if (pass === 'color') ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(weave, 'repeat')!;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, size: number, max: number) {
  let px = size;
  ctx.font = `${weight} ${px}px ${family}`;
  while (px > 24 && ctx.measureText(text).width > max) {
    px -= 4;
    ctx.font = `${weight} ${px}px ${family}`;
  }
  return px;
}

function spaced(ctx: CanvasRenderingContext2D, value: string) {
  (ctx as unknown as { letterSpacing: string }).letterSpacing = value;
}

function drawCover(ctx: CanvasRenderingContext2D, pass: Pass, book: BookInfo, image: HTMLImageElement, palette: Palette, weave: HTMLCanvasElement) {
  const left = 96;
  const right = CW - 96;
  ground(ctx, pass, palette, weave, CW, CH);

  /* blind-stamped frame: pressed into the cloth, no colour */
  ctx.lineWidth = 6;
  ctx.strokeStyle = pass === 'bump' ? '#5c5c5c' : pass === 'orm' ? ORM.cloth : 'rgba(0,0,0,.14)';
  ctx.strokeRect(44, 44, CW - 88, CH - 88);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = tone(pass, 'foil', palette);
  ctx.font = `600 46px ${SERIF}`;
  spaced(ctx, '4px');
  ctx.fillText(`No. ${book.number}`, left, 156);
  ctx.textAlign = 'right';
  ctx.fillStyle = tone(pass, 'ink', palette);
  ctx.font = `500 32px ${SANS}`;
  spaced(ctx, '6px');
  ctx.fillText(book.category, right, 154);
  spaced(ctx, '0px');
  ctx.fillStyle = tone(pass, 'foil', palette);
  ctx.fillRect(left, 186, right - left, 3);

  /* the plate: the whole 16:9 artwork, uncropped */
  const plateW = right - left;
  const plateH = Math.round(plateW * 9 / 16);
  const plateY = 250;
  if (pass === 'color') {
    const ratio = image.naturalWidth / image.naturalHeight;
    const target = 16 / 9;
    let sw = image.naturalWidth;
    let sh = image.naturalHeight;
    if (ratio > target) sw = sh * target; else sh = sw / target;
    ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, left, plateY, plateW, plateH);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,.4)';
    ctx.strokeRect(left + 1, plateY + 1, plateW - 2, plateH - 2);
  } else {
    ctx.fillStyle = tone(pass, 'plate', palette);
    ctx.fillRect(left, plateY, plateW, plateH);
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = tone(pass, 'foil', palette);
  ctx.strokeRect(left - 14, plateY - 14, plateW + 28, plateH + 28);

  ctx.textAlign = 'left';
  ctx.fillStyle = tone(pass, 'foil', palette);
  const titleSize = fitFont(ctx, book.title, 700, SERIF, 136, plateW);
  const titleY = plateY + plateH + 150 + titleSize * .5;
  ctx.fillText(book.title, left, titleY);
  if (book.byline) {
    ctx.fillStyle = tone(pass, 'ink', palette);
    ctx.font = `500 38px ${SANS}`;
    spaced(ctx, '3px');
    ctx.fillText(book.byline, left, titleY + 92);
    spaced(ctx, '0px');
  }

  ctx.fillStyle = tone(pass, 'foil', palette);
  ctx.fillRect(left, CH - 172, right - left, 3);
  ctx.font = `italic 600 40px ${SERIF}`;
  ctx.fillText('It’s NOT School', left, CH - 104);
  ctx.textAlign = 'right';
  ctx.fillStyle = tone(pass, 'ink', palette);
  ctx.font = `500 30px ${SANS}`;
  spaced(ctx, '6px');
  ctx.fillText('学员作品', right, CH - 106);
  spaced(ctx, '0px');
}

function vertical(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, size: number, x: number, top: number, room: number) {
  ctx.textBaseline = 'middle';
  if (/^[\x20-\x7e]+$/.test(text)) {
    ctx.save();
    ctx.translate(x, top);
    ctx.rotate(HALF_PI);
    ctx.textAlign = 'left';
    fitFont(ctx, text, weight, family, size, room);
    ctx.fillText(text, 0, 0);
    ctx.restore();
    return;
  }
  const chars = [...text];
  const step = Math.min(size * 1.14, room / chars.length);
  const px = Math.min(size, step / 1.08);
  ctx.font = `${weight} ${px}px ${family}`;
  ctx.textAlign = 'center';
  chars.forEach((char, index) => ctx.fillText(char, x, top + step * (index + .5)));
}

function drawSpine(ctx: CanvasRenderingContext2D, pass: Pass, book: BookInfo, palette: Palette, weave: HTMLCanvasElement, width: number) {
  const centre = width / 2;
  ground(ctx, pass, palette, weave, width, CH);
  const foil = tone(pass, 'foil', palette);

  ctx.fillStyle = foil;
  ctx.fillRect(0, 84, width, 4);
  ctx.fillRect(0, 96, width, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(width * .34)}px ${SERIF}`;
  ctx.fillText(book.number, centre, 160);
  ctx.fillRect(width * .22, 214, width * .56, 3);

  vertical(ctx, book.title, 700, SERIF, Math.min(width * .54, 92), centre, 270, 640);

  if (book.author) {
    ctx.fillStyle = tone(pass, 'ink', palette);
    vertical(ctx, book.author, 500, SANS, Math.min(width * .28, 44), centre, 1010, 300);
  }

  ctx.fillStyle = foil;
  ctx.fillRect(0, CH - 190, width, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 700 ${Math.round(width * .3)}px ${SERIF}`;
  ctx.fillText('NOT', centre, CH - 136);
  ctx.fillRect(0, CH - 96, width, 2);
  ctx.fillRect(0, CH - 86, width, 4);
}

function paperTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 8;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f2ebda';
  ctx.fillRect(0, 0, 256, 8);
  for (let x = 0; x < 256; x += 1) {
    ctx.fillStyle = `rgba(92,74,44,${(.05 + Math.random() * .22).toFixed(3)})`;
    if (Math.random() > .35) ctx.fillRect(x, 0, 1, 8);
  }
  return canvas;
}

function shadowTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(.55, 'rgba(0,0,0,.45)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

const smooth = (value: number) => value * value * (3 - 2 * value);
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export async function createStageGL(canvas: HTMLCanvasElement, books: BookInfo[]): Promise<StageGL> {
  const images = await Promise.all(books.map(book => loadImage(book.cover)));
  try { await Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 1500))]); } catch { /* draw with what we have */ }

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(item: T) => { disposables.push(item); return item; };
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = keep(pmrem.fromScene(room, .04));
  scene.environment = environment.texture;
  scene.environmentIntensity = .95;
  pmrem.dispose();
  (room as unknown as { dispose?: () => void }).dispose?.();
  const key = new DirectionalLight(0xfff4e2, 1.5);
  key.position.set(-600, 900, 1400);
  scene.add(key);

  const camera = new PerspectiveCamera(30, 1, 10, 8000);
  const distance = 1700;

  const weave = weaveTile();
  const weaveBump = keep(new CanvasTexture(weave));
  weaveBump.wrapS = weaveBump.wrapT = RepeatWrapping;
  weaveBump.repeat.set(10, 14);
  const paperMap = keep(new CanvasTexture(paperTexture()));
  paperMap.colorSpace = SRGBColorSpace;
  paperMap.anisotropy = anisotropy;
  const paper = keep(new MeshStandardMaterial({ map: paperMap, roughness: .96 }));
  const paperPlain = keep(new MeshStandardMaterial({ color: 0xf2ebda, roughness: .96 }));
  const shadowMap = keep(new CanvasTexture(shadowTexture()));
  const shadowGeometry = keep(new PlaneGeometry(1, 1));
  shadowGeometry.rotateX(-HALF_PI);

  function texture(source: HTMLCanvasElement, colour: boolean) {
    const map = keep(new CanvasTexture(source));
    if (colour) map.colorSpace = SRGBColorSpace;
    map.anisotropy = anisotropy;
    return map;
  }

  function printed(width: number, draw: (ctx: CanvasRenderingContext2D, pass: Pass) => void) {
    const maps = (['color', 'orm', 'bump'] as Pass[]).map(pass => {
      const surface = document.createElement('canvas');
      surface.width = width;
      surface.height = CH;
      draw(surface.getContext('2d')!, pass);
      return texture(surface, pass === 'color');
    });
    return keep(new MeshStandardMaterial({
      map: maps[0],
      roughnessMap: maps[1],
      metalnessMap: maps[1],
      roughness: 1,
      metalness: 1,
      bumpMap: maps[2],
      bumpScale: 2.2,
    }));
  }

  const entries = books.map((book, index) => {
    const thickness = thicknessOf(index);
    const palette = paletteOf(images[index]);
    const cloth = keep(new MeshStandardMaterial({ color: palette.cloth, roughness: .93, bumpMap: weaveBump, bumpScale: 1.4 }));
    const cover = printed(CW, (ctx, pass) => drawCover(ctx, pass, book, images[index], palette, weave));
    const spineWidth = Math.round(thickness * CH);
    const spine = printed(spineWidth, (ctx, pass) => drawSpine(ctx, pass, book, palette, weave, spineWidth));

    const outer = new Group();
    const inner = new Group();
    outer.add(inner);

    const boardGeometry = keep(new BoxGeometry(BOOK_W - BOARD, 1, BOARD));
    const front = new Mesh(boardGeometry, [cloth, cloth, cloth, cloth, cover, cloth] as Material[]);
    front.position.set(BOARD / 2, 0, thickness / 2 - BOARD / 2);
    const back = new Mesh(boardGeometry, cloth);
    back.position.set(BOARD / 2, 0, -thickness / 2 + BOARD / 2);
    const spineGeometry = keep(new BoxGeometry(BOARD, 1, thickness));
    const spineMesh = new Mesh(spineGeometry, [cloth, spine, cloth, cloth, cloth, cloth] as Material[]);
    spineMesh.position.set(-BOOK_W / 2 + BOARD / 2, 0, 0);
    const blockGeometry = keep(new BoxGeometry(BOOK_W - BOARD - OVERHANG, 1 - OVERHANG * 2, thickness - BOARD * 2));
    const block = new Mesh(blockGeometry, [paper, paperPlain, paperPlain, paperPlain, paperPlain, paperPlain] as Material[]);
    block.position.set((BOARD - OVERHANG) / 2, 0, 0);
    inner.add(front, back, spineMesh, block);

    const shadowMaterial = keep(new MeshBasicMaterial({ map: shadowMap, color: 0x1d323b, transparent: true, depthWrite: false, opacity: .3 }));
    const shadow = new Mesh(shadowGeometry, shadowMaterial);
    shadow.renderOrder = -1;
    outer.add(shadow);

    scene.add(outer);
    return { outer, inner, shadow, shadowMaterial, thickness };
  });

  const count = books.length;
  let bookHeight = 1;
  let pointerX = 0;
  let pointerY = 0;
  let tiltX = 0;
  let tiltY = 0;
  let lastTime = 0;

  return {
    get spacing() { return bookHeight * .42; },
    resize(width, height) {
      bookHeight = Math.min(height * .82, width * .5);
      camera.aspect = width / height;
      camera.fov = 2 * Math.atan(height / 2 / distance) * 180 / Math.PI;
      camera.position.set(0, distance * .085, distance);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
    },
    pointer(x, y) {
      pointerX = clamp(x, -1, 1);
      pointerY = clamp(y, -1, 1);
    },
    stepsAt(dx) {
      const distanceIn = Math.abs(dx) / bookHeight;
      if (distanceIn < OPEN_GAP + SHELF_STEP * .4) return 0;
      return Math.sign(dx) * clamp(Math.round((distanceIn - OPEN_GAP) / SHELF_STEP), 1, 3);
    },
    render(position, velocity, alpha) {
      const now = performance.now();
      const delta = lastTime ? Math.min(.05, (now - lastTime) / 1000) : .016;
      lastTime = now;
      const ease = 1 - Math.exp(-delta * 6);
      tiltX += (pointerX - tiltX) * ease;
      tiltY += (pointerY - tiltY) * ease;
      const busy = Math.abs(pointerX - tiltX) + Math.abs(pointerY - tiltY) > .002;
      if (!busy) lastTime = 0;

      const lean = clamp(-velocity * .03, -.1, .1);
      const floor = -bookHeight * .5;
      canvas.style.opacity = String(alpha);
      for (let index = 0; index < count; index += 1) {
        const entry = entries[index];
        // Wrap so the shelf is endless: every book sits within half a lap of the centre.
        const offset = ((index - position) % count + count * 1.5) % count - count / 2;
        const away = Math.abs(offset);
        const open = smooth(Math.max(0, 1 - away));
        const edge = smooth(clamp((count / 2 - away) / .6, 0, 1));
        const side = Math.sign(offset);
        const x = (offset * SHELF_STEP + side * OPEN_GAP * smooth(Math.min(away, 1))) * bookHeight;
        const intro = (1 - alpha) * (1 - alpha);
        const scale = bookHeight * (1 + .07 * open) * edge * (1 - .08 * intro);

        entry.outer.visible = edge > .001;
        entry.outer.position.set(x, floor, open * bookHeight * .16);
        entry.outer.rotation.y = HALF_PI + (OPEN_YAW - HALF_PI) * open + tiltX * .34 * open + intro * (1.1 + index * .12);
        entry.inner.scale.setScalar(scale);
        entry.inner.position.y = scale * .5 + open * bookHeight * .02;
        entry.inner.rotation.x = tiltY * .1 * open;
        entry.inner.rotation.z = lean * (1 - open * .6);
        entry.shadow.scale.set(scale * (BOOK_W + .16), 1, scale * (entry.thickness + .2));
        entry.shadow.position.y = 1;
        entry.shadowMaterial.opacity = .34 * edge * alpha;
      }
      renderer.render(scene, camera);
      return busy;
    },
    dispose() {
      entries.forEach(entry => scene.remove(entry.outer));
      disposables.forEach(item => item.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
