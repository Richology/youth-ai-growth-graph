import { underwaterPathGLSL } from './water-optics';
import * as THREE from 'three';
import { pineSprayGeometry } from './pine';

// Deterministic art direction: heights are scenery, never competency scores.
export const random = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return v - Math.floor(v); };
function noise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (random(ix + iz * 157) * (1-u) + random(ix+1 + iz*157)*u)*(1-v)
    + (random(ix+(iz+1)*157)*(1-u)+random(ix+1+(iz+1)*157)*u)*v;
}
const smooth = (a:number,b:number,x:number) => THREE.MathUtils.smoothstep(x,a,b);

// Elongated, overlapping ridges create four different silhouettes and a winding valley.
// x, z, length, width, heading, height
const ridges = [
  [-5.2,-4.5,3.65,1.8,-.55,7.7],[-5.7,-1.8,3.0,1.8,.55,3.3],[-2.9,-2.8,2.3,1.2,-.7,2.9],
  [3.6,-3.9,3.2,1.65,.75,6.3],[6.0,-2.5,2.5,1.65,-.5,3.3],[3.0,-.7,1.9,1.35,.2,2.5],
  [-5.2,3.5,3.8,2.0,.6,2.75],[-2.6,3.0,2.3,1.15,-.4,2.7],[-6.5,1.5,1.9,1.1,.1,2.8],
  [4.1,3.6,3.8,1.8,-.65,2.95],[6.6,3.7,2.2,1.4,.3,2.65],[2.2,5.3,2.5,1.3,.6,2.4],
  [-.7,-4.9,1.0,.7,.3,1.6],[.5,-1.0,.9,.6,-.6,1.5],[-.4,2.0,.65,.5,0,1.2],
  [-8.6,-.2,.8,.55,.5,1.1],[8.5,-4.5,.8,.5,-.2,1.2],[8.3,1.2,.9,.5,1,1.2],[-1.1,6.6,.7,.5,0,1.0],
];
export function coast(a:number) {
  return .91 / Math.pow(Math.pow(Math.abs(Math.cos(a)),4)+Math.pow(Math.abs(Math.sin(a)),4),.25)
    + .055*Math.sin(3*a+.4)+.028*Math.cos(7*a)+.024*Math.sin(19*a)+.012*Math.sin(43*a)
    - .045*Math.pow(Math.max(0,Math.cos(a*5+.7)),12);
}
function baseHeight(x:number,z:number):number {
  const r=Math.hypot(x/10.2,z/8.0), edge=coast(Math.atan2(z/8,x/10.2));
  if(r>edge) return -4.8;
  const warp=(noise(x*.85,z*.85)-.5)*.32;
  let mass=0;
  for(const [cx,cz,len,width,angle,h] of ridges) {
    const dx=x-cx,dz=z-cz;
    const u=(dx*Math.cos(angle)+dz*Math.sin(angle))/len;
    // A bent crest, an eroded saddle and two unequal flanks replace the cone.
    const bend=Math.sin(u*3.2+cx)*.18+u*.14;
    const v=(-dx*Math.sin(angle)+dz*Math.cos(angle))/width+bend;
    const along=Math.pow(Math.max(0,1-u*u),.72);
    // Exposed eastern crests have a broad, sloping shoulder before the drop.
    const crown=cx>2 && cz<0 ? .30+.09*Math.sin(u*3.1+cx) : 0;
    const crossDistance=crown ? Math.sqrt(v*v+crown*crown)-crown : Math.abs(v);
    const across=Math.max(0,1-crossDistance+warp*.55);
    const flank=Math.pow(across,v>0?.66:1.45);
    const saddle=1-.24*Math.exp(-Math.pow((u-.2)/.18,2))*Math.max(0,1-Math.abs(v));
    const body=along*flank*saddle*h*(.84+noise(u*3+cx,cz)*.16);
    mass=Math.max(mass,body);
  }
  const strata=(noise(x*2.7,z*2.7)-.5)*.27+(noise(x*8,z*8)-.5)*.055;
  const joint=Math.pow(1-Math.abs(noise(x*1.8+9,z*1.8)*2-1),14);
  mass-=joint*.16*smooth(.5,2,mass);
  // Low shelves break up the coast without making another raised, flat platter.
  const shore=Math.pow(noise(x*.8+16,z*.8),4)*.5;
  const elevation=-.62 + (mass+strata*smooth(0,.7,mass)+shore)*(1-smooth(edge-.10,edge,r));
  // Eroded channels sit beneath the water instead of forming a flat raised shelf.
  const trench=2.8+(noise(x*.65+3,z*.65)-.5)*1.2;
  const submerged=1-smooth(-.62,-.08,elevation);
  const fractured=(noise(x*2.1+2,z*2.1)-.5)*.48;
  let ground = elevation - (trench + fractured) * submerged - 1.4 * smooth(edge-.2,edge,r);
  // The eastern rear wall feeds the spring; the western summit has its own shore.
  if(z<.5 && Math.abs(x)>1.8){
    // A lower apron ties each ridge to the neighbouring spurs and shore.
    const left=x<0, along=(z+(left?3.4:3.15))/3.95;
    const flank=(x+(left?5.13:-4.45)+.32*Math.sin(z*1.5))/(left?3.6:3.25);
    const apron=Math.max(0,1-Math.hypot(along,flank));
    ground=Math.max(ground,-1.65+Math.pow(apron,1.03)*(left?6.4:5.65)+strata*.65);
  }
  if (z < -2.8 && Math.abs(x) < 5) {
    const lip = -3.75 + .18*Math.sin(x*2.2) + .09*Math.sin(x*5.1);
    const front = 1-smooth(lip, lip+.46, z);
    const back = smooth(-7.4,-5.55,z);
    const shoulders = 1-smooth(2.7,4.95,Math.abs(x));
    const crest = 3.55 + .36*Math.abs(x) + .30*Math.sin(x*3.7) + .17*Math.cos(z*4+x);
    ground = Math.max(ground, -3.8 + front*back*shoulders*(crest+3.8));
  }
  // The main span springs directly from rock on both sides of the channel.
  if (z > 1.5 && z < 5.7) {
    const bank = Math.hypot((Math.abs(x)-2.85)/1.55,(z-2.72)/1.65);
    ground = Math.max(ground, 2.59 - 5.02*smooth(.30,1.1,bank));
  }
  if(z < -4.85 && Math.abs(x)<3.75) {
    const ridge = Math.exp(-((z+5.85)**2)/.76) * (1-smooth(2.55,3.75,Math.abs(x)));
    ground = Math.max(ground, -3.7 + ridge*(8.45 + .48*Math.sin(x*2.4)+.2*Math.sin(x*5.5)));
  }
  if(z > -2.62 && z < 5.5 && Math.abs(x)<1.48) {
    const channel=(1-smooth(.82,1.48,Math.abs(x)))*smooth(-2.62,-2.15,z)*(1-smooth(4.7,5.5,z));
    ground=THREE.MathUtils.lerp(ground,Math.min(-2.1,ground),channel);
  }
  // Low coastal shelves keep each domain's landings on its own island.
  const north=z<.45, west=x<0;
  const cx=west?-4.85:4.75, cz=north?-3.35:3.82;
  const shelf=Math.pow(Math.abs((x-cx)/(north?3.48:3.55)),3)+Math.pow(Math.abs((z-cz)/(north?3.15:2.98)),3);
  ground=Math.max(ground, .39+warp*.5-3.1*smooth(.65,1.38,shelf));
  // Continuous tidal cuts. The rear cleft passes west of the waterfall
  // gallery so its back wall belongs exclusively to the eastern mountain.
  const axis=-1.72*smooth(1.4,4.4,-z)+2.22*smooth(5.00,6.25,-z)+.11*Math.sin(z*1.5);
  const width=.79+.44*smooth(2.7,4.8,-z);
  if(z < -4.85 && x<axis) {
    const bank=smooth(0,.9,axis-x)*(1-smooth(1.0,2.0,axis-x));
    ground-=1.05*bank*smooth(4.85,5.65,-z)*smooth(.15,1.7,ground);
  }
  const longitudinal=1-smooth(width*.76,width+.32,Math.abs(x-axis));
  const inlet=.42+.75*Math.exp(-((Math.abs(x)-2.3)**2)/1.7)+.12*Math.sin(x*1.1);
  const transverse=1-smooth(.55,1.05,Math.abs(z-inlet));
  const cut=Math.max(longitudinal,transverse);
  ground=THREE.MathUtils.lerp(ground,Math.min(ground,-2.55+.20*warp),cut);
  // The spring's eastern cleft winds behind the waterfall. Narrow tips of
  // its back ridge weather down towards the saddle, then rise into the shoulder.
  if(z < -5 && x>0 && x<2.7 && ground>2.15) {
    const depth=smooth(5,5.55,-z)*(1-smooth(6.1,6.65,-z));
    const shoulder=2.65+1.95*smooth(.97,2.02,x)+.13*Math.sin(z*4.2+x);
    ground-=depth*Math.max(0,ground-shoulder);
  }
  if(ground>1.1){
    // Unequal vertical fracture planes erode on different sides of a slab.
    // This shifts real ledges, so the profile also breaks in shadow and reflection.
    const fault=x*2.25+z*1.07+.58*Math.sin(z*1.31)+.19*ground;
    const groove=1-smooth(.026,.29,Math.abs(Math.sin(fault)));
    const pocket=smooth(.20,.72,noise(x*.91+8,z*1.2));
    ground-=smooth(1.1,2.6,ground)*groove*(.26+.92*pocket);
  }
  return ground;
}

