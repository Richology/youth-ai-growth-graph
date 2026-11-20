import { chromium } from '@playwright/test';
import { mkdir,writeFile } from 'node:fs/promises';
const round=process.argv[2],dir=new URL('./'+round+'/',import.meta.url);
if(!/^[a-z0-9-]+$/.test(round||''))throw Error('Invalid round');
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await page.addInitScript(()=>{
   const hook=new EventTarget();window.__THREE_DEVTOOLS__=hook;
   hook.addEventListener('observe',e=>{if(!e.detail.isScene)return;e.detail.onAfterRender=(r,s,c)=>{if(!r.getRenderTarget())window.observed={r,s,c}};});
 });
 await page.goto('http://127.0.0.1:4387/?view=terrain');await page.locator('#graph-loading').waitFor({state:'hidden'});
 await page.waitForTimeout(700);
 const result=await page.evaluate(()=>{
  const {r,s,c}=window.observed;
  const w=r.domElement.width,h=r.domElement.height,water=-.16;
  let land;const nodes=[];
  s.traverse(o=>{if(o.material?.userData?.loadTexture && o.geometry?.index && (!land||o.geometry.attributes.position.count>land.geometry.attributes.position.count))land=o;if(o.userData.nodeId)nodes.push(o);});
  const geo=land.geometry,pos=geo.attributes.position,index=geo.index.array;
  const parent=Int32Array.from({length:pos.count},(_,i)=>i),root=i=>{while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(let i=0;i<index.length;i+=3){
    const ids=[index[i],index[i+1],index[i+2]].filter(v=>pos.getY(v)>water);
    for(const v of ids)parent[root(v)]=root(ids[0]);
  }
  const groupByRoot={},membership={};
  for(const node of nodes){
    const dom=node.userData.nodeId.split('-')[0],p=land.worldToLocal(node.getWorldPosition(node.position.clone()));
    let id=0,min=Infinity;
    for(let j=0;j<pos.count;j++){
      const d=(p.x-pos.getX(j))**2+(p.z-pos.getZ(j))**2;
      if(d<min){min=d;id=j;}
    }
    const rid=root(id);(membership[dom]??={})[rid]=(membership[dom][rid]||0)+1;groupByRoot[rid]=dom;
  }
  const names=['AI','BIZ','PRO','SOC'],bands=Object.fromEntries(names.map(k=>[k,{top:new Float32Array(w).fill(h),bottom:new Float32Array(w).fill(-1)}]));
  const depth=new Float32Array(w*h).fill(Infinity),map=new Uint8Array(w*h);
  const matrix=c.projectionMatrix.clone().multiply(c.matrixWorldInverse).multiply(land.matrixWorld);
  const projected=(v)=>{const p=v.clone().applyMatrix4(matrix);return [(p.x+1)*w/2,(1-p.y)*h/2,p.z];};
  const points=Array.from({length:pos.count},(_,i)=>land.position.clone().fromBufferAttribute(pos,i));
  function triangle(a,b,c,domain){
   const minX=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),maxX=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0]))),minY=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),maxY=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])));
   const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;if(Math.abs(det)<1e-9)return;
   for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
    const rx=x-a[0],ry=y-a[1],u=(rx*ey-ry*ex)/det,v=(dx*ry-dy*rx)/det;
    if(u<0||v<0||u+v>1)continue;
    bands[domain].top[x]=Math.min(bands[domain].top[x],y);bands[domain].bottom[x]=Math.max(bands[domain].bottom[x],y);
    const z=a[2]+(b[2]-a[2])*u+(c[2]-a[2])*v,i=y*w+x;
    if(z<depth[i]){depth[i]=z;map[i]=1+names.indexOf(domain);}
   }
  }
  for(let i=0;i<index.length;i+=3){
   const tri=[index[i],index[i+1],index[i+2]],first=tri.find(v=>pos.getY(v)>water);
   if(first===undefined)continue;const dom=groupByRoot[root(first)];if(!dom)continue;
   const out=[];
   for(let j=0;j<3;j++){
    const a=points[tri[j]],b=points[tri[(j+1)%3]],aq=a.y>water,bq=b.y>water;
    if(aq)out.push(projected(a));
    if(aq!==bq)out.push(projected(a.clone().lerp(b,(water-a.y)/(b.y-a.y))));
   }
   for(let k=1;k<out.length-1;k++)triangle(out[0],out[k],out[k+1],dom);
  }
  const metrics={};
  for(const [far,near] of [['AI','PRO'],['BIZ','SOC']]){
   let shared=0,clear=0,best=0,run=0,maxRun=0;const gaps=[];
   for(let x=0;x<w;x++){
    const a=bands[far].bottom[x],b=bands[near].top[x];if(a<0||b>=h){run=0;continue;}
    shared++;
    let open=0;
    for(let y=Math.ceil(a+1);y<b;y++)if(!map[y*w+x])open++;
    gaps.push(open);best=Math.max(best,open);
    if(open>=3){clear++;maxRun=Math.max(maxRun,++run);}else run=0;
   }
   metrics[far+'-'+near]={overlappingColumns:shared,columnsWithGapAtLeast3px:clear,longestContinuousGapWidth:maxRun,maximumGapHeight:best,medianGapHeight:gaps.sort((a,b)=>a-b)[Math.floor(gaps.length/2)]};
  }
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h);
  const palette=[[230,238,239],[12,156,186],[151,178,49],[212,103,84],[209,150,55]];
  for(let p=0;p<map.length;p++)image.data.set([...palette[map[p]],255],p*4);
  ctx.putImageData(image,0,0);
  const bridge=s.getObjectByName('strait-keystone-bridge');
  function verticalHits(geometry,x,z){
   const pos=geometry.getAttribute('position'),idx=geometry.index; const ys=[];
   for(let j=0;j<(idx?idx.count:pos.count);j+=3){
    const a=idx?idx.getX(j):j,b=idx?idx.getX(j+1):j+1,c=idx?idx.getX(j+2):j+2;
    const ax=pos.getX(a),az=pos.getZ(a),dx=pos.getX(b)-ax,dz=pos.getZ(b)-az,ex=pos.getX(c)-ax,ez=pos.getZ(c)-az,det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-9)continue;
    const u=((x-ax)*ez-(z-az)*ex)/det,v=(dx*(z-az)-dz*(x-ax))/det;
    if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)ys.push(pos.getY(a)*(1-u-v)+pos.getY(b)*u+pos.getY(c)*v);
   }
   return ys.sort((a,b)=>b-a);
  }
  const abutments=[];
  for(const x of [-2.895,2.885])for(const z of [-.17,0,.17]){
   const world=bridge.localToWorld(bridge.position.clone().set(x,0,z));
   const lp=land.worldToLocal(world);
   const terrainY=verticalHits(land.geometry,lp.x,lp.z)[0], masonry=verticalHits(bridge.geometry,x,z);
   abutments.push({x,z,terrainY,deckY:masonry[0],foundationFoot:masonry.at(-1),step:masonry[0]-terrainY});
  }
  return {membership,metrics,abutments,viewport:[w,h],bundle:[...document.scripts].map(i=>i.src).filter(Boolean),png:canvas.toDataURL().split(',')[1]};
 });
 await writeFile(new URL('projected-domains.png',dir),Buffer.from(result.png,'base64'));delete result.png;
 await writeFile(new URL('projected-domains.json',dir),JSON.stringify(result,null,2));console.log(result);
}finally{await browser.close();}
