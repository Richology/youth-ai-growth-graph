import * as THREE from "three";
import { ridgePine, masonrySpan, waterfallGallery, boatwrightCove, easternFerry, westernRopeway } from "./strait";
import { nebulaCloud } from "./nebula";
import { coastalDetails } from "./coastal-details";
import { buildWaterfall } from "./waterfall";
import { TerrainWater, WATER_LEVEL } from "./water";
import { heightAt, landscapeGeometry, populateLandscape, buildBridge, rockMaterial, makePavilion, terrainSite, buildFootpath, terrainOccludes } from "./landscape";
import { starLayout, STAR_CENTERS } from "./star-layout";
import type { DomainScreenPosition, GraphData, GraphDomain, GraphEdge, GraphNode, ViewMode } from "./types";

interface RendererCallbacks {
  onHover: (node: GraphNode | null, point?: { x: number; y: number }) => void;
  onSelect: (node: GraphNode | null) => void;
  onLabels: (positions: DomainScreenPosition[]) => void;
}

interface NodeVisual {
  node: GraphNode;
  mesh: THREE.Mesh;
  halo: THREE.Mesh;
  platform: THREE.Group;
  star: THREE.Vector3;
  terrain: THREE.Vector3;
  baseScale: number;
  landmark: boolean;
}

interface EdgeVisual {
  edge: GraphEdge;
  line: THREE.Line;
  source: NodeVisual;
  target: NodeVisual;
  terrainPoints: THREE.Vector3[];
}

const EDGE_SEGMENTS = 64;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function seeded(index: number): number {
  const value = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function radianceTexture() {
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
  const ctx=canvas.getContext('2d')!,gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'rgba(255,255,255,.65)');gradient.addColorStop(.16,'rgba(255,255,255,.23)');
  gradient.addColorStop(.42,'rgba(255,255,255,.065)');gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);return new THREE.CanvasTexture(canvas);
}

function stellarTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  glow.addColorStop(0, '#ffffff'); glow.addColorStop(.025, '#ffffff');
  glow.addColorStop(.07, '#ffffffb0'); glow.addColorStop(.2, '#ffffff25');
  glow.addColorStop(.5, '#ffffff08'); glow.addColorStop(1, '#ffffff00');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 256, 256);
  const flare = ctx.createLinearGradient(16, 0, 240, 0);
  flare.addColorStop(0, '#ffffff00'); flare.addColorStop(.5, '#ffffff55'); flare.addColorStop(1, '#ffffff00');
  ctx.fillStyle = flare; ctx.fillRect(16, 127.5, 224, 1);
  ctx.translate(128,128); ctx.rotate(Math.PI/2); ctx.translate(-128,-128);
  ctx.fillRect(16,127.5,224,1);
  return new THREE.CanvasTexture(canvas);
}