const sites:Record<string,number[][]> = {
  AI:[[-4.7,-4.8],[-5.3,-3.8],[-3.6,-3.5],[-2.5,-2.7],[-3.8,-1.7],[-6.5,-2.5],[-7,-1.5],[-5.8,-.8],[-5.1,-2],[-6.3,-3.5],[-6.4,-5.4],[-5.3,-5.8],[-4.3,-5.6],[-7.1,-4.5],[-3.4,-4.8]],
  BIZ:[[6.6,-3.2],[7.2,-2.3],[5.7,-2.3],[6.3,-1.3],[7,-3.8],[3.0,-1.2],[3.8,-.4],[4.8,-1.2],[2.4,-2.1],[4,-2.3],[3.8,-4.3],[3,-5.1],[4.6,-3.4],[5,-4.6],[2.5,-3.8]],
  PRO:[[-5.8,5.6],[-4.8,5],[-6.5,4.5],[-4,5.8],[-6.8,3.5],[-2.6,3.1],[-3.4,2.4],[-2.2,4],[-4.1,3.7],[-3.4,4.7],[-5.8,1.3],[-6.8,1.9],[-5.2,2.4],[-4.5,1.5],[-5.8,3.5]],
  SOC:[[6.4,3.6],[7.2,4.3],[5.8,4.6],[6.7,2.4],[7.5,3.2],[3.5,5.8],[2.3,5.3],[4.4,6.1],[4.4,4.9],[2.5,6.3],[3.5,1.8],[4.5,2.5],[3.2,3.2],[5.3,3.4],[4.1,4]],
};
const terraces=Object.values(sites).flat().map(([x,z])=>({x,z,y:Math.max(.3,baseHeight(x,z)),radius:.32}));
// Pull the landward sides of the two tidal inlets apart. The four outer
// shores and the central waterfall retain their authored world coordinates.
function inletZ(x:number,z:number,inverse=false) {
  if(z<=-3.1 || z>=5.35) return z;
  const opening=smooth(2.35,4.35,Math.abs(x));
  const north=-.20-1.35*opening, south=1.12+1.42*opening;
  const oldZ=[-3.1,-.20,1.12,5.35];
  const newZ=[-3.1,north,south,5.35];
  const from=inverse?newZ:oldZ, to=inverse?oldZ:newZ;
  const i=z<from[1]?0:z<from[2]?1:2;
  return THREE.MathUtils.lerp(to[i],to[i+1],(z-from[i])/(from[i+1]-from[i]));
}

