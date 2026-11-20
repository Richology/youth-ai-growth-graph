import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const [round='baseline',base='http://127.0.0.1:4387/']=process.argv.slice(2);
if(!/^[a-z0-9-]+$/.test(round))throw Error('Bad round');
const out=new URL('./'+round+'/',import.meta.url);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
const report={url:base,round,browser:browser.version(),errors:[]};
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.addInitScript(()=>{
    const hook=new EventTarget();window.__THREE_DEVTOOLS__=hook;
    hook.addEventListener('observe',e=>{if(e.detail.isScene)window.__qaScene=e.detail;});
  });
  await page.goto(base,{timeout:85000,waitUntil:'domcontentloaded'});
  await page.locator('#graph-loading').waitFor({state:'hidden',timeout:85000});
  await page.waitForTimeout(1250);
  const snap=name=>page.screenshot({path:new URL(name+'.jpg',out).pathname,type:'jpeg',quality:92});
  await snap('default');
  for(const src of await page.locator('script[src]').evaluateAll(xs=>xs.map(x=>x.src))){
    const res=await page.request.get(src);
    report.bundle=[src,createHash('sha256').update(await res.body()).digest('hex')];
  }
  const got=await page.evaluate(()=>{
    const scene=window.__qaScene;
    let terrain,locations=[];
    scene.traverse(o=>{
      if(o.userData.nodeId)locations.push({id:o.userData.nodeId,x:o.position.x,z:o.position.z});
      if(o.isMesh&&o.geometry?.attributes.position.count===51520&&o.material?.userData?.loadTexture)terrain=o;
    });
    if(!terrain){const options=[];scene.traverse(o=>{if(o.material?.userData?.loadTexture&&o.geometry.index)options.push(o);});terrain=options.sort((a,b)=>b.geometry.attributes.position.count-a.geometry.attributes.position.count)[0];}
    if(!terrain)throw Error('Terrain mesh missing');
    const vertices=terrain.geometry.attributes.position,index=terrain.geometry.index.array;
    const sx=-10.5,sz=-8.6,step=.055,w=383,h=314;
    const above=new Uint8Array(w*h),level=-.16;
    for(let i=0;i<index.length;i+=3) {
      const ids=[index[i],index[i+1],index[i+2]];
      const [x0,x1,x2]=ids.map(n=>vertices.getX(n)),[z0,z1,z2]=ids.map(n=>vertices.getZ(n)),[y0,y1,y2]=ids.map(n=>vertices.getY(n));
      if(Math.max(y0,y1,y2)<level)continue;
      const det=(z1-z2)*(x0-x2)+(x2-x1)*(z0-z2);if(Math.abs(det)<1e-8)continue;
      for(let j=Math.max(0,Math.ceil((Math.min(z0,z1,z2)-sz)/step));j<=Math.min(h-1,Math.floor((Math.max(z0,z1,z2)-sz)/step));j++){
        for(let k=Math.max(0,Math.ceil((Math.min(x0,x1,x2)-sx)/step));k<=Math.min(w-1,Math.floor((Math.max(x0,x1,x2)-sx)/step));k++){
          const x=sx+k*step,z=sz+j*step;
          const a=((z1-z2)*(x-x2)+(x2-x1)*(z-z2))/det,b=((z2-z0)*(x-x2)+(x0-x2)*(z-z2))/det,c=1-a-b;
          if(Math.min(a,b,c)>=-1e-6 && a*y0+b*y1+c*y2>=level)above[j*w+k]=1;
        }
      }
    }
    const groups=new Int32Array(w*h),sizes=[0],queue=new Int32Array(w*h);
    for(let i=0;i<above.length;i++)if(above[i]&&!groups[i]){
      let head=0,tail=1;
      const id=sizes.length;queue[0]=i;groups[i]=id;
      while(head<tail){
        const p=queue[head++],px=p%w;
        for(const q of [px>0?p-1:-1,px<w-1?p+1:-1,p-w,p+w])if(q>=0&&q<w*h&&above[q]&&!groups[q]){groups[q]=id;queue[tail++]=q;}
      }
      sizes.push(tail);
    }
    const membership={};
    for(const node of locations){
      const domain=node.id.split('-')[0], cell=groups[Math.round((node.z-sz)/step)*w+Math.round((node.x-sx)/step)];
      membership[domain]??={};membership[domain][cell]=(membership[domain][cell]??0)+1;
    }
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d'),img=c.createImageData(w,h);
    for(let i=0;i<groups.length;i++){
      const g=groups[i],hue=((g*99)%360)/360;let rgb=[24,94,112];
      if(g){rgb=[0,2,4].map(k=>{const n=(k+hue*6)%6;return Math.round((.86-.45*Math.max(0,Math.min(n,4-n,1)))*255);});}
      img.data.set([...rgb,255],i*4);
    }
    c.putImageData(img,0,0);
    return {membership,locations:locations.length,major:sizes.map((n,id)=>({id,area:+(n*step*step).toFixed(2)})).filter(x=>x.area>3),meshVertices:vertices.count,level,step,png:canvas.toDataURL().split(',')[1]};
  });
  await writeFile(new URL('terrain-components.png',out),Buffer.from(got.png,'base64'));delete got.png;report.topology=got;
  await page.mouse.move(890,430);await page.mouse.down();await page.mouse.move(890,760,{steps:12});await page.mouse.up();await page.waitForTimeout(1200);await snap('overhead');
  await page.mouse.move(480,430);await page.mouse.down();await page.mouse.move(1265,225,{steps:16});await page.mouse.up();await page.waitForTimeout(1100);await snap('back');
  console.log(JSON.stringify(report));
} finally {await writeFile(new URL('inspection.json',out),JSON.stringify(report,null,2));await browser.close();}
