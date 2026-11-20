import {chromium} from '@playwright/test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const dir=new URL((process.argv[2]||'baseline')+'/',import.meta.url);
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1600,height:1000},reducedMotion:'reduce'});
await page.addInitScript(()=>{const h=new EventTarget();window.__THREE_DEVTOOLS__=h;h.addEventListener('observe',({detail:s})=>{if(s.isScene)s.onAfterRender=(r,_,c)=>{if(!r.getRenderTarget())window.sc={s,c,r};};});});
await page.route('**/__qa-three/three.core.js',async route=>route.fulfill({contentType:'text/javascript',body:await readFile(new URL('../../../node_modules/three/build/three.core.js',import.meta.url))}));
await page.goto(process.env.QA_BASE_URL||'http://127.0.0.1:4387/?view=terrain');await page.locator('#graph-loading').waitFor({state:'hidden'});
await page.mouse.move(900,510);await page.mouse.down();await page.mouse.move(528,505,{steps:18});await page.mouse.up();await page.waitForTimeout(500);
const result=await page.evaluate(async()=>{
 const {s,c,r}=window.sc;let land;
 s.traverse(o=>{if(o.material?.userData?.loadTexture&&o.geometry?.index&&(!land||o.geometry.attributes.position.count>land.geometry.attributes.position.count))land=o;});
 const impact=s.getObjectByName('cascade-impact-2'),hit=land.worldToLocal(impact.getWorldPosition(impact.position.clone())),eye=land.worldToLocal(c.getWorldPosition(c.position.clone())),boat=land.worldToLocal(s.getObjectByName('cedar-ferry').getWorldPosition(hit.clone()));
 const g=land.geometry,p=g.attributes.position,ix=g.index.array;
 function h(x,z){let top=-Infinity;for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],d=ix[i+2],x0=p.getX(a),x1=p.getX(b),x2=p.getX(d),z0=p.getZ(a),z1=p.getZ(b),z2=p.getZ(d);if(x<Math.min(x0,x1,x2)||x>Math.max(x0,x1,x2)||z<Math.min(z0,z1,z2)||z>Math.max(z0,z1,z2))continue;const det=(z1-z2)*(x0-x2)+(x2-x1)*(z0-z2),u=((z1-z2)*(x-x2)+(x2-x1)*(z-z2))/det,v=((z2-z0)*(x-x2)+(x0-x2)*(z-z2))/det;if(u>=0&&v>=0&&u+v<=1)top=Math.max(top,u*p.getY(a)+v*p.getY(b)+(1-u-v)*p.getY(d));}return isFinite(top)?top:null;}
 function profile(from,to){let samples=[];for(let x=to.x;x<Math.min(9,from.x);x+=.08){const t=(x-to.x)/(from.x-to.x),z=to.z+t*(from.z-to.z),y=to.y+t*(from.y-to.y),ground=h(x,z);if(ground!==null)samples.push({x,z,y,ground,blocked:ground-y});}return {from:from.toArray(),to:to.toArray(),max:samples.reduce((a,b)=>a.blocked>b.blocked?a:b),samples};}
 const {Raycaster}=await import('/__qa-three/three.core.js');
 const surfaceObjects=[];s.traverseVisible(o=>{if(o.isMesh||o.isInstancedMesh)surfaceObjects.push(o);});
 const cast=(eyeLocal,endLocal)=>{
   const a=land.localToWorld(eyeLocal.clone()),b=land.localToWorld(endLocal.clone()),dir=b.clone().sub(a),distance=dir.length();
   const ray=new Raycaster(a,dir.normalize(),0,distance-.001);
   const seen=new Set();
   return ray.intersectObjects(surfaceObjects,false).filter(row=>{
     const o=row.object; if(seen.has(o.uuid+'/'+row.instanceId))return false; seen.add(o.uuid+'/'+row.instanceId);return true;
   }).slice(0,20).map(row=>{const o=row.object;let center=null;if(row.instanceId!==undefined){const mat=o.matrixWorld.clone();o.getMatrixAt(row.instanceId,mat);center=land.worldToLocal(o.localToWorld(o.position.clone().setFromMatrixPosition(mat))).toArray();}
   return {center,count:o.count,vertices:o.geometry?.attributes?.position?.count,color:o.material?.color?.getHexString(),name:o.name,geometry:o.geometry?.type,material:o.material?.type,transparent:o.material?.transparent,ancestor:o.parent.name,index:row.instanceId,point:land.worldToLocal(row.point).toArray(),distance:row.distance,total:distance};});
 };
 const rayHits=cast(eye,hit),boatHits=cast(boat.clone().add(boat.clone().set(0,.48,0)),hit);
 const nearbyRays=[];
 for(const dy of [0,.2,.5,1])for(const dz of [-.15,0,.15]){const target=hit.clone().add(hit.clone().set(0,dy,dz));nearbyRays.push({dy,dz,hits:cast(eye,target)});}
 const path=s.getObjectByName('commercial-ferry-approach');
 const approachEnds={};
 if(path){const vertices=path.geometry.attributes.position,points=[];for(let k=0;k<vertices.count;k++)points.push(land.worldToLocal(path.localToWorld(path.position.clone().fromBufferAttribute(vertices,k))));
 for(const end of ['land','dock']){const z=end==='land'?Math.min(...points.map(a=>a.z))+.023:Math.max(...points.map(a=>a.z))-.023;
 const near=points.filter(a=>Math.abs(a.z-z)<.06),x=(Math.max(...near.map(p=>p.x))+Math.min(...near.map(p=>p.x)))/2,tops=[];
 for(const offset of [-.07,0,.07]){const a=land.localToWorld(hit.clone().set(x+offset,3.2,z)),b=land.localToWorld(hit.clone().set(x+offset,-.4,z));
 const ray=new Raycaster(a,b.clone().sub(a).normalize(),0,4);
 const rows=ray.intersectObjects(surfaceObjects,false).filter(row=>row.object===path||row.object.name==='rear-ferry-landing'||row.object.material.color?.getHexString()==='b0a181'||row.object.userData?.nodeId);
 const seen=new Set();tops.push({x:x+offset,z,hits:rows.filter(row=>!seen.has(row.object.uuid)&&seen.add(row.object.uuid)).map(row=>({piece:row.object.name||row.object.material.color?.getHexString(),height:land.worldToLocal(row.point).y}))});}
 approachEnds[end]=tops;}}
 const assets=[];s.traverse(o=>{if(o.name&&/cliff|gallery|cascade|strait|ferry/.test(o.name))assets.push(o.name);});
 return {scripts:[...document.scripts].map(x=>x.src).filter(Boolean),eye:eye.toArray(),hit:hit.toArray(),boat:boat.toArray(),side:profile(eye,hit),fromBoat:profile(boat.clone().add(boat.clone().set(0,.48,0)),hit),assets,rayHits,boatHits,nearbyRays,approachEnds};
});
await writeFile(new URL('sightline.json',dir),JSON.stringify(result,null,2));for(const k of ['side','fromBoat']){const b=result[k].samples.filter(o=>o.blocked>.04);console.log(k,result[k].from,result[k].to,result[k].max,b[0],b.at(-1));}
}finally{await browser.close();}