export function terrainSite(domain:string,index:number,fallback:[number,number,number]):THREE.Vector3 {
  const [x,z]=sites[domain]?.[index] ?? [fallback[0],fallback[2]];
  const shoreZ=inletZ(x,z);
  return new THREE.Vector3(x,heightAt(x,shoreZ),shoreZ);
}
export function heightAt(x:number,worldZ:number):number {
  const z=inletZ(x,worldZ,true);
  let h=baseHeight(x,z);
  if(x>2.45 && z<-.8 && h>2.05){
    // Weather isolated teeth down to the local shoulder without levelling the ridge.
    const neighbours=(baseHeight(x-.24,z)+baseHeight(x+.24,z)
      +baseHeight(x,z-.28)+baseHeight(x,z+.28))*.25;
    h-=Math.max(0,h-neighbours)*.84*smooth(2.05,3.15,h);
  }
  // Two sheltered coves grade continuously into the sea; terraces remain authoritative.
  for(const [cx,cz] of [[-4.9,6.1],[5.3,5.5]]) {
    const radius=Math.hypot((x-cx)/1.55,(z-cz)/1.04);
    const blend=1-smooth(.68,1.28,radius);
    const beach=.24-(z-cz)*.48+(noise(x*8,z*8)-.5)*.035;
    h=THREE.MathUtils.lerp(h,beach,blend);
  }
  for(const t of terraces) {
    const distance=Math.hypot(x-t.x,z-t.z);
    if(distance<t.radius+.4) h=THREE.MathUtils.lerp(h,t.y,1-smooth(t.radius*.65,t.radius+.4,distance));
  }
  // A fan of gravel at the eastern landing rises gently into the business path.
  const inland=-1.92-worldZ;
  if(inland>-.23 && inland<1.65 && x>5.45 && x<8.2){
    const track=6.6+.63*smooth(0,.76,inland);
    const blend=(1-smooth(.29,1.05,Math.abs(x-track)))*smooth(-.23,-.04,inland)*(1-smooth(.75,1.65,inland));
    const grade=.22+.64*Math.max(0,inland)+.06*(x-track)**2;
    h=THREE.MathUtils.lerp(h,grade,blend);
  }
  // Tide-worn bench on the inner headland leaves a view from the ferry to the plunge pool.
  if(x>1.02 && x<5.1 && worldZ>-3.12 && worldZ<.38){
    const axis=-1.99+.40*(x-.49), delta=worldZ-axis;
    const influence=smooth(1.02,1.46,x)*(1-smooth(4.15,5.1,x))
      *(1-smooth(.53,1.12,Math.abs(delta)));
    const bench=-.059+.031*(x-1.0)+.022*Math.sin(x*3.2+worldZ);
    h-=influence*Math.max(0,h-bench);
    const upperLip=smooth(1.12,1.92,x)*(1-smooth(3.85,4.75,x))
      *(1-smooth(.58,1.12,Math.abs(worldZ+2.18)));
    h-=upperLip*Math.max(0,h-(.27+.24*x+.09*Math.sin(2.3*x+worldZ)));
    // Retain the dry stone footing of the competency landing on this bench.
    const [landingX,landingZ]=sites.BIZ[5];
    const footing=Math.hypot(x-landingX,worldZ-inletZ(landingX,landingZ));
    h+=(1-smooth(.20,.39,footing))*Math.max(0,.16-h);

  }
  // Cut only the landward edge of each station into the dry hillside.
  if(x>-7.85 && x<-6.70 && h>.15) {
    const north=worldZ<0, dz=Math.abs(worldZ-(north?-2.48:3.06));
    const landing=(1-smooth(.37,.71,dz))*(1-smooth(-7.00,-6.70,x));
    h=THREE.MathUtils.lerp(h,north?1.69:1.19,landing*smooth(-7.85,-7.31,x));
  }
  return h;
}
// A surface-only visibility check shared by labels and picking. Decorative
// trees and bridges do not change the meaning or availability of a competency.
export function terrainOccludes(eye:THREE.Vector3,target:THREE.Vector3):boolean {
  const steps=Math.ceil(eye.distanceTo(target)/.25),sample=new THREE.Vector3();
  for(let i=1;i<steps-1;i++) {
    sample.copy(eye).lerp(target,i/steps);
    if(Math.abs(sample.x)<10.4 && Math.abs(sample.z)<8.5 && sample.y<heightAt(sample.x,sample.z)-.04) return true;
  }
  return false;
}

