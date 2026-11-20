import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
const output=new URL(process.argv[2] || './',import.meta.url);
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1.5,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>{
    const hook=new EventTarget();window.__THREE_DEVTOOLS__=hook;
    hook.addEventListener('observe',e=>{
      if(!e.detail.isScene)return;
      const scene=e.detail;
      scene.onAfterRender=(renderer,_scene,camera)=>{
        if(renderer.getRenderTarget()===null){window.inspected={camera,scene};}
      };
    });
  });
  await page.goto('http://127.0.0.1:4387/?view=terrain');
  await page.locator('#graph-loading').waitFor({state:'hidden'});
  await page.waitForFunction(()=>window.inspected?.camera);
  await page.waitForTimeout(750);
  const capture=async file=>await page.screenshot({path:new URL(file+'.jpg',output).pathname,type:'jpeg',quality:96});
  await capture('homepage');
  const positions={};
  for(const [key,xyz] of Object.entries({pine:[-5.35,7.23,-4.6],rock:[3.5,3.30,-3.52],bridge:[.15,2.04,3.6]})){
    await page.locator('#reset-view').click();
    await page.waitForTimeout(250);
    const project=()=>page.evaluate(({xyz,key})=>{
      const {camera,scene}=window.inspected;
      const bridge=scene.getObjectByName('strait-keystone-bridge');
      const pine=scene.getObjectByName('windswept-summit-pine');
      const world=bridge.parent.parent;
      const p=world.position.clone().fromArray(xyz);
      if(key==='bridge'){bridge.geometry.computeBoundingBox();p.set(.15,bridge.geometry.boundingBox.max.y-.70,bridge.position.z);}
      if(xyz[1]>6)p.copy(pine.parent.position).add(p.clone().set(-.46,1.3,0));
      p.applyMatrix4(world.matrixWorld).project(camera);
      const b=document.querySelector('canvas').getBoundingClientRect();
      return {x:(p.x+1)*b.width*.5+b.x,y:(1-p.y)*b.height*.5+b.y};
    },{xyz,key});
    const target=await project();
    await page.mouse.move(target.x,target.y);await page.mouse.wheel(0,-1310);
    await page.waitForTimeout(500);
    const center=await project();positions[key]={target,center};
    await capture(key);
  }
  await writeFile(new URL('capture.json',output),JSON.stringify({viewport:[1600,1000],deviceScaleFactor:1.5,positions,errors},null,2));
  if(errors.length)throw Error(errors.join('\n'));
} finally {await browser.close();}