export class GraphRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly data: GraphData;
  private readonly starPositions: Map<string, THREE.Vector3>;
  private readonly callbacks: RendererCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  private readonly world = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly nodes = new Map<string, NodeVisual>();
  private readonly edges: EdgeVisual[] = [];
  private readonly enabledDomains = new Set<string>();
  private readonly domainById: Map<string, GraphDomain>;
  private readonly starField: THREE.Points;
  private readonly starLightMap = stellarTexture();
  private readonly terrainLightMap = radianceTexture();
  private readonly starDecor = new THREE.Group();
  private readonly ropeway = westernRopeway();
  private readonly ferry = easternFerry(WATER_LEVEL);
  private readonly terrainDecor = new THREE.Group();
  private readonly water: TerrainWater;
  private lastFrameTime=0;
  private lastWaterFrame=0;
  private readonly terrain: THREE.Mesh;
  private frame = 0;
  private active = true;
  private view: ViewMode = "star";
  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private dragging = false;
  private dragged = false;
  private previousPointer = { x: 0, y: 0 };
  private targetRotation = { x: -0.08, y: -0.16 };
  private targetZoom = 18.5;
  private transitionProgress = 1;
  private reducedMotion = false;
  private pointers = new Map<number, {x:number;y:number}>();
  private pinchDistance = 0;
  private zoomRay = new THREE.Vector2();
  private terrainPan = new THREE.Vector2();
  private zoomAt(clientX:number, clientY:number, zoom:number) {
    if(this.view==='terrain') {
      const rect=this.canvas.getBoundingClientRect(), projection=this.camera.projectionMatrix.elements;
      this.zoomRay.set(
        (2*(clientX-rect.left)/rect.width-1+projection[8])/projection[0],
        (1-2*(clientY-rect.top)/rect.height+projection[9])/projection[5]
      );
    }
    this.targetZoom=clamp(zoom,this.view==='terrain'?8.5:11.5,42);
  }
  private cameras = { star: { x:-.08,y:-.16,zoom:18.5 }, terrain: { x:.435,y:-.072,zoom:26 } };
  private dirtyFrames = 120;
  private focusFrames = 0;
  private invalidate() { this.dirtyFrames = 90; if (!this.frame && this.active) this.animate(); }


  constructor(canvas: HTMLCanvasElement, data: GraphData, callbacks: RendererCallbacks) {
    this.canvas = canvas;
    this.data = data;
    this.starPositions = starLayout(data);
    this.callbacks = callbacks;
    this.domainById = new Map(data.domains.map((domain) => [domain.id, domain]));
    data.domains.forEach((domain) => this.enabledDomains.add(domain.id));
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.water = new TerrainWater(()=>this.invalidate());
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera.position.set(0, 0.7, this.targetZoom);
    this.scene.add(this.world);
    const ambient = new THREE.HemisphereLight("#e4edf4", "#605e50", .92);
    const key = new THREE.DirectionalLight("#ffe3b6", 3.7);
    key.position.set(-11, 8, 5);
    key.castShadow = true; key.shadow.mapSize.set(2048,2048);
    Object.assign(key.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:50});
    key.shadow.intensity = .76; key.shadow.radius = 3; key.shadow.bias = -.001; key.shadow.normalBias = .025;
    const rim = new THREE.DirectionalLight("#dce9f4", .95);
    rim.position.set(10, 4, -9);
    const fill = new THREE.DirectionalLight("#edf3f5", .3);
    fill.position.set(1, 3, 12);
    this.scene.add(ambient, key, rim, fill);
    this.starField = this.createStarField();
    this.scene.add(this.starField);
    this.createStarDecor();
    this.world.add(this.starDecor);
    this.terrain = new THREE.Mesh(
      landscapeGeometry(),
      rockMaterial(() => this.invalidate(),this.water.timeUniform,-.24,this.water.captureUniform),
    );
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(27, 22), new THREE.ShadowMaterial({ opacity: .055, depthWrite: false }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -3.2;
    ground.receiveShadow = true;
    this.terrainDecor.add(ground);
    this.terrain.visible = false;
    this.terrain.renderOrder = -2;
    this.terrain.receiveShadow = true; this.terrain.castShadow = true;
    this.water.group.visible=false;
    this.world.add(this.terrain, this.terrainDecor,this.water.group);
    this.createNodes();
    this.createEdges();
    this.createTerrainDecor();
    this.bindEvents();
    this.resize();
  }

  private createStarField(): THREE.Points {
    const positions: number[] = [];
    for (let index = 0; index < 1800; index += 1) positions.push((seeded(index * 3) - 0.5) * 38, (seeded(index * 3 + 1) - 0.5) * 26, (seeded(index * 3 + 2) - 0.5) * 24 - 4);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    return new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#a5bed9", map: this.starLightMap, size: 0.16, transparent: true, opacity: 0.48, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  }

  private createStarDecor() {
    const texture = new THREE.TextureLoader().load('/textures/nebula-emission-v2.png', () => this.invalidate());
    texture.colorSpace = THREE.SRGBColorSpace;

    this.data.domains.forEach((domain, index) => {
      const cloud = nebulaCloud(domain.color, index + 1, texture);
      cloud.userData.domainId = domain.id;
      const center = new THREE.Vector3(...STAR_CENTERS[domain.id]);
      center.x *= 1.52; center.y *= 1.28;
      cloud.position.copy(center);
      this.starDecor.add(cloud);
    });
  }

  private createNodes() {
    const geometry = new THREE.SphereGeometry(0.105, 16, 12);
    const haloGeometry = new THREE.RingGeometry(0.13, 0.145, 32);
    const glowTexture=radianceTexture();
    const landmarkIds=new Set<string>();
    for(const id of new Set(this.data.nodes.map(n=>n.subdomain_id))) {
      const members=this.data.nodes.filter(n=>n.subdomain_id===id).sort((a,b)=>b.metrics.total_incident-a.metrics.total_incident||a.id.localeCompare(b.id));
      if(members[0]) landmarkIds.add(members[0].id);
    }
    this.data.nodes.forEach((node) => {
      const domain = this.domainById.get(node.domain_id)!;
      const material = new THREE.MeshBasicMaterial({ color: domain.color, toneMapped:false, transparent: true, opacity: .92 });
      const mesh = new THREE.Mesh(geometry, material);
      const halo = new THREE.Mesh(haloGeometry, new THREE.MeshBasicMaterial({ color: domain.color, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
      halo.position.z = -0.02;
      mesh.add(halo);
      const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color:domain.color,toneMapped:false,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending}));glow.scale.set(1.6,1.6,1);mesh.add(glow);
      const baseScale = 0.64 + Math.min(node.metrics.total_incident, 10) * 0.10;
      const star = this.starPositions.get(node.id)!;
      const ordinal = this.data.nodes.filter(n => n.domain_id === node.domain_id).indexOf(node);
      const site = terrainSite(node.domain_id, ordinal, node.terrain_position);
      const { x, z } = site;
      const terrain = site.clone().add(new THREE.Vector3(0, .18, 0));
      mesh.scale.setScalar(baseScale);
      mesh.position.copy(star);
      mesh.userData.nodeId = node.id;
      this.world.add(mesh);
      const landmark=landmarkIds.has(node.id);
      const platform = new THREE.Group();
      const radius=landmark?.27:.12;
      const baseGeometry=new THREE.CylinderGeometry(radius,radius*1.2,landmark?.055:.025,landmark?12:8);
      const vertices=baseGeometry.getAttribute('position');
      for(let i=0;i<vertices.count;i++) {
        const x=vertices.getX(i),z=vertices.getZ(i),angle=Math.atan2(z,x),factor=1+Math.sin(angle*3+ordinal)*.075;
        vertices.setXYZ(i,x*factor,vertices.getY(i),z*factor);
      }
      baseGeometry.computeVertexNormals();
      const base = new THREE.Mesh(baseGeometry, new THREE.MeshStandardMaterial({ color: landmark?"#999782":"#777767", roughness: .98 }));
      base.receiveShadow=true;
      const platformRim = new THREE.Mesh(new THREE.TorusGeometry(radius*.9, 0.009, 8, 32), new THREE.MeshBasicMaterial({ color: domain.color, transparent: true, opacity: 0.78 }));
      platformRim.rotation.x = Math.PI / 2;
      platformRim.position.y = landmark?.032:.018;
      platform.add(base, platformRim);
      if(landmark) {
        const lower=new THREE.Mesh(new THREE.CylinderGeometry(radius*1.18,radius*1.24,.025,14),new THREE.MeshStandardMaterial({color:'#c0b69c',roughness:.94}));
        lower.position.y=-.03;lower.receiveShadow=true;platform.add(lower);
      }
      platform.position.set(x, site.y + (landmark?.032:.014), z);
      platform.visible = false;
      this.terrainDecor.add(platform);
      this.nodes.set(node.id, { node, mesh, halo, platform, star, terrain, baseScale, landmark });
    });
  }

  private createEdges() {
    for (const edge of this.data.edges) {
      const source = this.nodes.get(edge.source);
      const target = this.nodes.get(edge.target);
      if (!source || !target) continue;
      const geometry = new THREE.BufferGeometry().setFromPoints(Array.from({ length: EDGE_SEGMENTS + 1 }, () => new THREE.Vector3()));
      const material = edge.type === "requires"
        ? new THREE.LineBasicMaterial({ color: "#d8e3e4", transparent: true, opacity: 0.22 })
        : new THREE.LineDashedMaterial({ color: "#aeb5b6", dashSize: edge.type === "supports" ? 0.09 : 0.025, gapSize: edge.type === "supports" ? 0.075 : 0.085, transparent: true, opacity: 0.14 });
      const line = new THREE.Line(geometry, material);
      line.renderOrder = 0;
      this.world.add(line);
      const terrainPoints = Array.from({length:EDGE_SEGMENTS + 1}, (_, i) => {
        const t=i/EDGE_SEGMENTS, point=source.terrain.clone().lerp(target.terrain,t);
        // Keep relationships above the surface, with a subtle lift over the valley.
        point.y=Math.max(point.y, heightAt(point.x,point.z)+.20)+Math.sin(t*Math.PI)*.18;
        return point;
      });
      this.edges.push({ edge, line, source, target, terrainPoints });
    }
  }

  private createTerrainDecor() {
    populateLandscape(this.terrainDecor, [...this.nodes.values()].map(v => v.terrain),this.terrain.material as THREE.MeshStandardMaterial);
    this.terrainDecor.add(buildWaterfall(this.water.timeUniform));
    this.terrainDecor.add(coastalDetails(this.water.timeUniform,[...this.nodes.values()].map(v=>v.terrain),()=>this.invalidate(),this.water.captureUniform));
    this.terrainDecor.add(this.ropeway.group,this.ferry.group, masonrySpan(), waterfallGallery(), boatwrightCove(), ridgePine());
    const bridges = [[[-3.55,-4.78],[-.17,-4.52]]];
    for (const domain of this.data.domains) {
      const members=[...this.nodes.values()].filter(v=>v.node.domain_id===domain.id);
      const subdomains=[...new Set(members.map(v=>v.node.subdomain_id))];
      for(const id of subdomains) this.terrainDecor.add(buildFootpath(members.filter(v=>v.node.subdomain_id===id).map(v=>v.terrain)));
    }
    for (const [a,b] of bridges) {
      const start = new THREE.Vector3(a[0],heightAt(a[0],a[1])+.065,a[1]);
      const end = new THREE.Vector3(b[0],heightAt(b[0],b[1])+.065,b[1]);
      this.terrainDecor.add(buildBridge(start,end));
    }
    for(const [x,z] of [[-5.5,-3.0],[5.5,2.0]]) this.terrainDecor.add(makePavilion(x,z));
    this.terrainDecor.visible = false;
  }

  private bindEvents() {
    this.canvas.addEventListener("pointerdown", (event) => { this.invalidate(); this.pointers.set(event.pointerId,{x:event.clientX,y:event.clientY}); if(this.pointers.size === 2) { const [a,b]=[...this.pointers.values()]; this.pinchDistance=Math.hypot(a.x-b.x,a.y-b.y); } this.dragging = true; this.dragged = false; this.previousPointer = { x: event.clientX, y: event.clientY }; this.canvas.setPointerCapture(event.pointerId); });
    this.canvas.addEventListener("pointermove", (event) => {
      this.invalidate();
      if(this.pointers.has(event.pointerId)) this.pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(this.pointers.size===2) {
        const [a,b]=[...this.pointers.values()], distance=Math.hypot(a.x-b.x,a.y-b.y);
        this.zoomAt((a.x+b.x)/2,(a.y+b.y)/2,this.targetZoom*this.pinchDistance/Math.max(distance,1));
        this.pinchDistance=distance;this.dragged=true;return;
      }
      if (this.dragging) {
        const dx = event.clientX - this.previousPointer.x;
        const dy = event.clientY - this.previousPointer.y;
        if (Math.abs(dx) + Math.abs(dy) > 2) this.dragged = true;
        this.targetRotation.y += dx * 0.004;
        this.targetRotation.x = clamp(this.targetRotation.x + dy * 0.0035, this.view === "terrain" ? 0.18 : -1.2, this.view === "terrain" ? 1.35 : 0.68);
        this.previousPointer = { x: event.clientX, y: event.clientY };
        return;
      }
      this.updatePointer(event);
      const hit = this.pickNode();
      const nodeId = hit?.node.id ?? null;
      if (nodeId !== this.hoveredId) { this.hoveredId = nodeId; this.callbacks.onHover(hit?.node ?? null, { x: event.clientX, y: event.clientY }); this.canvas.style.cursor = hit ? "pointer" : "grab"; }
      else if (hit) this.callbacks.onHover(hit.node, { x: event.clientX, y: event.clientY });
    });
    const finishPointer = (event: PointerEvent) => { this.pointers.delete(event.pointerId); if(this.pointers.size) { this.previousPointer=[...this.pointers.values()][0]; return; } if (!this.dragging) return; this.dragging = false; if (!this.dragged) { this.updatePointer(event); this.callbacks.onSelect(this.pickNode()?.node ?? null); } };
    this.canvas.addEventListener("pointerup", finishPointer);
    this.canvas.addEventListener("pointercancel", () => { this.dragging = false; this.pointers.clear(); });
    this.canvas.addEventListener("pointerleave", () => { if (!this.dragging) { this.hoveredId = null; this.callbacks.onHover(null); } });
    this.canvas.addEventListener("wheel", (event) => { event.preventDefault(); this.invalidate(); this.zoomAt(event.clientX,event.clientY,this.targetZoom + event.deltaY * 0.011); }, { passive: false });
    new ResizeObserver(() => this.resize()).observe(this.canvas);
    document.addEventListener("visibilitychange", () => { this.active = !document.hidden; if (this.active && !this.frame) this.animate(); });
  }

  private updatePointer(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private pickNode(): NodeVisual | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const meshes = [...this.nodes.values()].filter((visual) => visual.mesh.visible).map((visual) => visual.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    const localCamera=this.world.worldToLocal(this.camera.position.clone());
    for(const hit of hits) {
      const visual=this.nodes.get(hit.object.userData.nodeId);
      if(visual && (this.view!=='terrain' || !terrainOccludes(localCamera,visual.mesh.position))) return visual;
    }
    return null;
  }

  private animate = () => {
    if (!this.active) { this.frame = 0; return; }
    this.frame = 0;
    const moving=this.dirtyFrames-- > 0;
    const waterMoving=this.view==='terrain' && !this.reducedMotion;
    if (moving || waterMoving) this.frame = window.requestAnimationFrame(this.animate);
    const now=performance.now();
    if(!moving && waterMoving && now-this.lastWaterFrame<33) return;
    const delta=this.lastFrameTime ? (now-this.lastFrameTime)/1000 : 0;
    this.lastFrameTime=now;this.lastWaterFrame=now;
    if(waterMoving) {
      this.water.advance(delta);
      const time=this.water.timeUniform.value;
      this.ropeway.update(time);
      this.ferry.boat.position.z=.46+.37*Math.sin(time*.19);
      this.ferry.boat.position.y=WATER_LEVEL+.018*Math.sin(time*1.3);
      this.ferry.boat.rotation.z=.023*Math.sin(time*1.1);
    }
    if(!moving) {this.water.render(this.renderer,this.scene,this.camera);return;}
    const ease = this.reducedMotion ? 1 : 0.085;
    this.world.rotation.x += (this.targetRotation.x - this.world.rotation.x) * ease;
    this.world.rotation.y += (this.targetRotation.y - this.world.rotation.y) * ease;
    const dolly=(this.targetZoom-this.camera.position.z)*ease;
    this.camera.position.z+=dolly;
    if(this.view==='terrain') {
      this.terrainPan.addScaledVector(this.zoomRay,dolly);
      this.world.position.x+=this.zoomRay.x*dolly;
      this.world.position.y+=this.zoomRay.y*dolly;
    }
    if (this.transitionProgress < 1) this.transitionProgress = Math.min(1, this.transitionProgress + (this.reducedMotion ? 1 : 0.035));
    for (const visual of this.nodes.values()) visual.mesh.position.lerp(this.view === "star" ? visual.star : visual.terrain, this.reducedMotion ? 1 : 0.11);
    this.updateEdges();
    this.updateVisualState();
    this.updateEnvironment();
    if(this.focusFrames-- > 0 && this.selectedId) this.keepSelectionVisible();
    this.water.render(this.renderer, this.scene, this.camera);
    this.updateDomainLabels();
  };

  private keepSelectionVisible() {
    const visual=this.nodes.get(this.selectedId!); if(!visual) return;
    const rect=this.canvas.getBoundingClientRect();
    const panel=document.querySelector('#node-details')!.getBoundingClientRect();
    const mobile=window.innerWidth<768;
    this.world.updateMatrixWorld(true);
    const point=visual.mesh.position.clone().applyMatrix4(this.world.matrixWorld).project(this.camera);
    const x=(point.x*.5+.5)*rect.width,y=(-point.y*.5+.5)*rect.height;
    const top=mobile?25:90, bottom=mobile?Math.max(80,panel.top-rect.top-35):rect.height-90;
    const left=mobile?35:Math.min(350,rect.width*.35),right=rect.width-140;
    let dx=0,dy=0;
    if(mobile) {dx=rect.width*.5-x;dy=(top+bottom)*.5-y;}
    else {
      if(x<left) dx=left-x; if(x>right) dx=right-x;
      if(y<top) dy=top-y; if(y>bottom) dy=bottom-y;
      if(this.view==='terrain' && x>panel.left-rect.left-80 && y>panel.top-rect.top-55) dy=panel.top-rect.top-70-y;
    }
    const unit=2*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))*this.camera.position.z/rect.height;
    this.world.position.x+=dx*unit*.18;this.world.position.y-=dy*unit*.18;
  }

  private updateEdges() {
    for (const visual of this.edges) {
      const start = visual.source.mesh.position;
      const end = visual.target.mesh.position;
      const middle = start.clone().lerp(end, 0.5);
      if (this.view === "star") middle.z += visual.source.node.domain_id === visual.target.node.domain_id ? 0 : .35;
      else middle.y += 0.24 + start.distanceTo(end) * 0.025;
      const positions = visual.line.geometry.getAttribute("position") as THREE.BufferAttribute;
      const points = this.view === "terrain" && this.transitionProgress >= 1
        ? visual.terrainPoints : new THREE.QuadraticBezierCurve3(start, middle, end).getPoints(EDGE_SEGMENTS);
      points.forEach((point, index) => positions.setXYZ(index, point.x, point.y, point.z));
      positions.needsUpdate = true;
      visual.line.computeLineDistances();
    }
  }

  private updateVisualState() {
    for (const child of this.starDecor.children) {
      if (!child.userData.domainId) continue;
      child.visible = this.enabledDomains.has(child.userData.domainId);
      const selectedDomain = this.selectedId ? this.nodes.get(this.selectedId)?.node.domain_id : null;
      const focus = selectedDomain ? (selectedDomain === child.userData.domainId ? .65 : .32) : 1;
      child.traverse(object => {
        if (object instanceof THREE.Sprite) {
          object.material.opacity = THREE.MathUtils.lerp(object.material.opacity, object.material.userData.baseOpacity * focus, this.reducedMotion ? 1 : .12);
        } else if (object instanceof THREE.Points && object.material instanceof THREE.ShaderMaterial) {
          object.material.uniforms.focusOpacity.value = focus * (window.innerWidth < 768 ? .45 : 1);
        }
      });
    }
    const neighborIds = new Set<string>();
    if (this.selectedId) {
      neighborIds.add(this.selectedId);
      for (const visual of this.edges) { if (visual.edge.source === this.selectedId) neighborIds.add(visual.edge.target); if (visual.edge.target === this.selectedId) neighborIds.add(visual.edge.source); }
    }
    for (const visual of this.nodes.values()) {
      const visible = this.enabledDomains.has(visual.node.domain_id);
      visual.mesh.visible = visible;
      visual.platform.visible = visible && this.view === "terrain";
      const rim=visual.platform.children[1] as THREE.Mesh<THREE.TorusGeometry,THREE.MeshBasicMaterial>;
      const emphasized=visual.node.id===this.selectedId||visual.node.id===this.hoveredId;
      rim.visible=visual.landmark||emphasized;
      rim.material.opacity=emphasized?.9:.45;
      if (!visible) continue;
      const material = visual.mesh.material as THREE.MeshBasicMaterial;
      const active = !this.selectedId || neighborIds.has(visual.node.id);
      const worldDepth = visual.star.clone().applyMatrix4(this.world.matrixWorld).z;
      const depth = this.view === "star" ? clamp(THREE.MathUtils.mapLinear(worldDepth, -3, 3, .72, 1.0), .6, 1) : .98;
      material.opacity += ((active ? depth : depth * (this.view === "star" ? .30 : .70)) - material.opacity) * (this.reducedMotion ? 1 : 0.12);
      const selectedScale = visual.node.id === this.selectedId ? 1.65 : visual.node.id === this.hoveredId ? 1.3 : 1;
      const targetScale = visual.baseScale * selectedScale * (this.view === "terrain" ? 0.86 : .68);
      material.color.set(this.domainById.get(visual.node.domain_id)!.color);
      if (this.view === "star") material.color.lerp(new THREE.Color("#ffffff"), .76);
      visual.mesh.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), this.reducedMotion ? 1 : 0.14);
      const glow=visual.mesh.children.find(c=>c instanceof THREE.Sprite) as THREE.Sprite;
      glow.scale.setScalar(this.view === 'star' ? 3.5 : 1.1);
      glow.material.map = this.view === 'star' ? this.starLightMap : this.terrainLightMap;
      (glow.material as THREE.SpriteMaterial).opacity=(active ? (this.view === 'star' ? .95 : .44) : (this.view === 'star' ? .16 : .24)) * depth;
      if (this.view === 'star') visual.halo.quaternion.copy(this.world.quaternion).invert().multiply(this.camera.quaternion);
      else visual.halo.quaternion.identity();

      (visual.halo.material as THREE.MeshBasicMaterial).opacity = visual.node.id === this.selectedId ? .65 : visual.node.id === this.hoveredId ? .35 : 0;
    }
    for (const visual of this.edges) {
      const visible = this.enabledDomains.has(visual.source.node.domain_id) && this.enabledDomains.has(visual.target.node.domain_id);
      visual.line.visible = visible;
      if (!visible) continue;
      const connected = this.selectedId && (visual.edge.source === this.selectedId || visual.edge.target === this.selectedId);
      const material = visual.line.material as THREE.LineBasicMaterial;
      const sameDomain = visual.source.node.domain_id === visual.target.node.domain_id;
      const base = this.view === "terrain" ? (sameDomain ? .22 : .065) : (sameDomain ? .42 : .19);
      material.opacity += ((this.selectedId ? (connected ? .78 : base * (this.view==="star"?.22:.40)) : base) - material.opacity) * (this.reducedMotion ? 1 : 0.14);
      material.color.set(visual.source.node.domain_id === visual.target.node.domain_id || connected ? this.domainById.get(visual.source.node.domain_id)!.color : this.view === "terrain" ? "#b8c2a5" : "#b2c1c1");
    }
  }

  private updateEnvironment() {
    const terrainMaterial = this.terrain.material as THREE.MeshStandardMaterial;
    const starMaterial = this.starField.material as THREE.PointsMaterial;
    if(this.view === "terrain") terrainMaterial.userData.loadTexture();
    terrainMaterial.opacity = this.view === "terrain" ? Math.min(1, terrainMaterial.opacity + (this.reducedMotion ? 1 : 0.12)) : 0;
    starMaterial.opacity += ((this.view === "star" ? 0.8 : 0.025) - starMaterial.opacity) * (this.reducedMotion ? 1 : 0.1);
    this.terrain.visible = this.view === "terrain";
    this.terrainDecor.visible = this.view === "terrain";
    this.water.group.visible = this.view === "terrain";
    this.starDecor.visible = this.view === "star";
  }

  private updateDomainLabels() {
    const rect = this.canvas.getBoundingClientRect();
    const positions: DomainScreenPosition[] = this.data.domains.map((domain) => {
      const members = [...this.nodes.values()].filter((visual) => visual.node.domain_id === domain.id && visual.mesh.visible);
      const center = members.reduce((total, visual) => total.add(visual.mesh.position), new THREE.Vector3()).multiplyScalar(1 / Math.max(members.length, 1));
      center.y += this.view === "terrain" ? .55 : -.45;
      center.applyMatrix4(this.world.matrixWorld).project(this.camera);
      return { id: domain.id, kind: "domain", x: (center.x * 0.5 + 0.5) * rect.width, y: (-center.y * 0.5 + 0.5) * rect.height, visible: members.length > 0 && center.z > -1 && center.z < 1 };
    });
    const keyIds=new Set<string>();
    if(this.selectedId) {
      keyIds.add(this.selectedId);
      for(const {edge} of this.edges) { if(edge.source===this.selectedId) keyIds.add(edge.target); if(edge.target===this.selectedId) keyIds.add(edge.source); }
    }
    if (!this.selectedId && (this.view === 'star' || this.enabledDomains.size < this.data.domains.length)) {
      for(const domain of this.data.domains) [...this.nodes.values()].filter(v=>v.node.domain_id===domain.id).sort((a,b)=>b.node.metrics.total_incident-a.node.metrics.total_incident).slice(0,window.innerWidth<768?1:this.view==='star'?3:2).forEach(v=>keyIds.add(v.node.id));
    }
    if(this.hoveredId) keyIds.add(this.hoveredId);
    const localCamera=this.world.worldToLocal(this.camera.position.clone());
    for(const visual of this.nodes.values()) {
      const point=visual.mesh.position.clone().applyMatrix4(this.world.matrixWorld).project(this.camera);
      let occluded=false;
      if(this.view==='terrain' && keyIds.has(visual.node.id) && visual.node.id!==this.selectedId) {
        occluded=terrainOccludes(localCamera,visual.mesh.position);
      }
      positions.push({id:`node:${visual.node.id}`,kind:'node',x:(point.x*.5+.5)*rect.width,y:(-point.y*.5+.5)*rect.height,visible:!occluded&&keyIds.has(visual.node.id)&&visual.mesh.visible&&point.z>-1&&point.z<1});
    }
    this.callbacks.onLabels(positions);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.zoomRay.set(0,0);
    this.renderer.setSize(rect.width, rect.height, false);
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
    const desktop = window.innerWidth >= 768;
    this.world.position.x = desktop ? (this.view === 'terrain' ? 2.7 : 1.9) : 0;
    this.world.position.y = this.view === 'terrain' ? (desktop ? -.20 : 1.8) : .35;
    this.camera.clearViewOffset();
    this.world.scale.setScalar(desktop ? Math.min(1,Math.max(.60,(rect.width-260)/1000)) : (this.view === 'star' ? .92 : .86));
    if(desktop && this.view==='terrain') {
      const intro=document.querySelector('.intro-panel')!.getBoundingClientRect();
      const left=Math.min(intro.right-rect.left+24,rect.width*.4);
      const unit=2*Math.tan(THREE.MathUtils.degToRad(20))*26/rect.height;
      this.world.scale.setScalar(Math.min(1,Math.max(.35,Math.min((rect.width-left-24)*unit/27,(rect.height-110)*unit/18))));
      this.world.position.x=0;
      this.camera.setViewOffset(rect.width,rect.height,-(left-24)*.5,0,rect.width,rect.height);
    }
    if(this.view==="terrain") {
      this.world.position.x+=this.terrainPan.x;
      this.world.position.y+=this.terrainPan.y;
    }
    this.focusFrames=this.selectedId?70:0;
    // Narrow viewports need a wider field of view to retain the whole landscape.
    this.camera.fov = desktop ? 40 : 62;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  setView(view: ViewMode, immediate = false) {
    if (view === this.view && !immediate) return;
    this.cameras[this.view] = { ...this.targetRotation, zoom:this.targetZoom };
    this.view = view;
    this.transitionProgress = immediate ? 1 : 0;
    this.targetRotation = { x:this.cameras[view].x, y:this.cameras[view].y };
    this.targetZoom = this.cameras[view].zoom;
    this.resize();
    if (immediate) {
      this.world.rotation.set(this.targetRotation.x,this.targetRotation.y,0);
      this.camera.position.z=this.targetZoom;
    }
    if (immediate) for (const visual of this.nodes.values()) visual.mesh.position.copy(view === "star" ? visual.star : visual.terrain);
  }

  setSelected(nodeId: string | null) { this.selectedId = nodeId; this.resize(); this.focusFrames=nodeId?70:0; this.invalidate(); }

  setEnabledDomains(domains: Set<string>) {
    this.invalidate();
    this.enabledDomains.clear();
    domains.forEach((domain) => this.enabledDomains.add(domain));
  }

  resetView() {
    this.invalidate();
    this.targetRotation = this.view === "star" ? { x: -0.08, y: -0.16 } : { x: .435, y: -.072 };
    this.targetZoom = this.view === "star" ? 18.5 : 26;
    if(this.view==="terrain") this.terrainPan.set(0,0);
    this.resize();
  }
}