export function landscapeGeometry() {
  const rings=160,segments=320;
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const color=new THREE.Color(), moss=new THREE.Color('#6f7d49');
  for(let ring=0;ring<=rings;ring++) for(let s=0;s<segments;s++) {
    const a=s/segments*Math.PI*2,t=Math.max(.0001,ring/rings),radius=coast(a);
    const x=Math.cos(a)*10.2*t*radius,z=Math.sin(a)*8*t*radius,y=heightAt(x,z);
    positions.push(x,y,z);
    const slope=Math.hypot(heightAt(x+.07,z)-y,heightAt(x,z+.07)-y)/.07;
    color.set('#898677').lerp(new THREE.Color('#687461'),1-smooth(-.55,.25,y));
    if(y>-.12 && y<.42) color.lerp(new THREE.Color('#d7c69d'),(1-smooth(.25,1.1,slope))*.78);
    color.multiplyScalar(.83+noise(x*9,z*9)*.24);
    if(y>-.35 && slope<2.2) color.lerp(moss,(.22+noise(x*1.3,z*1.3)*.28)*smooth(-.4,.3,y));
    colors.push(color.r,color.g,color.b);
    if(ring<rings) {const i=ring*segments+s,j=ring*segments+(s+1)%segments;indices.push(i,j,i+segments,j,j+segments,i+segments);}
  }
  // The separate shoreline meshes now own the submerged cliffs. Do not draw
  // or cast shadows from the obsolete underwater heightfield.
  const surfaceIndices:number[]=[];
  for(let i=0;i<indices.length;i+=3) if(Math.max(positions[indices[i]*3+1],positions[indices[i+1]*3+1],positions[indices[i+2]*3+1])>=-.24) surfaceIndices.push(indices[i],indices[i+1],indices[i+2]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(surfaceIndices);g.computeVertexNormals();return g;
}

// Keep the watercourse and the near bank open, without altering node landings.
function cascadeClearing(x:number,z:number):boolean {
  const nearBench=x>1.05 && x<4.95 && Math.abs(z+1.99-.4*(x-.49))<.78;
  const onApproach=z<-1.69 && z>-2.79 && Math.abs(x-6.6-.63*smooth(0,.76,-1.92-z))<.48;
  const eastWall=x>1.25 && x<4.65 && z>-3.35 && z<-1.25;
  const westStation=x>-8.45 && x<-6.89 && (Math.abs(z+2.48)<.72 || Math.abs(z-3.06)<.72);
  if(nearBench||onApproach||eastWall||westStation)return true;
  return x > -.7 && x < 2.35 && z > -5.2 && z < -2.72;
}
function sandyCove(x:number,z:number):boolean {
  return [[-4.9,6.1],[5.3,5.5]].some(([cx,cz])=>Math.hypot((x-cx)/1.55,(z-cz)/1.04)<.98);
}
export function populateLandscape(group:THREE.Group,anchors:THREE.Vector3[],surface:THREE.MeshStandardMaterial) {
  const rockGeo=new THREE.IcosahedronGeometry(1,2), attr=rockGeo.getAttribute('position');
  for(let i=0;i<attr.count;i++) {
    const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),r=.85+noise(x*3,z*3)*.25;
    attr.setXYZ(i,x*r,y*.65+Math.sin(x*6+z)*.12,z*r);
  }
  rockGeo.computeVertexNormals();
  const rocks=new THREE.InstancedMesh(rockGeo,new THREE.MeshStandardMaterial({color:'#a69e85',roughness:.94}),2800);
  const leafMaterial=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.88});
  const leaves=new THREE.InstancedMesh(pineSprayGeometry(),leafMaterial,7000);
  const crownGeometry=new THREE.IcosahedronGeometry(1,1), crownPositions=crownGeometry.getAttribute('position');
  for(let i=0;i<crownPositions.count;i++) {
    const x=crownPositions.getX(i),y=crownPositions.getY(i),z=crownPositions.getZ(i);
    const r=.78+noise(x*5+z*2,y*5)*.3;crownPositions.setXYZ(i,x*r,y*r,z*r);
  }
  crownGeometry.computeVertexNormals();
  const crowns=new THREE.InstancedMesh(crownGeometry,new THREE.MeshStandardMaterial({roughness:1,color:'#d1d2b8'}),12000);
  const wood=new THREE.InstancedMesh(new THREE.CylinderGeometry(.009,.018,1,5),new THREE.MeshStandardMaterial({color:'#695c45',roughness:1}),3500);
  const o=new THREE.Object3D(),c=new THREE.Color();let ri=0,li=0,ti=0,ci=0;
  const trees:THREE.Vector2[]=[];
  for(let i=0;i<3600;i++) {
    const x=(random(i*7)-.5)*20,z=(random(i*7+1)-.5)*15,y=heightAt(x,z);
    if(cascadeClearing(x,z) || (y<.5 && sandyCove(x,z)) || y<-.42 || anchors.some(a=>Math.hypot(a.x-x,a.z-z)<.46)) continue;
    const slope=Math.hypot(heightAt(x+.08,z)-y,heightAt(x,z+.08)-y)/.08;
    const scale=.035+Math.pow(random(i*7+2),2)*.21;
    if(ri<2800 && (slope<1.6 || random(i+201)>.72)) {
      o.position.set(x,y-.04-scale*.24,z);o.rotation.set(random(i)*.5,random(i+2)*6,random(i+3)*.4);
      o.scale.set(scale*(1+random(i+5)),scale*(.5+random(i+9)),scale);o.updateMatrix();rocks.setMatrixAt(ri,o.matrix);
      c.set('#aaa596').multiplyScalar(.64+random(i+18)*.38);rocks.setColorAt(ri++,c);
    }
    // Low vegetation follows moist, sheltered shelves, with open gravel between patches.
    if(y>-.35 && slope<1.6 && noise(x*1.2,z*1.2)>.44 && ci<4400) {
      o.position.set(x,y+.025,z);o.rotation.set(0,random(i)*6,0);o.scale.set(.065+random(i+34)*.09,.035+random(i+35)*.13,.07+random(i+36)*.08);o.updateMatrix();crowns.setMatrixAt(ci,o.matrix);
      c.set('#596a40').multiplyScalar(.75+random(i+37)*.4);crowns.setColorAt(ci++,c);
    }
    if(Math.hypot(x+5.2,z+4.5)<1.48 || y<.12 || slope>3.2 || noise(x*.95+3,z*.95)<.48 || ti>3300 || li>6900 || trees.some(p=>p.distanceTo(new THREE.Vector2(x,z))<.67)) continue;
    trees.push(new THREE.Vector2(x,z));
    const tall=random(i+94)>.28, h=(tall?.85:.42)+random(i+44)*(tall?.62:.35);
    const leanX=(random(i+125)-.5)*h*.42,leanZ=(random(i+126)-.5)*h*.36;
    const trunkAt=(t:number)=>new THREE.Vector3(x+leanX*t*t,y+h*t,z+leanZ*t*t);
    for(let segment=0;segment<4;segment++) {
      const start=trunkAt(segment/4),end=trunkAt((segment+1)/4);
      o.position.copy(start).lerp(end,.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(start).normalize());
      const thickness=(tall?2.2:1.3)*(1-segment*.18);o.scale.set(thickness,start.distanceTo(end)*1.04,thickness);o.updateMatrix();wood.setMatrixAt(ti++,o.matrix);
    }
    const autumn=x<-.8 && z>.7 && noise(x*.6+8,z*.6)>.35;
    for(let branch=0;branch<7;branch++) {
      const angle=branch*2.4+random(i)*6,level=.30+Math.floor(branch/2)*.16+(random(i+branch+701)-.5)*.09,spread=h*(tall?.43:.46)*Math.sin(level*Math.PI)*(.8+random(i+branch)*.4);
      const bx=x+leanX*level*level+Math.cos(angle)*spread,bz=z+leanZ*level*level+Math.sin(angle)*spread,by=y+h*level;
      const from=trunkAt(level-.15),to=new THREE.Vector3(bx,by,bz);
      o.position.copy(from).lerp(to,.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),to.clone().sub(from).normalize());o.scale.set(.5,from.distanceTo(to),.5);o.updateMatrix();wood.setMatrixAt(ti++,o.matrix);
      // Several separated needle sprays follow a branch, not crossed picture planes.
      for(let tuft=0;tuft<5;tuft++) {
        const t=.42+tuft*.14, fan=(tuft%2?1:-1)*h*.075;
        o.position.copy(from).lerp(to,t);o.position.add(new THREE.Vector3(-Math.sin(angle)*fan,h*.025*(tuft%3),Math.cos(angle)*fan));
        o.rotation.set((random(i+tuft)-.5)*.25,-angle+(tuft%2?-.28:.28),.08);
        const sprayScale=.78+random(i*13+branch*5+tuft)*.36;
        o.scale.set(h*.34*sprayScale,h*.38*sprayScale,h*.38*sprayScale);o.updateMatrix();leaves.setMatrixAt(li,o.matrix);
        c.set(autumn?'#e6ac50':'#d6dda7').multiplyScalar(.82+random(i+tuft)*.25);
        leaves.setColorAt(li++,c);
      }
    }
  }
  rocks.count=ri;leaves.count=li;wood.count=ti;crowns.count=ci;crowns.castShadow=true;crowns.receiveShadow=true;
  rocks.castShadow=true;rocks.receiveShadow=true;leaves.castShadow=true;leaves.receiveShadow=true;wood.castShadow=true;
  group.add(rocks,crowns,leaves,wood);
  addCliffLayers(group, anchors, surface);

}

