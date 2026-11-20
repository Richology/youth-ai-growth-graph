import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const [round,dragText='350',zoomText='-1320',tiltText='-5']=process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(round || '')) throw Error('Supply round name');
const out=new URL(round+'/',import.meta.url), drag=Number(dragText), zoom=Number(zoomText);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1.25,reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    const hook=new EventTarget();window.__THREE_DEVTOOLS__=hook;
    hook.addEventListener('observe',e=>{if(e.detail.isScene)e.detail.onAfterRender=(r,s,c)=>{if(!r.getRenderTarget())window.sceneProbe={r,s,c};};});
  });
  await page.goto(process.env.QA_BASE_URL || 'http://127.0.0.1:4387/?view=terrain');
  await page.locator('#graph-loading').waitFor({state:'hidden'});
  await page.waitForTimeout(600);
  await page.mouse.move(900,510);await page.mouse.down();await page.mouse.move(900+drag,510+Number(tiltText),{steps:18});await page.mouse.up();
  await page.waitForTimeout(400);
  async function geometry() {
    return page.evaluate(()=>{
      const {r,s,c}=window.sceneProbe, rect=r.domElement.getBoundingClientRect(), meshes=[];
      let ground;
      s.traverse(o=>{if(o.material?.userData?.loadTexture&&o.geometry?.index&&(!ground||o.geometry.attributes.position.count>ground.geometry.attributes.position.count))ground=o;});
      function heightAt(x,z,g=ground.geometry) {
        const p=g.attributes.position, idx=g.index?.array,n=idx?idx.length:p.count;
        let ymax=-Infinity;
        for(let k=0;k<n;k+=3){
          const a=idx?idx[k]:k,b=idx?idx[k+1]:k+1,d=idx?idx[k+2]:k+2,x0=p.getX(a),z0=p.getZ(a),x1=p.getX(b),z1=p.getZ(b),x2=p.getX(d),z2=p.getZ(d);
          if(x<Math.min(x0,x1,x2)||x>Math.max(x0,x1,x2)||z<Math.min(z0,z1,z2)||z>Math.max(z0,z1,z2))continue;
          const det=(z1-z2)*(x0-x2)+(x2-x1)*(z0-z2);
          if(!det)continue;
          const u=((z1-z2)*(x-x2)+(x2-x1)*(z-z2))/det,v=((z2-z0)*(x-x2)+(x0-x2)*(z-z2))/det,w=1-u-v;
          if(Math.min(u,v,w)>=-1e-6)ymax=Math.max(ymax,p.getY(a)*u+p.getY(b)*v+p.getY(d)*w);
        }
        return Number.isFinite(ymax)?ymax:null;
      }
      s.traverse(o=>{
        if(!o.isMesh||!/ferry|wharf|dock|landing|shore-pier|rowboat|skiff/i.test(o.name)||/inverted|node|boatwright/i.test(o.name))return;
        const p=o.geometry.attributes.position, screen=[Infinity,Infinity,-Infinity,-Infinity], bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
        const probes=[];
        for(let i=0;i<p.count;i++){
          const world=o.localToWorld(o.position.clone().fromBufferAttribute(p,i)), proj=world.clone().project(c);
          const xx=(proj.x*.5+.5)*rect.width+rect.left, yy=(.5-proj.y*.5)*rect.height+rect.top;
          screen[0]=Math.min(screen[0],xx);screen[1]=Math.min(screen[1],yy);screen[2]=Math.max(screen[2],xx);screen[3]=Math.max(screen[3],yy);
          const q=ground.worldToLocal(world), xyz=q.toArray();
          for(let a=0;a<3;a++){bounds[a]=Math.min(bounds[a],xyz[a]);bounds[a+3]=Math.max(bounds[a+3],xyz[a]);}
          if(i%Math.max(1,Math.floor(p.count/64))===0){const y=heightAt(q.x,q.z);if(y!==null)probes.push({x:q.x,y:q.y,z:q.z,ground:y});}
        }
        const gaps=probes.map(v=>v.y-v.ground), elevations=probes.map(v=>v.ground);
        const bankSamples=[];
        if(o.name.endsWith('-landing')){
          const shorelineZ=o.name.startsWith('rear')?bounds[2]+.035:bounds[5]-.035;
          const cx=(bounds[0]+bounds[3])/2;
          for(const dx of [-.16,0,.16]){
            const x=cx+dx,z=shorelineZ,bank=heightAt(x,z);
            const local=o.worldToLocal(ground.localToWorld(ground.position.clone().set(x,0,z)));
            const surface=heightAt(local.x,local.z,o.geometry);
            bankSamples.push({x,z,bank,deckTop:surface,step:surface==null||bank==null?null:surface-bank});
          }
        }
        meshes.push({name:o.name,screen,bounds,bankSamples,terrainRange:[Math.min(...elevations),Math.max(...elevations)],geometryToGroundRange:[Math.min(...gaps),Math.max(...gaps)]});
      });
      return {meshes,scripts:[...document.scripts].map(el=>el.src).filter(Boolean),viewport:[innerWidth,innerHeight]};
    });
  }
  const panorama=await geometry();
  await page.screenshot({path:new URL('side-panorama.jpg',out).pathname,quality:94,type:'jpeg'});
  const watercraft=panorama.meshes.find(m=>m.name==='cedar-ferry'||/boat|skiff|dinghy/i.test(m.name)), destinations=watercraft?[watercraft]:panorama.meshes;
  if(!destinations.length) throw Error('No ferry meshes found');
  const focus=destinations.reduce((a,m)=>[a[0]+(m.screen[0]+m.screen[2])/2/destinations.length,a[1]+(m.screen[1]+m.screen[3])/2/destinations.length],[0,0]);
  await page.mouse.move(...focus);await page.mouse.wheel(0,zoom);await page.waitForTimeout(400);
  await page.screenshot({path:new URL('side-detail.jpg',out).pathname,quality:94,type:'jpeg'});
  const detail=await geometry();
  await writeFile(new URL('side.json',out),JSON.stringify({drag,zoom,focus,panorama,detail},null,2));
  console.log(panorama.meshes.map(x=>[x.name,x.screen]));
} finally {await browser.close();}
