import {chromium} from '@playwright/test';
import {readFile, writeFile,mkdir} from 'node:fs/promises';
const round=process.argv[2] || 'final',out=new URL(round+'/',import.meta.url);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1.25,reducedMotion:'reduce'});
  await page.route('**/__qa-three/three.core.js',async r=>r.fulfill({contentType:'text/javascript',body:await readFile(new URL('../../../node_modules/three/build/three.core.js',import.meta.url))}));
  await page.addInitScript(()=>{
    const h=new EventTarget();window.__THREE_DEVTOOLS__=h;
    h.addEventListener('observe',({detail:s})=>{if(s.isScene)s.onAfterRender=(r,_,c)=>{if(!r.getRenderTarget())window.sc={r,s,c};};});
  });
  await page.goto('http://127.0.0.1:4387/?view=terrain');await page.locator('#graph-loading').waitFor({state:'hidden'});await page.waitForTimeout(400);
  await page.mouse.move(810,480);await page.mouse.down();await page.mouse.move(1221,475,{steps:15});await page.mouse.up();await page.waitForTimeout(1500);
  async function frame(){
    return page.evaluate(async()=>{
      const lib=await import('/__qa-three/three.core.js');window.lib=lib;
      const {r,s,c}=window.sc,rect=r.domElement.getBoundingClientRect(), data={};
      s.traverse(o=>{if(!o.name||!/rope|cable|gondola|station|cabin|carriage|tramway|haul|haulage/i.test(o.name))return;
        const bounds=new lib.Box3().setFromObject(o,true);if(bounds.isEmpty())return;
        const center=bounds.getCenter(o.position.clone()),p=center.clone().project(c);
        data[o.name]={kind:o.type,children:o.children.map(a=>a.name),centre:[rect.left+(p.x*.5+.5)*rect.width,rect.top+(.5-.5*p.y)*rect.height],bbox:[bounds.min.toArray(),bounds.max.toArray()]};
      });
      return {bundle:[...document.scripts].map(o=>o.src).filter(Boolean),data};
    });
  }
  const west=await frame();console.log(Object.keys(west.data));await writeFile(new URL('west.json',out),JSON.stringify(west,null,2));
  await page.screenshot({path:new URL('west-panorama.jpg',out).pathname,type:'jpeg',quality:95});
  const car=Object.keys(west.data).find(n=>/cabin|gondola|carriage|cable-car/i.test(n)) || Object.keys(west.data)[0];
  if(!car)throw Error('No labelled ropeway objects');
  await page.mouse.move(...west.data[car].centre);await page.mouse.wheel(0,-885);await page.waitForTimeout(1300);
  await page.screenshot({path:new URL('west-detail.jpg',out).pathname,type:'jpeg',quality:95});
  await writeFile(new URL('west-detail.json',out),JSON.stringify(await frame(),null,2));
}finally{await browser.close();}