// Actual broken ledges interrupt smooth slopes at a scale larger than a texture.
function addCliffLayers(group:THREE.Group,anchors:THREE.Vector3[],surface:THREE.MeshStandardMaterial) {
  // Embedded faces carry longitudinal cracks and chipped shoulders.
  const geometry=new THREE.IcosahedronGeometry(1,5);
  const positions=geometry.getAttribute('position');
  const colors:number[]=[],color=new THREE.Color();
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const fracture=.90+noise(x*3+z,y*2)*.12;
    const sx=Math.sign(x)*Math.pow(Math.abs(x),.58),sz=Math.sign(z)*Math.pow(Math.abs(z),.58);
    const seam=Math.sin(y*13+x*2)*.035;
    const cleft=Math.exp(-Math.pow((x+.18+Math.sin(y*2.7)*.08)/.115,2.))*.21;
    const shoulder=1-.29*smooth(.05,1,y)*smooth(-.4,.8,x);
    const flake=.29*smooth(-.1,.5,z)*Math.exp(-((x-.33+y*.21)**2)/.023);
    const chip=.11*smooth(.36,.9,y)*smooth(.18,.8,z);
    positions.setXYZ(i,sx*fracture*shoulder+y*.12+seam,y*.93+Math.sin(x*4+z)*.045,sz*(fracture-cleft-flake-chip)+seam);
    color.set('#8f8c7b').multiplyScalar(.79+noise(x*3,z*3)*.24);
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  const cliffs=new THREE.InstancedMesh(geometry,surface,100);
  const object=new THREE.Object3D();let count=0;
  for(let i=0;i<2300 && count<100;i++) {
    const x=(random(i+8001)-.5)*18,z=(random(i+12001)-.5)*14,y=heightAt(x,z);
    if(cascadeClearing(x,z) || sandyCove(x,z) || y<.15 || anchors.some(a=>Math.hypot(a.x-x,a.z-z)<.62)) continue;
    const dx=(heightAt(x+.08,z)-heightAt(x-.08,z))/.16;
    const dz=(heightAt(x,z+.08)-heightAt(x,z-.08))/.16;
    const slope=Math.hypot(dx,dz);if(slope<1.45||slope>6) continue;
    const h=.75+random(i+22)*1.05,w=.43+random(i+23)*.58;
    object.position.set(x,y-h*.60,z);
    object.rotation.set(Math.atan(dz)*.22,Math.atan2(dx,dz)+.35, -Math.atan(dx)*.22);
    object.scale.set(w,h,w*(.45+random(i+29)*.3));object.updateMatrix();cliffs.setMatrixAt(count++,object.matrix);
  }
  cliffs.count=count;cliffs.castShadow=true;cliffs.receiveShadow=true;group.add(cliffs);
}

// Neutral scenic trails; these routes never add graph relationships.
export function surfacePath(a:THREE.Vector3,b:THREE.Vector3):THREE.Vector3[] {
  const length=Math.hypot(b.x-a.x,b.z-a.z),side=new THREE.Vector3(b.z-a.z,0,a.x-b.x).normalize();
  const steps=Math.max(2,Math.ceil(length/.085));
  const position=(t:number,bend:number)=>{
    const p=a.clone().lerp(b,t).addScaledVector(side,Math.sin(t*Math.PI)*bend);
    p.y=heightAt(p.x,p.z);return p;
  };
  let bend=0,best=Infinity;
  for(const candidate of [-1.4,-.7,0,.7,1.4]) {
    let cost=Math.abs(candidate)*.12,previous=position(0,candidate);
    for(let k=1;k<=32;k++) {
      const p=position(k/32,candidate),rise=Math.abs(p.y-previous.y);
      const run=Math.max(.01,Math.hypot(p.x-previous.x,p.z-previous.z));
      cost+=rise*rise+Math.pow(Math.max(0,rise/run-1.1),2)*.2+(p.y<.05?.5:0);previous=p;
    }
    if(cost<best) {best=cost;bend=candidate;}
  }
  return Array.from({length:steps+1},(_,i)=>position(i/steps,bend));
}
export function buildFootpath(points:THREE.Vector3[]) {
  const group=new THREE.Group();if(points.length<2) return group;
  const routes:THREE.Vector3[][]=[],connected=new Set([0]);
  // A short scenic tree connects the landings without crisscrossing them in ID order.
  while(connected.size<points.length) {
    let from=0,to=-1,best=Infinity;
    for(const i of connected) for(let j=0;j<points.length;j++) {
      if(connected.has(j)) continue;
      const cost=Math.hypot(points[i].x-points[j].x,points[i].z-points[j].z)+Math.abs(points[i].y-points[j].y)*.8;
      if(cost<best) {best=cost;from=i;to=j;}
    }
    routes.push(surfacePath(points[from],points[to]));connected.add(to);
  }
  const vertices:number[]=[],indices:number[]=[],matrices:THREE.Matrix4[]=[],object=new THREE.Object3D();
  for(const route of routes) {
    const offset=vertices.length/3;
    route.forEach((p,i)=>{
      const before=route[Math.max(0,i-1)],after=route[Math.min(route.length-1,i+1)];
      const tangent=after.clone().sub(before);tangent.y=0;tangent.normalize();
      for(const sign of [-1,1]) {
        const x=p.x-tangent.z*.065*sign,z=p.z+tangent.x*.065*sign;
        vertices.push(x,heightAt(x,z)+.018,z);
      }
      if(i<route.length-1) {
        const k=offset+i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);
        const q=route[i+1],rise=q.y-p.y,run=Math.hypot(q.x-p.x,q.z-p.z);
        // Quiet earth on gentle sections, a real tread only where a step is needed.
        if(p.y>-.12 && q.y>-.12 && Math.abs(rise)/Math.max(.01,run)>.5 && i%2===0) {
          object.position.copy(p);object.position.y+=.025;
          object.rotation.set(0,Math.atan2(q.x-p.x,q.z-p.z),0);object.updateMatrix();matrices.push(object.matrix.clone());
        }
      }
    });
  }
  // Trails end at the shoreline instead of stretching down the submerged cliff.
  const dryIndices:number[]=[];
  for(let i=0;i<indices.length;i+=3) {
    if(indices.slice(i,i+3).every(index=>vertices[index*3+1]>-.12)) dryIndices.push(indices[i],indices[i+1],indices[i+2]);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(dryIndices);geometry.computeVertexNormals();
  const trail=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#b0a181',roughness:1,side:THREE.DoubleSide}));
  trail.receiveShadow=true;group.add(trail);
  const steps=new THREE.InstancedMesh(new THREE.BoxGeometry(.135,.025,.075),new THREE.MeshStandardMaterial({color:'#aaa48f',roughness:1}),matrices.length);
  matrices.forEach((matrix,i)=>steps.setMatrixAt(i,matrix));steps.receiveShadow=true;group.add(steps);return group;
}

