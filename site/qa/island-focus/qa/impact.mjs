import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const round=process.argv[2];
if(!/^[a-z0-9-]+$/.test(round||'')) throw Error('Expected round name');
const dir=new URL('./'+round+'/',import.meta.url);
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 for(const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',deviceScaleFactor:1});
  await page.addInitScript(()=>{
   const devtools=new EventTarget();window.__THREE_DEVTOOLS__=devtools;
   devtools.addEventListener('observe',({detail:scene})=>{
    if(!scene.isScene)return;
    scene.onAfterRender=(renderer,_scene,camera)=>{
     if(!renderer.getRenderTarget()){
      window.observed={scene,renderer,camera};
      if(window.takeFrame){window.takeFrame(renderer.domElement.toDataURL());window.takeFrame=null;}
     }
    };
   });
  });
  await page.goto(process.env.QA_BASE_URL||'http://127.0.0.1:4387/?view=terrain');
  await page.locator('#graph-loading').waitFor({state:'hidden',timeout:60000});
  await page.waitForTimeout(800);
  await page.screenshot({path:new URL(name+'.jpg',dir).pathname,quality:92,type:'jpeg'});
  const init=await page.evaluate(()=>{
   const {scene,camera,renderer}=window.observed;
   const bridge=scene.getObjectByName('strait-keystone-bridge');
   const impact=scene.getObjectByName('cascade-impact-2'),spray=scene.getObjectByName('cascade-spray-2'), sheet=scene.getObjectByName('mountain-cascade').children[0];
   let surface;scene.traverse(o=>{if(o.material?.uniforms?.uMirror)surface=o;});
   const w=renderer.domElement.width,h=renderer.domElement.height;
   const project=p=>{p.project(camera);return {x:(p.x*.5+.5)*w,y:(.5-p.y*.5)*h}};
   const hit=project(impact.getWorldPosition(impact.position.clone()));
   const geometry=bridge.geometry,pos=geometry.getAttribute('position');
   const xy=Array.from({length:pos.count},(_,i)=>project(bridge.localToWorld(bridge.position.clone().fromBufferAttribute(pos,i))));
   const ringBottom=new Array(w).fill(-1);
   const idx=geometry.index;
   for(let i=0;i<(idx?idx.count:pos.count);i+=3)for(let j=0;j<3;j++){
    const a=xy[idx?idx.getX(i+j):i+j],b=xy[idx?idx.getX(i+(j+1)%3):i+(j+1)%3];
    const l=Math.max(0,Math.ceil(Math.min(a.x,b.x))),r=Math.min(w-1,Math.floor(Math.max(a.x,b.x)));
    for(let x=l;x<=r;x++)if(a.x!==b.x){const y=a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);ringBottom[x]=Math.max(ringBottom[x],y);}
   }
   // Bounds of the portal at sea level, on the bridge plane.
   const waterEnds=[-2.35,2.35].map(x=>project(bridge.localToWorld(bridge.position.clone().set(x,-.16,0))));
   const bottom=x=>waterEnds[0].y+(x-waterEnds[0].x)*(waterEnds[1].y-waterEnds[0].y)/(waterEnds[1].x-waterEnds[0].x);
   const inside=(x,y)=>x>=waterEnds[0].x&&x<=waterEnds[1].x&&ringBottom[x]>=0&&y>ringBottom[x]+.5&&y<bottom(x);
   const uniform=surface.material.uniforms.uMirror, prev=uniform.value,pre=surface.onBeforeRender,post=surface.onAfterRender;
   surface.onBeforeRender=function(...args){pre.call(this,...args);uniform.value=null};
   surface.onAfterRender=function(...args){uniform.value=prev;post.call(this,...args)};
   window.impactQA={sheet,impact,spray,inside,frames:[],restore(){uniform.value=prev;surface.onBeforeRender=pre;surface.onAfterRender=post;for(const o of [sheet,impact,spray])o.visible=true;}};
   const cx=Math.round(hit.x);
   return {size:[w,h],impactCenter:hit,bridgeIntradosY:ringBottom[cx],bridgeWaterY:bottom(cx),centreClearance:hit.y-ringBottom[cx],apertureContainsContact:inside(cx,hit.y),bundle:[...document.scripts].map(x=>x.src).filter(Boolean)};
  });
  // Real application frames, including its refraction pass, with planar
  // reflection disabled in both. The difference isolates physical objects.
  for(const target of ['all','impact','spray','sheet']){
   await page.evaluate(target=>{
    const qa=window.impactQA;
    for(const key of ['sheet','impact','spray'])qa[key].visible=key!==target;
    window.frameReady=new Promise(resolve=>window.takeFrame=resolve);
   },target);
   await page.locator('canvas').dispatchEvent('pointermove',{clientX:582,clientY:455,pointerType:'mouse'});
   await page.evaluate(async()=>{window.impactQA.frames.push(await window.frameReady)});
  }
  const result=await page.evaluate(async()=>{
   const {frames,inside,restore}=window.impactQA;restore();
   const imgs=await Promise.all(frames.map(async src=>{const i=new Image();i.src=src;await i.decode();return i}));
   const canvas=document.createElement('canvas');canvas.width=imgs[0].width;canvas.height=imgs[0].height;
   const {width:w,height:h}=canvas, c=canvas.getContext('2d',{willReadFrequently:true});
   const pixels=imgs.map(im=>{c.clearRect(0,0,w,h);c.drawImage(im,0,0);return c.getImageData(0,0,w,h).data});
   const mask=c.createImageData(w,h),results={};
   for(const [key,index,color] of [['sheet',3,[120,195,255]],['impact',1,[248,195,61]],['spray',2,[238,90,95]]]){
    let total=0,portal=0;const rect=[w,h,-1,-1];
    for(let i=0;i<pixels[0].length;i+=4){
     if(Math.max(...[0,1,2].map(k=>Math.abs(pixels[0][i+k]-pixels[index][i+k])))<5)continue;
     const x=(i/4)%w,y=Math.floor(i/4/w);total++;
     if(!inside(x,y))continue;
     portal++;rect[0]=Math.min(rect[0],x);rect[1]=Math.min(rect[1],y);rect[2]=Math.max(rect[2],x);rect[3]=Math.max(rect[3],y);mask.data.set([...color,255],i);
    }
    results[key]={total,insideAperture:portal,visibleBox:portal?rect:null};
   }
   c.putImageData(mask,0,0);return {results,png:canvas.toDataURL().split(',')[1]};
  });
  await writeFile(new URL(name+'-impact.png',dir),Buffer.from(result.png,'base64'));
  await writeFile(new URL(name+'-impact.json',dir),JSON.stringify({...init,...result.results},null,2));
  console.log(name,JSON.stringify({...init,...result.results}));await page.close();
 }
}finally{await browser.close()}
