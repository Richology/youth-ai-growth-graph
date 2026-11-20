import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const [round,base='http://127.0.0.1:4387/']=process.argv.slice(2);
if(!round||!/^[a-z0-9-]+$/.test(round))throw Error('Supply a round');
const out=new URL('./'+round+'/',import.meta.url);
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    const hook=new EventTarget();window.__THREE_DEVTOOLS__=hook;
    hook.addEventListener('observe',event=>{
      if(event.detail.isScene){window.__qaScene=event.detail;event.detail.onAfterRender=(r,s,c)=>{if(!r.getRenderTarget()){window.__qaRenderer=r;window.__qaCamera=c;}};}
    });
  });
  await page.goto(base,{timeout:80000});
  await page.locator('#graph-loading').waitFor({state:'hidden',timeout:60000});await page.waitForTimeout(1200);
  const results={scripts:await page.locator('script[src]').evaluateAll(xs=>xs.map(x=>x.src))};
  for(const [angle,dx] of [['front',0],['quarter',150]]){
    if(dx){await page.mouse.move(800,455);await page.mouse.down();await page.mouse.move(800+dx,455,{steps:8});await page.mouse.up();await page.waitForTimeout(800);}
    const diagnostic=await page.evaluate(async()=>{
      const scene=window.__qaScene,renderer=window.__qaRenderer,camera=window.__qaCamera;
      let surface;scene.traverse(o=>{if(o.material?.uniforms?.uMirror)surface=o});
      if(!surface)throw Error('Planar reflection sampler not found');
      const sampler=surface.material.uniforms.uMirror,mirror=sampler.value;
      function render(){renderer.render(scene,camera);return renderer.domElement.toDataURL();}
      const A=render();let B;
      try{sampler.value=null;B=render();}finally{sampler.value=mirror;render();}
      const toImage=async encoded=>{const image=new Image();image.src=encoded;await image.decode();return image;};
      const [a,b]=await Promise.all([toImage(A),toImage(B)]);
      const canvas=document.createElement('canvas');canvas.width=a.width;canvas.height=a.height;
      const ctx=canvas.getContext('2d');
      function pixels(im){ctx.clearRect(0,0,a.width,a.height);ctx.drawImage(im,0,0);return ctx.getImageData(0,0,a.width,a.height).data;}
      const ap=pixels(a),bp=pixels(b),diff=ctx.createImageData(a.width,a.height);
      let hits=0,sum=0,max=0;const bounds=[a.width,a.height,0,0];
      for(let i=0;i<ap.length;i+=4){
        const d=Math.max(...[0,1,2].map(k=>Math.abs(ap[i+k]-bp[i+k])));
        if(d>=3){
          const x=i/4%a.width,y=Math.floor(i/4/a.width);bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],y);
          hits++;sum+=d;max=Math.max(max,d);
        }
        diff.data.set([Math.min(255,d*4),Math.min(255,d*2),Math.min(255,d),255],i);
      }
      ctx.putImageData(diff,0,0);
      return {width:a.width,height:a.height,reflectedPixelsDeltaAtLeast3:hits,averageMaxChannelChange:hits?sum/hits:0,maximum:max,bounds,deltaPng:canvas.toDataURL().split(',')[1]};
    });
    await writeFile(new URL('reflection-'+angle+'.png',out),Buffer.from(diagnostic.deltaPng,'base64'));delete diagnostic.deltaPng;results[angle]=diagnostic;
  }
  await writeFile(new URL('reflection.json',out),JSON.stringify(results,null,2));console.log(results);
}finally{await browser.close();}