export function buildBridge(start:THREE.Vector3,end:THREE.Vector3) {
  const group=new THREE.Group(),stone=new THREE.MeshStandardMaterial({color:'#b6b09e',roughness:.96});
  const side=new THREE.Vector3(end.z-start.z,0,start.x-end.x).normalize();
  const control=start.clone().lerp(end,.5);control.y+=.7;
  const curve=new THREE.QuadraticBezierCurve3(start,control,end);
  const deck=new THREE.InstancedMesh(new THREE.BoxGeometry(.34,.07,1),stone,40);
  const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.025,.16,.025),stone,42);
  const object=new THREE.Object3D(),color=new THREE.Color();let postCount=0;
  for(let i=0;i<40;i++) {
    const p=curve.getPoint(i/40),q=curve.getPoint((i+1)/40);
    object.position.copy(p).lerp(q,.5);object.lookAt(q);object.scale.set(1,1,p.distanceTo(q)+.006);object.updateMatrix();deck.setMatrixAt(i,object.matrix);
    color.setScalar(.82+random(i+501)*.18);deck.setColorAt(i,color);
    if(i%2===0) for(const sign of [-1,1]) {
      object.position.copy(p).addScaledVector(side,sign*.15);object.position.y+=.09;object.rotation.set(0,0,0);object.scale.set(1,1,1);object.updateMatrix();posts.setMatrixAt(postCount++,object.matrix);
    }
  }
  posts.count=postCount;deck.castShadow=deck.receiveShadow=posts.castShadow=true;group.add(deck,posts);
  for(const sign of [-1,1]) {
    const vertices:number[]=[],indices:number[]=[];
    for(let i=0;i<=40;i++) {
      const t=i/40,p=curve.getPoint(t);
      const depth=.15+.72*Math.pow(Math.abs(t*2-1),1.8);
      for(const edge of [-1,1]) for(const bottom of [false,true]) {
        const q=p.clone().addScaledVector(side,sign*.12+edge*.024);q.y-=bottom?depth:.035;vertices.push(q.x,q.y,q.z);
      }
      if(i<40) {
        const k=i*4;
        for(const [a,b] of [[0,1],[2,0],[3,2],[1,3]]) indices.push(k+a,k+b,k+a+4,k+b,k+b+4,k+a+4);
      }
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();
    const arch=new THREE.Mesh(geometry,stone);arch.castShadow=arch.receiveShadow=true;group.add(arch);
    const rail=curve.getPoints(40).map(p=>p.addScaledVector(side,sign*.15).add(new THREE.Vector3(0,.17,0)));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail),40,.015,5,false),stone));
  }
  for(const point of [start,end]) {
    const landing=new THREE.Mesh(new THREE.CylinderGeometry(.26,.32,.07,10),stone);
    landing.position.copy(point);landing.position.y-=.015;landing.receiveShadow=landing.castShadow=true;group.add(landing);
  }
  group.userData.length=start.distanceTo(end);return group;
}

const stoneMaps = new Map<string, Promise<THREE.Texture | null>>();

export function loadStoneMap(path: string) {
  const cached=stoneMaps.get(path);
  if(cached) return cached;
  // Share the GPU texture across coast, terrain and seabed; recover once from
  // a transient connection failure while retaining the procedural material.
  const loader=new THREE.TextureLoader();
  const pending=loader.loadAsync(path).catch(()=>loader.loadAsync(path)).catch(()=>{
    stoneMaps.delete(path);
    return null;
  });
  stoneMaps.set(path,pending);
  return pending;
}

