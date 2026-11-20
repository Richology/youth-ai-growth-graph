import {chromium} from '@playwright/test';
import {readFile,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1100,height:780},reducedMotion:'no-preference'});
 await page.route('**/__qa-three/three.core.js',async r=>r.fulfill({contentType:'text/javascript',body:await readFile(new URL('../../../node_modules/three/build/three.core.js',import.meta.url))}));
 await page.addInitScript(()=>{const h=new EventTarget();window.__THREE_DEVTOOLS__=h;h.addEventListener('observe',({detail:s})=>{if(s.isScene)s.onAfterRender=(r,_,c)=>{if(!r.getRenderTarget())window.sc={r,s,c};};});});
 await page.goto('http://127.0.0.1:4387/?view=terrain');await page.locator('#graph-loading').waitFor({state:'hidden'});
 const result=await page.evaluate(async()=>{
  const T=await import('/__qa-three/three.core.js'),{s}=window.sc;
  const cabin=s.getObjectByName('western-ropeway-cabin'),ropes=s.getObjectByName('western-track-ropes'),group=cabin.parent;
  const ai=s.getObjectByName('ai-ropeway-station'),pro=s.getObjectByName('career-ropeway-station');
  let time,terrain;const groundMeshes=[];s.traverseVisible(o=>{if(o.isMesh&&o.material?.userData?.loadTexture&&!o.isInstancedMesh)groundMeshes.push(o);if(o.material?.uniforms?.uMirror)time=o.material.uniforms.uTime;if(o.material?.userData?.loadTexture&&o.geometry?.index&&(!terrain||o.geometry.attributes.position.count>terrain.geometry.attributes.position.count))terrain=o;});
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const bounds=(a,b)=>new T.Box3().setFromPoints([a,b]);
  const corridor=bounds(vec(-8.27,-.12,-3.1),vec(-7.49,2.94,3.8));
  const fixed=[],collisionGroups={},local=group.matrixWorld.clone().invert(),basis=new T.Matrix4(),inst=new T.Matrix4();
  const triangles=(geo,map,fn)=>{const p=geo.attributes.position,idx=geo.index,arr=Array.from({length:p.count},(_,i)=>vec().fromBufferAttribute(p,i).applyMatrix4(map));for(let k=0;k<(idx?.count||p.count);k+=3){const a=arr[idx?idx.getX(k):k],b=arr[idx?idx.getX(k+1):k+1],c=arr[idx?idx.getX(k+2):k+2];fn(a,b,c);}};
  s.traverseVisible(o=>{
    if(!o.isMesh||o===cabin||o===ropes||o.material?.isShaderMaterial||o.userData.nodeId)return;
    const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
    const total=o.isInstancedMesh?o.count:1;
    for(let i=0;i<total;i++){basis.multiplyMatrices(local,o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(i,inst);basis.multiply(inst);}
      if(!g.boundingBox.clone().applyMatrix4(basis).intersectsBox(corridor))continue;
      const label=o===terrain?'terrain':o.name||(o.geometry.type+':'+o.material.type+':'+(o.isInstancedMesh?i:'single'));
      triangles(g,basis,(a,b,c)=>{const box=new T.Box3().setFromPoints([a,b,c]);if(box.intersectsBox(corridor))fixed.push({a,b,c,box,label});});
    }
  });
  const moving=[];triangles(cabin.geometry,new T.Matrix4(),(a,b,c)=>moving.push({a,b,c,box:new T.Box3().setFromPoints([a,b,c])}));
  const ray=new T.Ray(),v=vec(),tmp=vec();
  function segment(p,q,a,b,c){const len=v.subVectors(q,p).length();if(len<1e-7)return false;ray.set(p,v.multiplyScalar(1/len));return ray.intersectTriangle(a,b,c,false,tmp)&&tmp.distanceTo(p)<len-1e-6&&tmp.distanceTo(p)>1e-6;}
  const localBox=cabin.geometry.boundingBox||new T.Box3().setFromBufferAttribute(cabin.geometry.attributes.position);
  function contacts(position){const box=localBox.clone().translate(position), hits=new Set(),rbox=new T.Box3(),aa=vec(),bb=vec(),cc=vec();
    for(const row of fixed){if(!row.box.intersectsBox(box)||hits.has(row.label))continue;
      aa.copy(row.a).sub(position);bb.copy(row.b).sub(position);cc.copy(row.c).sub(position);rbox.copy(row.box).translate(vec().copy(position).negate());
      for(const {a,b,c,box:cb} of moving){if(!cb.intersectsBox(rbox))continue;
        if(segment(a,b,aa,bb,cc)||segment(b,c,aa,bb,cc)||segment(c,a,aa,bb,cc)||segment(aa,bb,a,b,c)||segment(bb,cc,a,b,c)||segment(cc,aa,a,b,c)){hits.add(row.label);break;}
      }
    }return [...hits];}
  function topAt(o,x,z,start=4.5){const a=group.localToWorld(vec(x,start,z)),b=group.localToWorld(vec(x,-9.,z)),ray=new T.Raycaster(a,b.clone().sub(a).normalize(),0,16);const hit=ray.intersectObject(o,false)[0];return hit?group.worldToLocal(hit.point).y:null;}
  const tests=[],period=2*Math.PI/.16,staticAngles=[0,.125,.25,.375,.5,.625,.75,.875,1];
  for(const phase of staticAngles){time.value=phase*period;for(let f=0;f<4;f++)await new Promise(requestAnimationFrame);
    const pos=cabin.position.clone();const offsets=[-.12,.12].map(dx=>{const y=topAt(ropes,pos.x+dx,pos.z);return y===null?null:y-pos.y;});
    tests.push({time:time.value,phase,position:pos.toArray(),rotation:cabin.rotation.toArray().slice(0,3),cableTopAboveGripCentre:offsets,contacts:contacts(pos)});
  }
  const positions=tests.map(t=>t.position),a=positions[6],mid=positions[0],b=positions[2];
  const za=a[2],zb=b[2],centreZ=(za+zb)*.5,tm=(mid[2]-za)/(zb-za);
  const sag=(mid[1]-(a[1]+(b[1]-a[1])*tm))/(4*tm*(1-tm));
  for(let k=0;k<=96;k++){const t=k/96,pos=vec(a[0],a[1]+(b[1]-a[1])*t+4*sag*t*(1-t),za+(zb-za)*t);for(const id of contacts(pos))(collisionGroups[id]??=[]).push(k);}
  const supports=[ai,pro].map(o=>{const stationCentre=o===ai?-2.48:3.06;const y=[-.38,.70].flatMap(dx=>[-.29,.29].map(dz=>{const x=-7.86+dx,z=stationCentre+dz;const g=topAt(terrain,x,z);const p=o.geometry.attributes.position;let lowest=Infinity;for(let i=0;i<144;i++)if(Math.abs(p.getX(i)-x)<.07&&Math.abs(p.getZ(i)-z)<.07)lowest=Math.min(lowest,p.getY(i));const rockLayers=groundMeshes.map(mesh=>({mesh:mesh.material.customProgramCacheKey(),y:topAt(mesh,x,z)})).filter(item=>item.y!==null).sort((a,b)=>b.y-a.y);const solid=rockLayers[0]?.y??null;return {x,z,terrain:g,ground:solid,foot:lowest,embed:solid===null?null:solid-lowest,rockLayers};}));return {station:o.name,legs:y};});
  const boarding=[[ai,positions[6],1.72],[pro,positions[2],1.22]].map(([station,pos,deck])=>{
    const samples=[-.10,0,.10].map(dz=>{const z=pos[2]+dz;return {z,platform:topAt(station,pos[0]+.29,z,deck+.28),groundAtBack:topAt(terrain,pos[0]+.85,z),platformAtBack:topAt(station,pos[0]+.85,z,deck+.28)};});
    const box=localBox;
    const cp=cabin.geometry.attributes.position,sp=station.geometry.attributes.position,xs=[],threshold=deck+.009;
    for(let i=0;i<cp.count;i++)if(cp.getY(i)<-.58)xs.push(cp.getX(i)+pos[0]);
    const edge=[];for(let i=0;i<sp.count;i++)if(Math.abs(sp.getY(i)-deck)<.065&&sp.getX(i)>pos[0]+.17&&Math.abs(sp.getZ(i)-pos[2])<.24)edge.push(sp.getX(i));
    return {station:station.name,position:pos,samples,stepFromCabinBottom:samples[1].platform-(pos[1]+box.min.y),horizontalGapToLowerBody:Math.min(...edge)-Math.max(...xs)};
  });
  return {boarding,bundle:[...document.scripts].map(x=>x.src).filter(Boolean),tests,sweptSamples:97,collisionGroups,staticTriangles:fixed.length,supports};
 });
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await page.locator('#graph-loading').waitFor({state:'hidden'});
 const cabinNow=()=>page.evaluate(()=>window.sc.s.getObjectByName('western-ropeway-cabin').position.toArray());
 const before=await cabinNow();await page.waitForTimeout(850);const after=await cabinNow();result.reducedMotion={before,after,unchanged:before.every((v,i)=>v===after[i])};
 await writeFile(new URL('./final/ropeway-motion.json',import.meta.url),JSON.stringify(result,null,2));
 console.log(JSON.stringify({groups:result.collisionGroups,tests:result.tests.map(k=>[k.position,k.cableTopAboveGripCentre,k.contacts]),supports:result.supports}));
}finally{await browser.close();}
