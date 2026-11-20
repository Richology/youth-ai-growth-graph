import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const round=process.argv[2];
if(!/^[a-z0-9-]+$/.test(round||'')) throw Error('Expected round name');
const dir=new URL('./'+round+'/',import.meta.url);
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 for(const [name,width,height] of [['detail',1600,1000]]){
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
  await page.mouse.move(900,510);await page.mouse.down();await page.mouse.move(528,505,{steps:18});await page.mouse.up();await page.waitForTimeout(300);await page.mouse.move(949.93,721.49);await page.mouse.wheel(0,-1170);await page.waitForTimeout(800);
  await page.screenshot({path:new URL(name+'.jpg',dir).pathname,quality:92,type:'jpeg'});
  const init=await page.evaluate(()=>{
   const {scene,camera,renderer}=window.observed;
   
   const impact=scene.getObjectByName('cascade-impact-2'),spray=scene.getObjectByName('cascade-spray-2'), sheet=scene.getObjectByName('mountain-cascade').children[0];
   let surface;scene.traverse(o=>{if(o.material?.uniforms?.uMirror)surface=o;});
   const w=renderer.domElement.width,h=renderer.domElement.height;
   const project=p=>{p.project(camera);return {x:(p.x*.5+.5)*w,y:(.5-p.y*.5)*h}};
   const hit=project(impact.getWorldPosition(impact.position.clone()));
   const inside=(x,y)=>Math.hypot(x-hit.x,(y-hit.y)*.95)<18;
   const approach=scene.getObjectByName('commercial-ferry-approach'),a=approach.geometry.attributes.position;
   const pts=[];for(let i=0;i<a.count;i++)pts.push([a.getX(i),a.getY(i),a.getZ(i)]);
   const minZ=Math.min(...pts.map(p=>p[2])),pair=pts.filter(p=>p[2]<minZ+.021);
   const endWidth=Math.max(...pair.map(p=>p[0]))-Math.min(...pair.map(p=>p[0]));
   const uniform=surface.material.uniforms.uMirror, prev=uniform.value,pre=surface.onBeforeRender,post=surface.onAfterRender;
   surface.onBeforeRender=function(...args){pre.call(this,...args);uniform.value=null};
   surface.onAfterRender=function(...args){uniform.value=prev;post.call(this,...args)};
   window.impactQA={sheet,impact,spray,inside,frames:[],restore(){uniform.value=prev;surface.onBeforeRender=pre;surface.onAfterRender=post;for(const o of [sheet,impact,spray])o.visible=true;}};
   window.contact=hit;
   return {size:[w,h],impactCenter:hit,endWidth,bundle:[...document.scripts].map(x=>x.src).filter(Boolean)};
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
   const mask=c.createImageData(w,h),results={};const rows=new Map(),upperRows=new Map(),brightFoamX=[];
   for(const [key,index,color] of [['sheet',3,[120,195,255]],['impact',1,[248,195,61]],['spray',2,[238,90,95]]]){
    let total=0,portal=0;const rect=[w,h,-1,-1];
    for(let i=0;i<pixels[0].length;i+=4){
     if(Math.max(...[0,1,2].map(k=>Math.abs(pixels[0][i+k]-pixels[index][i+k])))<5)continue;
     const x=(i/4)%w,y=Math.floor(i/4/w);total++;
     if(key==='sheet' && Math.abs(x-window.contact.x)<96 && y>window.contact.y-102 && y<window.contact.y-18){
        const row=rows.get(y)||[];row.push(x);rows.set(y,row);
        mask.data.set([120,195,255,255],i);
     }
     if(key==='sheet' && Math.abs(x-window.contact.x)<180 && y>window.contact.y-250 && y<window.contact.y-152){
       const row=upperRows.get(y)||[];row.push(x);upperRows.set(y,row);mask.data.set([139,233,194,255],i);
     }
     if(key==='impact' && Math.abs(x-window.contact.x)<175 && Math.abs(y-window.contact.y)<75){
       const luminanceGain=[.2126,.7152,.0722].reduce((sum,weight,k)=>sum+weight*(pixels[0][i+k]-pixels[index][i+k]),0);
       if(luminanceGain>=12){brightFoamX.push(x);mask.data.set([248,195,61,255],i);}
     }
     if(!inside(x,y))continue;
     portal++;rect[0]=Math.min(rect[0],x);rect[1]=Math.min(rect[1],y);rect[2]=Math.max(rect[2],x);rect[3]=Math.max(rect[3],y);mask.data.set([...color,255],i);
    }
    results[key]={total,withinContactRegion:portal,visibleBox:portal?rect:null};
   }
   function measure(input){
   const bands=[...input].map(([y,xs])=>({y,xs:xs.length,mid:xs.reduce((a,b)=>a+b,0)/xs.length,extent:xs.at(-1)-xs[0]+1})).filter(r=>r.xs>=3).sort((a,b)=>a.y-b.y);
   const n=bands.length,my=bands.reduce((a,b)=>a+b.y,0)/n,mx=bands.reduce((a,b)=>a+b.mid,0)/n;
   const slope=bands.reduce((a,b)=>a+(b.y-my)*(b.mid-mx),0)/bands.reduce((a,b)=>a+(b.y-my)**2,0);
   return {testedRows:n,medianVisiblePixels:bands.map(r=>r.xs).sort((a,b)=>a-b)[Math.floor(n/2)],medianExtent:bands.map(r=>r.extent).sort((a,b)=>a-b)[Math.floor(n/2)],angleFromVerticalDegrees:Math.atan(Math.abs(slope))*180/Math.PI,bands};
   }
   results.lowerCurtain=measure(rows);results.upperCurtain=measure(upperRows);
   brightFoamX.sort((a,b)=>a-b);
   results.brightFoam={pixels:brightFoamX.length,central90PctWidth:brightFoamX[Math.floor(brightFoamX.length*.95)]-brightFoamX[Math.floor(brightFoamX.length*.05)]+1};
   c.putImageData(mask,0,0);return {results,png:canvas.toDataURL().split(',')[1]};
  });
  await writeFile(new URL(name+'-width.png',dir),Buffer.from(result.png,'base64'));
  await writeFile(new URL(name+'-width.json',dir),JSON.stringify({...init,...result.results},null,2));
  console.log(name,JSON.stringify({...init,...result.results}));await page.close();
 }
}finally{await browser.close()}
