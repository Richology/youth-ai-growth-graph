import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  WebGLRenderer,
  type Texture,
} from 'three';

/** Geometry of the strip, shared with the DOM overlay (see WorkStage.astro). */
export const STAGE = {
  /** Resting cover height as a share of the stage height. */
  coverHeight: 0.78,
  /** Resting cover width may not exceed this share of the stage width. */
  coverMaxWidth: 0.56,
  /** How much larger the centred cover is drawn. */
  activeScale: 1.1,
  /** Distance between neighbouring covers, in resting cover widths. */
  spacing: 1.12,
  cornerRadius: 14,
};

export interface StageGL {
  /** Distance between two neighbouring covers in CSS pixels. */
  readonly spacing: number;
  resize(width: number, height: number): void;
  /** position and velocity are measured in covers (velocity per second). */
  render(position: number, velocity: number, alpha: number): void;
  dispose(): void;
}

const vertexShader = /* glsl */ `
  uniform vec2 uSize;
  uniform float uScale;
  uniform float uX;
  uniform float uRadius;
  uniform float uVel;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec2 p = position.xy * uSize * uScale;
    float lag = (uv.y - .5) * (uv.y - .5) * 4.;
    float x = p.x + uX + uVel * uSize.x * .02 * lag;
    float a = x / uRadius;
    vec3 bent = vec3(sin(a) * uRadius, p.y, (cos(a) - 1.) * uRadius - abs(uVel) * 22.);
    gl_Position = projectionMatrix * viewMatrix * vec4(bent, 1.);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uSize;
  uniform float uCorner;
  uniform float uActive;
  uniform float uVel;
  uniform float uShift;
  uniform float uAlpha;
  varying vec2 vUv;

  void main() {
    vec2 uv = (vUv - .5) * .94 + .5;
    uv.x += uShift * .028;
    float split = uVel * .0018;
    vec3 color = vec3(
      texture2D(uMap, uv + vec2(split, 0.)).r,
      texture2D(uMap, uv).g,
      texture2D(uMap, uv - vec2(split, 0.)).b
    );
    float luma = dot(color, vec3(.2126, .7152, .0722));
    float rest = 1. - uActive;
    color = mix(color, vec3(luma), .18 * rest);

    vec2 q = abs(vUv - .5) * uSize - (uSize * .5 - uCorner);
    float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uCorner;
    float edge = max(fwidth(d), .0001);
    float mask = 1. - smoothstep(-edge, edge, d);

    gl_FragColor = vec4(color, mask * uAlpha * mix(.7, 1., uActive));
    #include <colorspace_fragment>
  }
`;

function loadTexture(loader: TextureLoader, url: string) {
  return new Promise<Texture>((resolve, reject) => loader.load(url, resolve, undefined, reject));
}

export async function createStageGL(canvas: HTMLCanvasElement, urls: string[]): Promise<StageGL> {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const loader = new TextureLoader();
  let textures: Texture[];
  try {
    textures = await Promise.all(urls.map(url => loadTexture(loader, url)));
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  textures.forEach(texture => {
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.magFilter = LinearFilter;
    texture.anisotropy = anisotropy;
  });

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 10, 6000);
  const geometry = new PlaneGeometry(1, 1, 32, 8);
  const size = new Vector2(1, 1);
  const count = textures.length;
  const distance = 1300;
  let spacing = 1;
  let radius = 1;

  const materials = textures.map(texture => new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uMap: { value: texture },
      uSize: { value: size },
      uCorner: { value: STAGE.cornerRadius },
      uScale: { value: 1 },
      uX: { value: 0 },
      uRadius: { value: 1 },
      uVel: { value: 0 },
      uActive: { value: 0 },
      uShift: { value: 0 },
      uAlpha: { value: 0 },
    },
  }));
  const meshes = materials.map(material => {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });

  return {
    get spacing() { return spacing; },
    resize(width, height) {
      let coverHeight = height * STAGE.coverHeight;
      let coverWidth = coverHeight * 16 / 9;
      if (coverWidth > width * STAGE.coverMaxWidth) {
        coverWidth = width * STAGE.coverMaxWidth;
        coverHeight = coverWidth * 9 / 16;
      }
      size.set(coverWidth, coverHeight);
      spacing = coverWidth * STAGE.spacing;
      radius = Math.max(width * 1.25, 1500);
      camera.aspect = width / height;
      camera.fov = 2 * Math.atan(height / 2 / distance) * 180 / Math.PI;
      camera.position.set(0, 0, distance);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
    },
    render(position, velocity, alpha) {
      const speed = Math.max(-3.2, Math.min(3.2, velocity));
      for (let index = 0; index < count; index += 1) {
        // Wrap so the strip is endless: every cover sits within half a lap of the centre.
        const offset = ((index - position) % count + count * 1.5) % count - count / 2;
        const closeness = Math.max(0, 1 - Math.abs(offset));
        const eased = closeness * closeness * (3 - 2 * closeness);
        const uniforms = materials[index].uniforms;
        uniforms.uX.value = offset * spacing;
        uniforms.uScale.value = 1 + (STAGE.activeScale - 1) * eased;
        uniforms.uActive.value = eased;
        uniforms.uShift.value = Math.max(-1.5, Math.min(1.5, offset));
        uniforms.uVel.value = speed;
        uniforms.uRadius.value = radius;
        uniforms.uAlpha.value = alpha;
        meshes[index].visible = Math.abs(offset) < 3;
      }
      renderer.render(scene, camera);
    },
    dispose() {
      meshes.forEach(mesh => scene.remove(mesh));
      geometry.dispose();
      materials.forEach(material => material.dispose());
      textures.forEach(texture => texture.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
