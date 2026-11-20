import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pineSprayGeometry } from './pine';
import { seabedHeight } from './seabed';
import { heightAt, loadStoneMap, random } from './landscape';

// Bake the cut stones and timber joints into a single coloured mesh per landmark.
class Joinery {
  private pieces: THREE.BufferGeometry[] = [];
  private add(shape: THREE.BufferGeometry, color: string) {
    const tint = new THREE.Color(color);
    const colors = new Float32Array(shape.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.pieces.push(shape);
  }

  beam(a: THREE.Vector3, b: THREE.Vector3, width: number, depth: number, color: string) {
    const length = a.distanceTo(b);
    const shape = new THREE.BoxGeometry(width, length, depth).toNonIndexed();
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), b.clone().sub(a).normalize()));
    const middle = a.clone().lerp(b,.5);
    shape.translate(middle.x,middle.y,middle.z);
    this.add(shape,color);
  }

  cylinderAlongX(center:THREE.Vector3,radius:number,length:number,color:string) {
    const shape=new THREE.CylinderGeometry(radius,radius,length,20).toNonIndexed();
    shape.rotateZ(Math.PI/2);
    shape.translate(center.x,center.y,center.z);
    this.add(shape,color);
  }

  limb(points:THREE.Vector3[],baseRadius:number,tipRadius:number,color:string) {
    const curve=new THREE.CatmullRomCurve3(points);
    const length=curve.getLength(),segments=Math.max(5,Math.ceil(length*13)),sides=9;
    const tube=new THREE.TubeGeometry(curve,segments,1,sides,false);
    const vertices=tube.getAttribute('position');
    for(let ring=0;ring<=segments;ring++){
      const t=ring/segments,centre=curve.getPointAt(t);
      const radius=THREE.MathUtils.lerp(baseRadius,tipRadius,t**.75);
      for(let j=0;j<=sides;j++){
        const vertex=ring*(sides+1)+j;
        const bark=1+.08*Math.cos((j%sides)*2.7+t*3.);
        const point=new THREE.Vector3().fromBufferAttribute(vertices,vertex).sub(centre).multiplyScalar(radius*bark).add(centre);
        vertices.setXYZ(vertex,point.x,point.y,point.z);
      }
    }
    tube.computeVertexNormals();
    this.add(tube.toNonIndexed(),color);
    tube.dispose();
  }

  plank(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,d:THREE.Vector3,color:string) {
    const geometry=new THREE.BufferGeometry().setFromPoints([a,b,c,a,c,d,c,b,a,d,c,a]);
    geometry.computeVertexNormals();
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(24),2));
    this.add(geometry,color);
  }

  // Front and back faces share the same cut profile.
  prism(profile: number[][], z: number, depth: number, color: string, wear=0) {
    const outline = new THREE.Shape(profile.map(([x,y]) => new THREE.Vector2(x,y)));
    const piece = new THREE.ExtrudeGeometry(outline,{depth,bevelEnabled:wear>0,bevelSize:wear,bevelThickness:wear*.84,bevelSegments:2,steps:1});
    piece.translate(0,0,z);
    this.add(piece,color);
  }

  finish(name: string, stone = false) {
    const geometry = mergeGeometries(this.pieces);
    this.pieces.forEach(piece => piece.dispose());
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94});
    const limestone={value:null as THREE.Texture|null}, scanStrength={value:0};
    if(stone) loadStoneMap('/assets/rocky-terrain.jpg').then(texture=>{
      if(texture){limestone.value=texture;scanStrength.value=.58;}
    });
    material.customProgramCacheKey=()=>stone?'cut-limestone':'weathered-timber';
    material.onBeforeCompile=shader=>{
      if(stone){shader.uniforms.limestone=limestone;shader.uniforms.scanStrength=scanStrength;}
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 piece;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\npiece=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 piece;
        ${stone?'uniform sampler2D limestone;uniform float scanStrength;':''}
        float grainHash(vec3 p){return fract(sin(dot(p,vec3(12.79,63.17,37.41)))*4375.57);}
        float grain(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(mix(grainHash(i),grainHash(i+vec3(1,0,0)),f.x),mix(grainHash(i+vec3(0,1,0)),grainHash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(grainHash(i+vec3(0,0,1)),grainHash(i+vec3(1,0,1)),f.x),mix(grainHash(i+vec3(0,1,1)),grainHash(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          ${stone?'float wear=.64*grain(piece*8.)+.36*grain(piece*29.);':'float wear=.68*grain(piece*vec3(8.,80.,15.))+.32*grain(piece*vec3(54.,4.,12.));'}
          diffuseColor.rgb*=.79+.42*wear;
          ${stone?`vec3 face=abs(normalize(cross(dFdx(piece),dFdy(piece))));
          vec2 uv=face.y>max(face.z,face.x)?piece.xz:face.x>face.z?piece.zy:piece.xy;
          vec3 mineral=texture2D(limestone,uv*.86).rgb;
          float pits=grain(piece*71.);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.68)+mineral*1.72,scanStrength);
          diffuseColor.rgb*=1.-.19*smoothstep(.64,.84,pits);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.76,.87,.57),
            (1.-smoothstep(.55,1.95,piece.y))*.42*wear);`:''}`);
    };
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

const v = (x: number,y: number,z: number) => new THREE.Vector3(x,y,z);

export function masonrySpan() {
  const work = new Joinery();
  const radius = 2.38, spring = -.27;
  const stone = ['#b6aa90','#a89b80','#c4b59a','#b8ad95','#9d947e'];
  const crownLift=(x:number)=>1.26*(1-(x/2.90)**2);
  const ring = (theta: number, outer: boolean) => [
    Math.cos(theta)*(radius+(outer?.23:0)), spring+Math.sin(theta)*(2.52+(outer?.24:0))+crownLift(Math.cos(theta)*(radius+(outer?.23:0)))
  ];
  const top = (x: number) => 4.03 - 1.37*(x/2.91)**2;
  for (let i=0;i<33;i++) {
    const a=i*Math.PI/33+.0038, b=(i+1)*Math.PI/33-.0038;
    const outerA=ring(a,true),outerB=ring(b,true), inner=ring(a,false);
    const chip=.014+random(i+415)**2*.102;
    const outerChip=.006+random(i+141)**3*.070;
    outerB[1]-=outerChip;
    const nickAngle=b-.014-random(i+99)*.036;
    const nick=ring(nickAngle,false);
    nick[1]+=.006+random(i+77)**3*.040;
    // A clipped arris catches a sliver of warm light beneath the arch.
    const cut1=[inner[0]+(outerA[0]-inner[0])*chip*5,inner[1]+(outerA[1]-inner[1])*chip*5];
    const cut2=ring(a+chip*.18,false);
    work.prism([cut2,nick,ring(b,false),outerB,outerA,cut1],-.29,.57+random(i+311)*.051,stone[Math.floor(random(i+164)*stone.length)],.006+random(i+801)*.015);
  }
  const count=38, half=2.90;
  for (let i=0;i<count;i++) {
    const x=-half+i*2*half/count, end=x+2*half/count-.006;

    // Recess the spandrel behind the dressed arch stones and project its coping.

    const wear=random(i+739);
    const lip=.070+.015*wear;
    work.prism([[x,top(x)],[end,top(end)],[end,top(end)+lip*.67],
      [end-.007-wear**3*.022,top(end)+lip],[x,top(x)+.075]],
      -.33,.65+.025*wear,'#c6bca6',.005+.007*wear);
  }
  // Running-bond courses terminate under the coping and behind the voussoirs.
  // The arch ring overlaps the masonry by a few centimetres at each cut.
  const inside=(x:number)=>spring+crownLift(x)+2.65*Math.sqrt(Math.max(0,1-(x/(radius+.15))**2));
  for(let row=0;row<24;row++) {
    const low=spring+row*.19, high=low+.18;
    for(let i=-1;i<15;i++){
      const left=Math.max(-half,-half+(i+(row%2)*.5)*.44+.009);
      const right=Math.min(half,-half+(i+1+(row%2)*.5)*.44);
      if(right-left<.02) continue;
      const upper:number[][]=[],lower:number[][]=[];
      for(let j=0;j<=12;j++){
        const x=left+(right-left)*j/12, bottom=Math.max(low,inside(x)), roof=Math.min(high,top(x));
        if(roof<=bottom) continue;
        lower.push([x,bottom]);upper.unshift([x,roof]);
      }
      if(lower.length>1) work.prism([...lower,...upper],-.248,.495,stone[Math.floor(random(row*37+i+281)*5)],.004);
    }
  }
  for(const z of [-.28,.28]) {
    const seed=z>0?1051:1121;
    const posts=Array.from({length:17},(_,i)=>{
      const offset=i===0||i===16?0:.117*Math.sin(i*1.57+seed)+.060*(random(seed+i)-.5);
      const x=-half+2*half*i/16+offset, base=top(x)+.075;
      const height=.24+random(seed+23+i)*.095;
      const width=.054+random(seed+43+i)*.024;
      // The uphill corner survives above the worn crown of each upright.
      work.prism([[x-width/2,base-.02],[x+width/2,base-.02],
        [x+width/2,base+height-.018],[x+width*.18,base+height],
        [x-width/2,base+height-.008]],z-.033,.066,stone[i%stone.length],.005);
      return {x,base,height};
    });
    for(let i=1;i<posts.length;i++) {
      const a=posts[i-1],b=posts[i], cap=(p:typeof a)=>p.base+p.height-.045;
      work.beam(v(a.x,a.base+.13,z),v(b.x,b.base+.13,z),.035,.04,'#baad96');
      const shoulder=a.x+(b.x-a.x)*(.23+.48*random(seed+61+i));
      const ledge=THREE.MathUtils.lerp(cap(a),cap(b),(shoulder-a.x)/(b.x-a.x));
      work.prism([[a.x,cap(a)-.026],[b.x,cap(b)-.026],
        [b.x,cap(b)+.012],[shoulder+.026,ledge+.018],
        [shoulder,ledge+.015-.035*random(seed+71+i)],[a.x,cap(a)+.018]],
        z-.028,.056,stone[Math.floor(random(seed+88+i)*stone.length)],.004);
    }
  }
  const bridge=work.finish('strait-keystone-bridge',true);
  bridge.position.z=2.72;
  return bridge;
}

export function waterfallGallery() {
  const work = new Joinery();
  const path = [v(-.55,1.80,-3.53),v(.44,1.83,-3.34),v(.97,1.89,-3.25),
    v(1.48,1.96,-3.08),v(1.86,2.04,-3.25),v(2.18,2.15,-3.53)];
  for (let i=1;i<path.length;i++) {
    const from=path[i-1],to=path[i], steps=Math.ceil(from.distanceTo(to)/.085);
    for(let j=0;j<steps;j++) {
      const p=from.clone().lerp(to,j/steps);
      work.beam(p.clone().add(v(0,0,-.24)),p.clone().add(v(0,0,.12)),.079,.045,'#8f775b');
    }
    for (const p of [from,to]) {
      work.beam(p.clone().add(v(0,-.35,-.24)),p.clone().add(v(0,-.025,.10)),.055,.06,'#605243');
      work.beam(p.clone().add(v(0,0,.09)),p.clone().add(v(0,.25,.09)),.04,.04,'#876c4c');
    }
    for(const height of [.14,.25]) work.beam(from.clone().add(v(0,height,.09)),to.clone().add(v(0,height,.09)),.027,.03,'#bf9f71');
  }
  return work.finish('spring-cliff-gallery');
}

// Timber stations stand on the western shoulders. The cabin stays plumb while
// its carriage follows the same sagging track that is drawn between the stations.
export function westernRopeway() {
  const group=new THREE.Group(), x=-7.86;
  group.name='western-ropeway';
  const ends=[{z:-2.48,deck:1.72},{z:3.06,deck:1.22}];
  const track=(t:number)=>v(x,THREE.MathUtils.lerp(ends[0].deck,ends[1].deck,t)+.86-.28*4*t*(1-t),
    THREE.MathUtils.lerp(ends[0].z,ends[1].z,t));
  const timber='#8e6440', iron='#4b493f';
  for(const [i,{z,deck}] of ends.entries()){
    const station=new Joinery();
    for(const dx of [-.38,.70]) for(const dz of [-.29,.29]){
      const ground=heightAt(x+dx,z+dz);
      const foot=(ground<-.24?seabedHeight(x+dx,z+dz):ground)-.15;
      station.beam(v(x+dx,foot,z+dz),v(x+dx,deck+1.04,z+dz),.071,.076,timber);
    }
    for(const dz of [-.29,.29]){
      station.beam(v(x-.39,deck+.98,z+dz),v(x+.74,deck+.98,z+dz),.08,.08,timber);
      station.beam(v(x+.24,deck-.09,z+dz),v(x+.68,deck-.49,z+dz),.066,.058,timber);
    }
    // Tie the tall seaward legs into a trestle below the track.
    const outerX=x-.38;
    const braceBase=Math.max(deck-1.22,heightAt(outerX,z)+.09);
    for(const direction of [-1,1]){
      station.beam(v(outerX,braceBase,z+direction*.29),v(outerX,deck-.10,z-direction*.29),.063,.060,timber);
    }
    station.beam(v(outerX,deck-.10,z-.34),v(outerX,deck-.10,z+.34),.072,.09,timber);
    // Side boarding leaves the track lane open below the carriage.
    for(let j=0;j<8;j++){
      const zz=z-.35+j*.10;
      station.beam(v(x+.24,deck-.03,zz),v(x+.87,deck-.03,zz),.061,.097,j%3?timber:'#ba956f');
    }
    // The waiting bay has a lee wall and an open doorway onto the mountain path.
    const outer=i===0?-1:1, back=z+outer*.33;
    for(let j=0;j<8;j++){
      const px=x+.26+j*.078;
      station.beam(v(px,deck,back),v(px,deck+.87,back),.074,.045,
        ['#956f4d','#a8845e','#8b684b'][j%3]);
    }
    for(const end of [-1,1]){
      const zz=z+end*.27;
      station.beam(v(x+.80,deck+.02,zz),v(x+.80,deck+.91,zz),.057,.075,timber);
    }
    station.beam(v(x+.80,deck+.85,z-.31),v(x+.80,deck+.85,z+.31),.10,.063,timber);
    // Half of the hillside frontage shelters the seat; the other half opens to the path.
    for(let j=0;j<5;j++){
      const zz=back-outer*(.034+j*.066);
      station.beam(v(x+.775,deck,zz),v(x+.775,deck+.39,zz),.035,.063,'#94704d');
      station.beam(v(x+.775,deck+.71,zz),v(x+.775,deck+.87,zz),.035,.063,'#aa8760');
    }
    station.beam(v(x+.775,deck+.39,back),v(x+.775,deck+.39,z),.062,.045,'#c79d6b');
    // Slatted bench across the back wall with space in front for boarding.
    for(let j=0;j<3;j++){
      const zz=back-outer*(.048+.042*j);
      station.beam(v(x+.35,deck+.205,zz),v(x+.72,deck+.205,zz),.034,.038,'#c39c69');
    }
    for(const dx of [.38,.69]) station.beam(v(x+dx,deck,back-outer*.09),
      v(x+dx,deck+.20,back-outer*.09),.041,.058,timber);
    // A glazed amber lamp under the windward eave picks out the boarding side.
    const lamp=v(x+.57,deck+.63,back-outer*.045);
    station.beam(lamp, lamp.clone().add(v(0,.19,0)),.105,.071,'#e7b764');
    for(const dy of [-.008,.19]) station.beam(lamp.clone().add(v(-.066,dy,0)),
      lamp.clone().add(v(.066,dy,0)),.026,.094,iron);
    // Continuous timber sarking under the stepped slate courses, including the eaves.
    for(const side of [-1,1]){
      const eave=z+side*.47;
      station.plank(v(x-.47,deck+1.315,z),v(x+.888,deck+1.315,z),
        v(x+.888,deck+.975,eave),v(x-.47,deck+.975,eave),'#705b46');
      for(const dx of [-.47,.888]){
        station.plank(v(x+dx,deck+1.346,z),v(x+dx,deck+.988,eave),
          v(x+dx,deck+.95,eave),v(x+dx,deck+1.306,z),'#715c45');
      }
      station.beam(v(x-.47,deck+.977,eave),v(x+.888,deck+.977,eave),.035,.033,'#75604b');
    }
    for(let j=0;j<10;j++){
      const dx=-.47+j*.136;
      for(const side of [-1,1]){
        const edge=z+side*.47;
        for(let row=0;row<3;row++){
          const near=row/3,far=(row+1)/3, lift=.013*(2-row);
          const height=(t:number)=>deck+1.32-.34*t+lift;
          const zz=(t:number)=>THREE.MathUtils.lerp(z,edge,t);
          station.plank(v(x+dx,height(near),zz(near)),v(x+dx+.134,height(near),zz(near)),
            v(x+dx+.134,height(far),zz(far)),v(x+dx,height(far),zz(far)),
            ['#565f60','#646d6a','#737674'][(j+row*2)%3]);
        }
      }
    }
    // Drive sheaves on the crossbeam flank the hanging grip.
    station.beam(v(x,deck+.97,z-.29),v(x,deck+.97,z+.29),.052,.056,iron);
    station.beam(v(x,deck+.97,z),v(x,deck+.76,z),.040,.040,iron);
    station.beam(v(x-.15,deck+.76,z),v(x+.15,deck+.76,z),.031,.031,iron);
    for(const dx of [-.12,.12]){
      const axle=v(x+dx,deck+.76,z);
      const wheel=new THREE.Mesh(new THREE.TorusGeometry(.084,.019,6,16),new THREE.MeshStandardMaterial({color:iron}));
      wheel.rotation.y=Math.PI/2;wheel.position.copy(axle);group.add(wheel);
    }
    // Hand winch on the seaward frame. Flanges, wound rope and crank share an axle.
    const drum=v(x-.41,deck+.64,z);
    const drumPart=(dx:number,r:number,length:number,tint:string)=>{
      station.cylinderAlongX(drum.clone().add(v(dx,0,0)),r,length,tint);
    };
    drumPart(0,.092,.19,'#957b55');
    for(const dx of [-.105,.105]) drumPart(dx,.129,.024,iron);
    for(let j=0;j<6;j++)drumPart(-.075+j*.03,.099,.018,'#c6a679');
    drumPart(-.124,.039,.018,'#b48e55');
    for(let k=0;k<6;k++){
      const angle=k*Math.PI/3;
      station.cylinderAlongX(drum.clone().add(v(-.120,.09*Math.cos(angle),.09*Math.sin(angle))),.009,.014,'#ba9c68');
    }
    for(const zz of [-.29,.29])station.beam(v(x-.38,deck+.49,z+zz),drum,.045,.045,iron);
    station.beam(drum.clone().add(v(-.13,0,0)),drum.clone().add(v(-.13,.086,.04)),.028,.026,iron);
    station.beam(drum.clone().add(v(-.13,.086,.04)),drum.clone().add(v(-.20,.086,.04)),.029,.029,timber);
    group.add(station.finish(i===0?'ai-ropeway-station':'career-ropeway-station'));
  }
  const cables=new Joinery();
  for(const offset of [-.12,.12]){
    for(let i=0;i<32;i++){
      const a=track(i/32),b=track((i+1)/32);
      a.x+=offset;b.x+=offset;
      cables.beam(a,b,.019,.019,iron);
    }
  }
  group.add(cables.finish('western-track-ropes'));
  const car=new Joinery();
  car.beam(v(-.12,0,0),v(.12,0,0),.065,.12,iron);
  for(const z of [-.13,.13]) car.beam(v(0,0,0),v(0,-.22,z),.028,.034,iron);
  // Rounded end panels taper below the sill and above the clerestory.
  const corners=[[-.68,-1],[.68,-1],[1,-.70],[1,.70],[.68,1],[-.68,1],[-1,.70],[-1,-.70]];
  const rings=[
    {y:-.82,w:.174,d:.202,tint:'#826044'},{y:-.775,w:.208,d:.232,tint:'#af793e'},
    {y:-.71,w:.224,d:.250,tint:'#ce9856'},{y:-.60,w:.224,d:.250,tint:'#936437'},
    {y:-.573,w:.220,d:.246,tint:'#698d90'},{y:-.308,w:.202,d:.228,tint:'#d2a267'},
    {y:-.28,w:.229,d:.257,tint:'#a97138'},{y:-.246,w:.224,d:.25,tint:'#bd8a4d'},
    {y:-.203,w:.177,d:.196,tint:'#cd9f65'}
  ];
  const point=(row:number,k:number)=>{
    const ring=rings[row],[px,pz]=corners[k%corners.length];
    return v(px*ring.w,ring.y,pz*ring.d);
  };
  for(let k=0;k<corners.length;k++){
    for(let row=0;row<rings.length-1;row++){
      car.plank(point(row,k),point(row,k+1),point(row+1,k+1),point(row+1,k),
        row===4?['#60929a','#729da1','#406b75','#6c999a'][k%4]:rings[row].tint);
    }
    car.beam(point(4,k),point(5,k),.023,.023,'#c59a63');
  }
  for(const row of [0,rings.length-1]){
    for(let k=0;k<corners.length;k+=2){
      car.plank(point(row,k),point(row,k+1),point(row,k+2),v(0,rings[row].y,0),rings[row].tint);
    }
  }
  for(const side of [-1,1]){
    car.beam(v(.220*side,-.573,0),v(.202*side,-.308,0),.021,.024,'#d1a871');
  }
  const cabin=car.finish('western-ropeway-cabin');
  const update=(time:number)=>cabin.position.copy(track(.5+.46*Math.sin(time*.16)));
  update(0);group.add(cabin);
  return {group,update};
}

// A short crossing in the eastern tidal inlet, between the two existing bridges.
export function easternFerry(waterLevel:number) {
  const group=new THREE.Group(), x=6.6;
  group.name='eastern-ferry-crossing';
  for(const [index,shore] of [-1.92,2.84].entries()) {
    const direction=index===0?1:-1, deck=new Joinery();
    const deckY=(t:number)=>THREE.MathUtils.lerp(heightAt(x,shore)+.04,waterLevel+.26,Math.min(1,t*1.75));
    for(let i=0;i<10;i++) {
      const t=i/9, z=shore+direction*t*1.10, y=deckY(t);
      deck.beam(v(x-.30,y,z),v(x+.30+.022*random(653+i),y,z),.058,.119,i%3?'#9c7956':'#ae906b');
    }
    for(const side of [-1,1]){
      const px=x+side*.225;
      for(const [start,end] of [[0,.57],[.57,1]]){
        deck.beam(v(px,deckY(start)-.080,shore+direction*start*1.10),
          v(px,deckY(end)-.080,shore+direction*end*1.10),.074,.10,'#75583f');
      }
    }
    for(const t of [.36,.98]) for(const side of [-1,1]){
      const z=shore+direction*t*1.10,px=x+side*.245;
      deck.beam(v(px,Math.min(heightAt(px,z)-.1,waterLevel-.36),z),v(px,deckY(t)+.14,z),.071,.075,'#796046');
    }
    group.add(deck.finish(index===0?'rear-ferry-landing':'front-ferry-landing'));
  }
  // Low, irregular sandstone pavers follow the graded bank onto the BIZ trail.
  const path=new Joinery();
  for(let i=0;i<10;i++){
    const corners=(t:number,side:number)=>{
      const ease=THREE.MathUtils.smoothstep(t,0,1), x=6.6+.60*ease;
      const taper=THREE.MathUtils.smoothstep(t,.10,.98);
      const width=THREE.MathUtils.lerp(.25,.065,taper)+.014*Math.sin(i*2.3)*(1-taper);
      const edge=x+width*side, z=-1.92-.76*t+.012*Math.sin(i+side)*t;
      return v(edge,heightAt(edge,z)+.048,z);
    };
    const a=i/10,b=(i+.95)/10;
    path.plank(corners(a,-1),corners(a,1),corners(b,1),corners(b,-1),i%3?'#b49e7c':'#c0ad8a');
  }
  group.add(path.finish('commercial-ferry-approach',true));
  const work=new Joinery();
  const hull=(t:number,row:number,side:number)=>{
    const fullness=Math.sin(t*Math.PI)**.72;
    return v(side*(.055+.26*row)*fullness,-.082+.30*row+.095*(1-fullness),(t-.5)*1.66);
  };
  for(const side of [-1,1]) for(let j=0;j<16;j++){
    const a=j/16,b=(j+1)/16;
    for(let k=0;k<4;k++)work.plank(hull(a,k/4,side),hull(b,k/4,side),
      hull(b,(k+1)/4,side),hull(a,(k+1)/4,side),['#71432c','#985834','#ad7145','#be8653'][k]);
    work.beam(hull(a,1,side),hull(b,1,side),.033,.032,'#d2a778');
    if(side===1)work.plank(hull(a,0,-1),hull(b,0,-1),hull(b,0,1),hull(a,0,1),'#825637');
  }
  for(const z of [-.37,0,.36]) work.beam(v(-.21,.14,z),v(.21,.14,z),.042,.12,'#bc996c');
  for(const side of [-1,1]){
    work.beam(v(side*.08,.26,-.19),v(side*.52,.08,.26),.035,.032,'#d2a478');
    work.beam(v(side*.52,.08,.26),v(side*.68,.025,.44),.092,.026,'#ad8054');
  }
  const boat=work.finish('cedar-ferry');
  boat.position.set(x,waterLevel,.46);
  group.add(boat);
  return {group,boat};
}

export function boatwrightCove() {
  const shed=new Joinery(),group=new THREE.Group();
  const wood='#806348',endgrain='#b18d62';
  const roof=(z:number)=>.88-z*.31;
  for(const x of [-.73,.73]) for(const z of [-.37,.37]) {
    shed.beam(v(x,-.27,z),v(x,roof(z),z),.082,.075,wood);
    shed.beam(v(x,.45,z),v(x-Math.sign(x)*.23,roof(z)-.07,z),.05,.06,endgrain);
  }
  for(let i=0;i<21;i++){
    const x=-.87+i*.086;
    const roofColors=['#81775d','#9e8e71','#928369','#95876a','#a09173'];
    // Two lapped courses stagger the joints. Boards warp slightly at the drip edge.
    for(let course=0;course<2;course++) {
      const seed=i*2+course, start=-.53+course*.50, end=start+.56+random(seed+94)*.055;
      const lift=course===0?.04:0;
      shed.beam(v(x,roof(start)+lift,start),v(x+.012*(random(seed)-.5),roof(end)+lift+random(seed+5)*.025,end),
        .078+random(seed+12)*.009,.038,roofColors[Math.floor(random(seed+25)*5)]);
    }
  }
  for(let i=0;i<9;i++) {
    const x=-.68+i*.17;
    shed.beam(v(x,0,-.37),v(x,.96,-.37),.16,.045,i%2?wood:endgrain);
  }
  // An inverted clinker-built hull: stacked strakes taper to stem and stern.
  const yardZ=6.05, hullCenter=.42;
  const hullPoint=(t:number,row:number,side:number)=>{
    const crown=Math.sin(Math.PI*t)**.70;
    const x=(t-.5)*(1.45-.12*row);
    const y=.15+.26*row*crown+.022*(1-crown);
    return v(x,y,hullCenter+side*.255*(1-row**1.65)*crown);
  };
  for(const side of [-1,1]) for(let row=0;row<6;row++) for(let j=0;j<22;j++) {
    const a=hullPoint(j/22,row/6,side), b=hullPoint((j+1)/22,row/6,side);
    const c=hullPoint((j+1)/22,(row+1)/6,side),d=hullPoint(j/22,(row+1)/6,side);
    shed.plank(a,b,c,d,row%2?'#aa8360':'#bf9973');
  }
  for(let j=0;j<22;j++) shed.beam(hullPoint(j/22,1,0),hullPoint((j+1)/22,1,0),.038,.032,'#6a4b34');
  // Both gunwales rest on transverse trestles. Their feet penetrate the beach slope.
  for(const x of [-.39,.39]){
    shed.beam(v(x,.125,.15),v(x,.125,.71),.075,.055,'#796148');
    for(const z of [.20,.67]) shed.beam(v(x,-.31,z),v(x,.125,z),.067,.066,'#705740');
  }
  // A notched prototype rudder and its wider replacement share the workbench.
  shed.beam(v(.86,.24,-.2),v(1.30,.24,-.2),.28,.06,'#8c7757');
  for(const x of [.88,1.27]) shed.beam(v(x,-.12,-.17),v(x,.25,-.17),.05,.08,wood);
  shed.prism([[.88,.28],[.95,.28],[1.02,.37],[.99,.48],[.94,.48]],-.18,.032,'#ae8960');
  shed.prism([[1.05,.28],[1.15,.28],[1.23,.39],[1.19,.49],[1.11,.49]],-.15,.036,'#c5a277');
  const oarStart=v(.8,.04,.38);
  shed.beam(oarStart,v(.98,.78,-.17),.029,.029,endgrain);
  shed.beam(oarStart,v(.85,.24,.24),.088,.034,'#aa825c');
  group.add(shed.finish('boatwright-shed-and-inverted-skiff'));
  const rope=new THREE.Mesh(new THREE.TorusGeometry(.105,.018,6,22),new THREE.MeshStandardMaterial({color:'#b39562',roughness:1}));
  rope.position.set(-.73,.53,.42);group.add(rope);
  group.position.set(-4.92,heightAt(-4.92,yardZ)+.035,yardZ);
  group.rotation.y=.12;
  return group;
}

// A wind-pruned pine anchors the high ridge. The canopy follows the
// endpoints of bent limbs, with gaps broad enough to read in silhouette.
export function ridgePine() {
  const group=new THREE.Group(), timber=new Joinery();
  const trunk=[v(0,-.36,0),v(.05,.29,-.02),v(.26,.70,-.07),v(.23,.99,.065),v(.51,1.24,.04)];
  const bark=['#625740','#715e46','#79684e'];
  timber.limb(trunk,.097,.026,bark[1]);
  // The lee-side branch carries a broad crown; a few shorter limbs expose the
  // trunk and sky. Tufts gather around forks rather than filling circular pads.
  const limbs=[
    {level:1,angle:3.38,reach:1.48,lift:.14,tufts:7},
    {level:1,angle:.55,reach:.53,lift:.35,tufts:6},
    {level:2,angle:2.57,reach:.65,lift:.23,tufts:7},
    {level:2,angle:-.39,reach:1.07,lift:.28,tufts:20},
    {level:3,angle:4.27,reach:.47,lift:.10,tufts:5},
    {level:3,angle:2.98,reach:.80,lift:.24,tufts:10},
    {level:4,angle:.35,reach:.91,lift:.13,tufts:15},
  ];
  const crown=new THREE.InstancedMesh(pineSprayGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1}),limbs.reduce((n,l)=>n+l.tufts,0)*4);
  const transform=new THREE.Object3D(), tint=new THREE.Color();
  let instance=0;
  limbs.forEach(({level,angle,reach,lift,tufts},limb)=>{
    const start=trunk[level], direction=v(Math.cos(angle),0,Math.sin(angle));
    const side=v(-direction.z,0,direction.x);
    const elbow=start.clone().addScaledVector(direction,reach*.45).add(v(0,-.055,0));
    const end=start.clone().addScaledVector(direction,reach).add(v(-.07,lift,0));
    timber.limb([start,elbow,end],.050,.013,bark[0]);
    for(let tuft=0;tuft<tufts;tuft++){
      const seed=limb*31+tuft;
      const fork=end.clone().lerp(elbow,random(seed+7)*.85);
      const tip=fork.clone().addScaledVector(side,(random(seed+23)-.5)*.78)
        .addScaledVector(direction,.14+random(seed+68)*.37).add(v(0,.045+random(seed+45)*.18,0));
      const crook=fork.clone().lerp(tip,.48);crook.y-=.035;
      timber.limb([fork,crook,tip],.014,.004,bark[1]);
      for(let spray=0;spray<4;spray++){
        const size=(limb===0?.37:.46)+random(seed*4+spray+77)*.26;
        transform.position.copy(tip);
        transform.rotation.set(random(seed+57)*.34,angle+spray*1.59+random(seed),.08+(spray-2)*.14);
        transform.scale.set(size,size*(.46+random(seed)*.19),size*.86);
        transform.updateMatrix();crown.setMatrixAt(instance,transform.matrix);
        // Upper shoots and west-facing tips receive the key light; the
        // underside stays cool and dark where branches shelter each other.
        const sun=THREE.MathUtils.clamp(.37+.38*(tip.y-start.y)-.24*(tip.x-start.x)+.34*level/4+.19*Math.sin(spray*1.59+angle),0,1);
        tint.setHSL(.27-.11*sun,.33+.11*sun,.27+.56*sun+.055*random(seed+84));
        crown.setColorAt(instance++,tint);
      }
    }
  });
  crown.castShadow=crown.receiveShadow=true;
  // Find the exposed crest itself; adjacent terraces may have a lower elevation.
  let peak=v(-5.2,-Infinity,-4.5);
  for(let i=0;i<23;i++) for(let j=0;j<19;j++){
    const x=-5.85+i*.065,z=-5.12+j*.065,y=heightAt(x,z);
    if(y>peak.y) peak=v(x,y,z);
  }
  group.add(timber.finish('windswept-summit-pine'),crown);
  group.position.copy(peak);return group;
}
