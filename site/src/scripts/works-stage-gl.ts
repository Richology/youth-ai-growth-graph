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
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { boardColour, CH, CW, loadCoverFonts, paintCover, paintSpine, type BookInfo, type Pass } from './works-book-covers';

export type { BookInfo };

/**
 * The works shelf: every work is a portrait hardback with its own cover design
 * (see works-book-covers.ts). Covers are matte paper with raised spot gloss and
 * small foil details. Books stand spine-out; the selected one turns to show its cover.
 */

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
  /** The shelved book under the pointer leans out; pass null when the pointer leaves. */
  hover(dx: number | null): void;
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

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`cover failed: ${url}`));
    image.src = url;
  });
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
  await loadCoverFonts(books);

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
      bumpScale: 3,
    }));
  }

  const entries = books.map((book, index) => {
    const thickness = thicknessOf(index);
    const cloth = keep(new MeshStandardMaterial({ color: boardColour(book), roughness: .84 }));
    const cover = printed(CW, (ctx, pass) => paintCover(ctx, pass, book, images[index]));
    const spineWidth = Math.round(thickness * CH);
    const spine = printed(spineWidth, (ctx, pass) => paintSpine(ctx, pass, book, spineWidth));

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
    return { outer, inner, shadow, shadowMaterial, thickness, pull: 0, steps: 0, left: 0, right: 0, shown: false };
  });

  const count = books.length;
  let bookHeight = 1;
  let pointerX = 0;
  let pointerY = 0;
  let tiltX = 0;
  let tiltY = 0;
  let lastTime = 0;
  let hovered = 0;

  let stageWidth = 1;
  const corner = new Vector3();
  const UP = new Vector3(0, 1, 0);

  /* Where a book lands on screen, in CSS pixels from the stage centre. Measured after
     projection: the spines stand nearer the camera than the shelf line, so they are drawn wider apart. */
  function measure(entry: typeof entries[number], scale: number) {
    let left = Infinity;
    let right = -Infinity;
    for (let i = 0; i < 4; i += 1) {
      corner.set((i & 1 ? .5 : -.5) * BOOK_W * scale, 0, (i & 2 ? .5 : -.5) * entry.thickness * scale)
        .applyAxisAngle(UP, entry.outer.rotation.y)
        .add(entry.outer.position)
        .project(camera);
      const x = corner.x * stageWidth / 2;
      if (x < left) left = x;
      if (x > right) right = x;
    }
    entry.left = left;
    entry.right = right;
  }

  const stepsAt = (dx: number) => {
    let best = 0;
    let bestGap = Infinity;
    for (const entry of entries) {
      if (!entry.shown) continue;
      const gap = Math.max(entry.left - dx, dx - entry.right, 0);
      // Seen from the middle, each book hides the near side of the one beyond it, so the nearer book wins.
      if (gap < bestGap || (gap === bestGap && Math.abs(entry.steps) < Math.abs(best))) { bestGap = gap; best = entry.steps; }
    }
    return bestGap <= bookHeight * .04 ? best : 0;
  };

  return {
    get spacing() { return bookHeight * .42; },
    resize(width, height) {
      bookHeight = Math.min(height * .82, width * .5);
      camera.aspect = width / height;
      camera.fov = 2 * Math.atan(height / 2 / distance) * 180 / Math.PI;
      camera.position.set(0, distance * .085, distance);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      stageWidth = width;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
    },
    pointer(x, y) {
      pointerX = clamp(x, -1, 1);
      pointerY = clamp(y, -1, 1);
    },
    stepsAt,
    hover(dx) { hovered = dx === null ? 0 : stepsAt(dx); },
    render(position, velocity, alpha) {
      const now = performance.now();
      const delta = lastTime ? Math.min(.05, (now - lastTime) / 1000) : .016;
      lastTime = now;
      const ease = 1 - Math.exp(-delta * 6);
      tiltX += (pointerX - tiltX) * ease;
      tiltY += (pointerY - tiltY) * ease;
      let busy = Math.abs(pointerX - tiltX) + Math.abs(pointerY - tiltY) > .002;

      const lean = clamp(-velocity * .03, -.1, .1);
      const floor = -bookHeight * .5;
      canvas.style.opacity = String(alpha);
      for (let index = 0; index < count; index += 1) {
        const entry = entries[index];
        // Wrap so the shelf is endless: every book sits within half a lap of the centre.
        const offset = ((index - position) % count + count * 1.5) % count - count / 2;
        const away = Math.abs(offset);
        const open = smooth(Math.max(0, 1 - away));
        // The book going round the back tucks behind the last one on its side, and comes out from behind the last one on the other.
        const edge = smooth(clamp((count / 2 - away) / .5, 0, 1));
        const tuck = 1 - edge;
        const side = Math.sign(offset);
        const x = side * ((away - tuck) * SHELF_STEP + OPEN_GAP * smooth(Math.min(away, 1))) * bookHeight;
        const intro = (1 - alpha) * (1 - alpha);
        const scale = bookHeight * (1 + .07 * open) * (1 - .08 * intro);

        const wanted = hovered !== 0 && Math.round(offset) === hovered && Math.abs(velocity) < .6 ? 1 : 0;
        entry.pull += (wanted - entry.pull) * (1 - Math.exp(-delta * 12));
        if (Math.abs(wanted - entry.pull) > .004) busy = true; else entry.pull = wanted;

        entry.outer.visible = edge > .001;
        entry.outer.position.set(x, floor, (open * .16 + entry.pull * .07 - tuck * .78) * bookHeight);
        entry.outer.rotation.y = HALF_PI + (OPEN_YAW - HALF_PI) * open + tiltX * .34 * open + intro * (1.1 + index * .12);
        entry.inner.scale.setScalar(scale);
        entry.inner.position.y = scale * .5 + (open * .02 + entry.pull * .018) * bookHeight;
        entry.inner.rotation.x = tiltY * .1 * open;
        entry.inner.rotation.z = lean * (1 - open * .6);
        entry.shadow.scale.set(scale * (BOOK_W + .16), 1, scale * (entry.thickness + .2));
        entry.shadow.position.y = 1;
        entry.shadowMaterial.opacity = .34 * edge * alpha;
        entry.shown = edge > .5;
        entry.steps = Math.round(offset);
        measure(entry, scale);
      }
      if (!busy) lastTime = 0;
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
