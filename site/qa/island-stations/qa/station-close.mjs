import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const out=new URL('./final/',import.meta.url);
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:2,reducedMotion:'reduce'});
 await page.addInitScript(()=>{const h=new EventTarget();window.__THREE_DEVTOOLS__=h;h.addEventListener('observe',({detail:s})=>{if(s.isScene)s.onAfterRender=(r,_,c)=>{if(!r.getRenderTarget())window.sc={r,s,c};};});});
 const records={};
 for(const [view,dx,dy] of [['west-winch',405,-52],['station-front',235,-39]]){
  await page.goto('http://127.0.0.1:4387/?view=terrain');await page.locator('#graph-loading').waitFor({state:'hidden'});await page.waitForTimeout(400);
  await page.mouse.move(780,520);await page.mouse.down();await page.mouse.move(780+dx,520+dy,{steps:16});await page.mouse.up();await page.waitForTimeout(400);
  const project=()=>page.evaluate(()=>{
    const {r,s,c}=window.sc,group=s.getObjectByName('western-ropeway'),rect=r.domElement.getBoundingClientRect(),winch=s.getObjectByName('ai-ropeway-station');
    function toScreen(x,y,z){const v=group.localToWorld(group.position.clone().set(x,y,z)).project(c);return [rect.x+(v.x+1)*rect.width/2,rect.y+(1-v.y)*rect.height/2];}
    const targets={centre:toScreen(-7.8,2.2,-2.48),drum:toScreen(-8.27,2.36,-2.48),lamp:toScreen(-7.29,2.44,-2.76),bench:toScreen(-7.35,1.925,-2.72)};
    const xyz=winch.geometry.attributes.position,visible=[];for(let i=0;i<xyz.count;i++){if(xyz.getY(i)<1.3)continue;visible.push(toScreen(xyz.getX(i),xyz.getY(i),xyz.getZ(i)));}
    return {targets,extent:[Math.min(...visible.map(p=>p[0])),Math.min(...visible.map(p=>p[1])),Math.max(...visible.map(p=>p[0])),Math.max(...visible.map(p=>p[1]))],bundle:[...document.scripts].map(x=>x.src).filter(Boolean)};
  });
  const pre=await project();await page.mouse.move(...pre.targets.centre);await page.mouse.wheel(0,-1680);await page.waitForTimeout(750);
  const after=await project(),bb=after.extent,margin=25,clip={x:Math.max(0,Math.floor(bb[0]-margin)),y:Math.max(0,Math.floor(bb[1]-margin)),width:Math.ceil(bb[2]-bb[0]+margin*2),height:Math.ceil(bb[3]-bb[1]+margin*2)};
  await page.screenshot({path:new URL(view+'-detail.jpg',out).pathname,clip,type:'jpeg',quality:97});
  records[view]={pre,after,clip,drag:[dx,dy],wheel:-1680,deviceScaleFactor:2};
 }
 await writeFile(new URL('station-detail-camera.json',out),JSON.stringify(records,null,2));
}finally{await browser.close();}
