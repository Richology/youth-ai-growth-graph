import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const out=new URL('./release/ferry-motion.json',import.meta.url);
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1200,height:850},reducedMotion:'no-preference'});
  await page.addInitScript(()=>{
    const h=new EventTarget();window.__THREE_DEVTOOLS__=h;
    h.addEventListener('observe',e=>{if(e.detail.isScene)e.detail.onAfterRender=(r,s,c)=>{if(!r.getRenderTarget())window.scene=s;};});
  });
  await page.goto('http://127.0.0.1:4387/?view=terrain');await page.locator('#graph-loading').waitFor({state:'hidden'});
  const result=await page.evaluate(async()=>{
    const scene=window.scene,boat=scene.getObjectByName('cedar-ferry');
    const rear=scene.getObjectByName('rear-ferry-landing'),front=scene.getObjectByName('front-ferry-landing');
    let time;scene.traverse(m=>{if(m.material?.uniforms?.uMirror)time=m.material.uniforms.uTime;});
    const corners=o=>{
      o.geometry.computeBoundingBox();const b=o.geometry.boundingBox, out=[];
      for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
        out.push(o.parent.worldToLocal(o.localToWorld(o.position.clone().set(x,y,z))));
      }
      return out;
    };
    const r=Math.max(...corners(rear).map(v=>v.z)),f=Math.min(...corners(front).map(v=>v.z)),samples=[];
    for(const t of [0,Math.PI/(2*.19),Math.PI/.19,Math.PI*1.5/.19]){
      time.value=t;
      for(let k=0;k<4;k++)await new Promise(requestAnimationFrame);
      const cs=corners(boat),zz=cs.map(v=>v.z),yy=cs.map(v=>v.y);
      samples.push({time:time.value,boatZ:boat.position.z,boatY:boat.position.y,rearClearance:Math.min(...zz)-r,frontClearance:f-Math.max(...zz),hullBoundsY:[Math.min(...yy),Math.max(...yy)]});
    }
    return {scripts:[...document.scripts].map(a=>a.src).filter(Boolean),waterY:-.16,rearTip:r,frontTip:f,samples};
  });
  console.log(result.samples);await writeFile(out,JSON.stringify(result,null,2));
}finally{await browser.close();}