export function rockMaterial(onLoad: () => void, waterTime?: {value:number}, clipBelow=-100, waterCapture?:{value:number}) {
  const textureStrength = { value: 0 };
  const placeholder = new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);
  placeholder.needsUpdate = true;
  const rockTexture: {value: THREE.Texture} = {value: placeholder};
  const heightTexture: {value: THREE.Texture}={value:placeholder},armTexture: {value: THREE.Texture}={value:placeholder},detailStrength={value:0};
  const cliffTexture={value:placeholder as THREE.Texture},cliffHeight={value:placeholder as THREE.Texture},cliffArm={value:placeholder as THREE.Texture},cliffStrength={value:0};
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94,metalness:0,transparent:true,opacity:0});
  let requested = false;
  material.userData.loadTexture = () => {
    if(requested) return;
    requested = true;
    loadStoneMap('/assets/rocky-terrain.jpg').then(texture => {
      if(!texture) return;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      rockTexture.value = texture;
      textureStrength.value = .65;

      onLoad();
    });
    let cliffLoaded=0;
    for(const [path,uniform,isColor] of [['/assets/cliff-face.jpg',cliffTexture,true],['/assets/cliff-face-height.jpg',cliffHeight,false],['/assets/cliff-face-arm.jpg',cliffArm,false]] as const) {
      loadStoneMap(path).then(texture=>{
        if(!texture) return;
        if(isColor) texture.colorSpace=THREE.SRGBColorSpace;
        texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;uniform.value=texture;
        if(++cliffLoaded===3) cliffStrength.value=1;
        onLoad();
      });
    }
    let detailsLoaded=0;
    for(const [path,uniform] of [['/assets/rocky-terrain-height.jpg',heightTexture],['/assets/rocky-terrain-arm.jpg',armTexture]] as const) {
      loadStoneMap(path).then(texture=>{
        if(!texture) return;
        texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;uniform.value=texture;
        if(++detailsLoaded===2) detailStrength.value=1;
        onLoad();
      });
    }
  };
  material.onBeforeCompile=shader=>{
    shader.uniforms.cliffTexture=cliffTexture;shader.uniforms.cliffHeight=cliffHeight;shader.uniforms.cliffArm=cliffArm;shader.uniforms.cliffStrength=cliffStrength;
    shader.uniforms.rockTexture = rockTexture;
    shader.uniforms.waterTime=waterTime ?? {value:0};
    shader.uniforms.rockClipBelow={value:clipBelow};
    shader.uniforms.waterCapture=waterCapture ?? {value:0};
    shader.uniforms.rockTextureStrength = textureStrength;
    shader.uniforms.rockHeight=heightTexture;shader.uniforms.rockArm=armTexture;shader.uniforms.rockDetailStrength=detailStrength;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRockPosition;\nvarying vec3 vWaterViewLocal;');
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vRockPosition=position;
      #ifdef USE_INSTANCING
        vRockPosition=(instanceMatrix*vec4(position,1.)).xyz;
      #endif
      vec3 towardEye=cameraPosition-(modelMatrix*vec4(vRockPosition,1.)).xyz;
      vWaterViewLocal=vec3(dot(towardEye,normalize(modelMatrix[0].xyz)),dot(towardEye,normalize(modelMatrix[1].xyz)),dot(towardEye,normalize(modelMatrix[2].xyz)));
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vRockPosition;
      varying vec3 vWaterViewLocal;
      ${underwaterPathGLSL}
      uniform sampler2D rockTexture,cliffTexture,cliffHeight,cliffArm;
      uniform float cliffStrength;
      uniform float waterTime,rockClipBelow,waterCapture;
      float waterCaustic(vec2 p) {
        p+=vec2(sin(p.y*2.3+waterTime*.27),cos(p.x*1.7-waterTime*.24))*.28;
        vec2 cell=floor(p),f=fract(p);float first=10.,second=10.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) {
          vec2 n=vec2(float(x),float(y));
          vec2 h=fract(sin(vec2(dot(cell+n,vec2(127.1,311.7)),dot(cell+n,vec2(269.5,183.3))))*43758.5453);
          vec2 point=n+.5+.32*sin(waterTime*.45+6.2831*h)-f;
          float d=dot(point,point);
          if(d<first){second=first;first=d;}else{second=min(second,d);}
        }
        float edge=second-first;
        float focus=1.-smoothstep(.008,.035+fwidth(edge),edge);
        return focus*(.45+.55*sin(p.x*1.7+p.y*.8+waterTime*.32)*sin(p.x*1.7+p.y*.8+waterTime*.32));
      }
      uniform float rockTextureStrength;
      uniform sampler2D rockHeight;
      uniform sampler2D rockArm;
      uniform float rockDetailStrength;
      vec3 sampleRock(sampler2D tex,vec3 p,vec3 w) {
        return texture2D(tex,p.yz*.32).rgb*w.x+texture2D(tex,p.xz*.32).rgb*w.y+texture2D(tex,p.xy*.32).rgb*w.z;
      }
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      if(vRockPosition.y<rockClipBelow) discard;
      vec3 weights=pow(abs(normalize(cross(dFdx(vRockPosition),dFdy(vRockPosition)))),vec3(4.));
      weights/=max(.001,weights.x+weights.y+weights.z);
      float cliffMix=(1.-smoothstep(.25,.8,weights.y))*cliffStrength;
      vec3 rock=mix(sampleRock(rockTexture,vRockPosition,weights),sampleRock(cliffTexture,vRockPosition*.7,weights),cliffMix);
      rock=mix(vec3(dot(rock,vec3(.2126,.7152,.0722))),rock,.35);
      float surfaceMix=mix(.55,.85,smoothstep(-.5,1.,vRockPosition.y));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.55+rock*1.1),rockTextureStrength*.55);
      diffuseColor.rgb=mix(diffuseColor.rgb,rock*.88,mix(rockTextureStrength*surfaceMix*.65,.72,cliffMix));
      vec3 arm=mix(sampleRock(rockArm,vRockPosition,weights),sampleRock(cliffArm,vRockPosition*.7,weights),cliffMix);
      diffuseColor.rgb*=mix(1.,mix(.64,1.,arm.r),rockDetailStrength*.7);
      float bandPosition=vRockPosition.y*15.+sin(vRockPosition.x*1.7)+sin(vRockPosition.z*1.3);
      float bandAA=1.-smoothstep(.3,1.6,fwidth(bandPosition));
      float strata=sin(bandPosition)*bandAA;
      float mineral=sin(vRockPosition.x*4.+sin(vRockPosition.z*3.));
      // Inclined bedding breaks at intersecting joints. Fine lips soften
      // across a pixel at overview distances but catch light in close-up.
      float bedding=vRockPosition.y*1.38+dot(vRockPosition.xz,vec2(.93,-.51))
        +.53*sin(vRockPosition.x*1.55+vRockPosition.z*1.12)+.32*sin(vRockPosition.y*2.2-vRockPosition.z);
      float dist=abs(fract(bedding)-.5);
      float aa=max(.012,fwidth(bedding));
      float face=(1.-weights.y)*smoothstep(.12,1.,vRockPosition.y);
      float breaks=sin(vRockPosition.x*2.3+vRockPosition.y*.85)*cos(vRockPosition.z*1.7-vRockPosition.y*2.2);
      float exposure=face*smoothstep(.04,.71,breaks)*(.48+.52*arm.r);
      float seam=(1.-smoothstep(.015,.069+aa,dist))*exposure;
      float patina=(1.-smoothstep(.09,.35+aa,dist))*exposure;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.88,.79,.70),patina*.48);
      diffuseColor.rgb*=1.-.18*seam;
      diffuseColor.rgb+=vec3(.033,.030,.025)*exposure*smoothstep(.17,.47,dist);
      diffuseColor.rgb*=.99+strata*.022+mineral*.032;
      // Thin, discontinuous laminae exposed by flaking on dry faces.
      float lamina=bedding*4.3+.46*sin(vRockPosition.z*4.2+vRockPosition.y*2.3)+.62*arm.r;
      float laminaAA=max(.012,fwidth(lamina));
      float flakes=face*(1.-smoothstep(.12,.46,laminaAA))
        *smoothstep(.28,.75,.5+.35*breaks+.23*mineral);
      float lip=fract(lamina);
      float flakeEdge=flakes*(1.-smoothstep(.03,.13+laminaAA,abs(lip-.44)));
      float cleft=flakes*(1.-smoothstep(.025,.12+laminaAA,abs(lip-.58)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.22,1.045,.88),face*(.79+.16*breaks));
      diffuseColor.rgb+=vec3(.039,.025,.013)*flakeEdge;
      diffuseColor.rgb*=1.-.19*cleft;
      float jointPhase=vRockPosition.x*4.3+vRockPosition.z*3.1+sin(vRockPosition.y*1.9)*.35;
      float jointWidth=max(.035,fwidth(jointPhase));
      float joint=1.-smoothstep(jointWidth,jointWidth*2.5,abs(sin(jointPhase)));
      float brokenFace=smoothstep(.1,.7,sin(vRockPosition.y*2.6+vRockPosition.z)*.5+.5);
      diffuseColor.rgb*=1.-joint*brokenFace*(1.-weights.y)*.17*smoothstep(.0,.4,vRockPosition.y);
      // Mineral variation stays broad enough to survive the overview camera.
      float lichen=smoothstep(.45,.82,sin(vRockPosition.x*2.1+sin(vRockPosition.z*2.8))*.5+.5)*weights.y;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.82,.94,.68),lichen*.24);
      float coveA=length((vRockPosition.xz-vec2(-4.9,6.1))/vec2(1.55,1.04));
      float coveB=length((vRockPosition.xz-vec2(5.3,5.5))/vec2(1.55,1.04));
      float sandMask=(1.-smoothstep(.35,1.10,min(coveA,coveB)))*smoothstep(.45,.85,weights.y);
      float drySand=smoothstep(-.05,.25,vRockPosition.y);
      vec3 sandColor=mix(vec3(.29,.26,.18),vec3(.67,.59,.41),drySand);
      diffuseColor.rgb=mix(diffuseColor.rgb,sandColor*(.94+mineral*.035+strata*.02),sandMask);
      float wetShore=exp(-pow((vRockPosition.y+.08)/.18,2.));
      diffuseColor.rgb*=1.-wetShore*.18;
      float submerged=1.-smoothstep(-.7,-.12,vRockPosition.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.48,.92,.88),submerged*.16);
      float waterDepth=max(0.,-.16-vRockPosition.y);
      vec2 causticPlane=weights.y>max(weights.x,weights.z)?vRockPosition.xz:(weights.x>weights.z?vRockPosition.zy:vRockPosition.xy);
      float caustic=waterCaustic(causticPlane*3.7+vec2(sin(vRockPosition.y*1.7),cos(vRockPosition.x*1.4))*.14);
      diffuseColor.rgb+=vec3(.10,.14,.09)*caustic*submerged*exp(-waterDepth*.28)*mix(.25,1.,weights.y);
      // Water absorbs warm wavelengths along the submerged cliff face.



    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight+=vec3(.16,.21,.13)*caustic*submerged*exp(-waterDepth*.17)*mix(.35,1.1,weights.y);
      if(waterDepth>0. && waterCapture<.5) {
        float rayDepth=underwaterPath(vRockPosition.xz,waterDepth,vWaterViewLocal);
        vec3 transmittance=exp(-vec3(.18,.055,.025)*rayDepth);
        outgoingLight=outgoingLight*transmittance+vec3(.006,.16,.23)*(1.-transmittance);
      }
      #include <opaque_fragment>
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,clamp(arm.g,.72,1.),rockDetailStrength);
      roughnessFactor=mix(roughnessFactor,.46,exp(-pow((vRockPosition.y+.08)/.18,2.)));
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // Surface gradient uses the scanned height map; cap the slope on small faces.
      float relief=mix(dot(rock,vec3(.2126,.7152,.0722))*.025,
        mix(sampleRock(rockHeight,vRockPosition,weights).r,sampleRock(cliffHeight,vRockPosition*.7,weights).r,cliffMix)*.22,rockDetailStrength)*rockTextureStrength;
      relief+=.008*flakeEdge-.006*cleft;
      relief+=exposure*.006*smoothstep(.012,.14+aa,dist);
      vec3 surfaceDx=dFdx(-vViewPosition),surfaceDy=dFdy(-vViewPosition);
      vec3 tangentX=cross(surfaceDy,normal),tangentY=cross(normal,surfaceDx);
      float determinant=dot(surfaceDx,tangentX);
      vec3 reliefGradient=sign(determinant)*(dFdx(relief)*tangentX+dFdy(relief)*tangentY);
      reliefGradient*=min(1.,abs(determinant)*.55/max(length(reliefGradient),.000001));
      normal=normalize(abs(determinant)*normal-reliefGradient);
    `);
  };
  return material;
}

export function makePavilion(x:number,z:number) {
  const group=new THREE.Group(), stone=new THREE.MeshStandardMaterial({color:'#d2cfba',roughness:.9});
  const y=heightAt(x,z);
  for(let step=0;step<3;step++) {
    const terrace=new THREE.Mesh(new THREE.CylinderGeometry(.46-step*.06,.48-step*.06,.045,32),stone);
    terrace.position.set(x,y+.025+step*.045,z);terrace.receiveShadow=true;group.add(terrace);
  }
  for(let i=0;i<6;i++) {
    const a=i/6*Math.PI*2;
    const column=new THREE.Mesh(new THREE.CylinderGeometry(.022,.032,.42,8),stone);
    column.position.set(x+Math.cos(a)*.29,y+.34,z+Math.sin(a)*.29);column.castShadow=true;group.add(column);
  }
  const roof=new THREE.Mesh(new THREE.CylinderGeometry(.34,.4,.075,6),stone);
  roof.position.set(x,y+.59,z);roof.castShadow=true;group.add(roof);
  return group;
}
