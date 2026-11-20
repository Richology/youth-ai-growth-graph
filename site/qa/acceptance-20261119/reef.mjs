import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const dir=new URL('./'+process.argv[2]+'/',import.meta.url);
const browser=await chromium.launch({executablePath:process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined,args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  // Read the reef's projected bounds via the standard Three.js inspection hook.
  // All camera changes use regular mouse input. Screenshots contain the original scene.
  await page.addInitScript(()=>{
    const hook=new EventTarget();window.__THREE_DEVTOOLS__=hook;
    hook.addEventListener('observe',e=>{if(e.detail.isScene){
      const scene=e.detail;window.__qaScene=scene;
      scene.onAfterRender=(_r,_s,c)=>{window.__qaCamera=c;};
    }});
    window.__qaReefBounds=()=>{
      const mesh=window.__qaScene.getObjectByName('tide-cut-reef-arch');
      const p=mesh.geometry.attributes.position,b=document.querySelector('canvas').getBoundingClientRect();
      const xs=[],ys=[];
      for(let i=0;i<p.count;i++){const v=mesh.position.clone().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).project(window.__qaCamera);xs.push((v.x*.5+.5)*b.width+b.x);ys.push((.5-v.y*.5)*b.height+b.y);}
      const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
      return {x:(left+right)/2,y:(top+bottom)/2,left,right,top,bottom};
    };
  });
  const frames=[];
  for(const [name,dx,dy] of [['reef-side',-110,-55],['reef-front',0,-55],['reef-quarter',-195,-55]]){
    await page.goto(process.env.QA_BASE_URL || 'http://127.0.0.1:4387/');
    await page.locator('#graph-loading').waitFor({state:'hidden'});await page.mouse.move(780,500);await page.mouse.down();await page.mouse.move(780+dx,500+dy,{steps:10});await page.mouse.up();await page.waitForTimeout(850);
    const before=await page.evaluate(()=>window.__qaReefBounds());
    await page.mouse.move(before.x,before.y);await page.mouse.wheel(0,-700);await page.waitForTimeout(1500);
    const after=await page.evaluate(()=>window.__qaReefBounds());
    await page.screenshot({path:new URL(name+'.jpg',dir).pathname,type:'jpeg',quality:90});
    const clip={x:Math.max(0,Math.floor(after.left-40)),y:Math.max(0,Math.floor(after.top-35)),width:Math.ceil(after.right-after.left+80),height:Math.ceil(after.bottom-after.top+70)};
    await page.screenshot({path:new URL(name+'-crop.jpg',dir).pathname,type:'jpeg',quality:93,clip});
    frames.push({name,drag:[dx,dy],before,after,clip});
  }
  await writeFile(new URL('reef-angles.json',dir),JSON.stringify(frames,null,2));
} finally {await browser.close();}
