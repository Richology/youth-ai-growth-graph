import {chromium} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const output=new URL('./'+process.argv[2]+'/timing.json',import.meta.url);
const browser=await chromium.launch({executablePath:process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined,args:['--enable-unsafe-swiftshader']});
const samples=[];
try {
  for(const [width,height,isMobile] of [[1440,900,false],[390,844,true],[1024,768,false]]) {
    const p=await browser.newPage({viewport:{width,height},hasTouch:isMobile,isMobile,deviceScaleFactor:1});
    const failedRequests=[];p.on('requestfailed',r=>failedRequests.push([r.url(),r.failure()?.errorText]));
    await p.addInitScript(()=>{
      const observer=new MutationObserver(()=>{const status=document.getElementById('graph-loading');if(status?.hidden){window.__qaReady=performance.now();observer.disconnect();}});
      observer.observe(document,{attributes:true,subtree:true,attributeFilter:['hidden']});
    });
    await p.goto(process.env.QA_BASE_URL || 'http://127.0.0.1:4387/');
    await p.locator('#graph-loading').waitFor({state:'hidden',timeout:90000});
    await p.waitForTimeout(700);
    const timing=await p.evaluate(async()=>{
      const canvas=document.querySelector('#graph-canvas'),gl=canvas.getContext('webgl2');
      const debug=gl?.getExtension('WEBGL_debug_renderer_info');
      const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'unreported';
      const stamps=[];
      await new Promise(resolve=>{const step=t=>{stamps.push(t);if(stamps.length===41)resolve();else requestAnimationFrame(step);};requestAnimationFrame(step);});
      const dt=stamps.slice(1).map((t,i)=>t-stamps[i]).sort((a,b)=>a-b);
      const navigation=performance.getEntriesByType('navigation')[0];
      return {gpu,navigationToDisplayedMs:Math.round(window.__qaReady),domContentLoadedMs:Math.round(navigation.domContentLoadedEventEnd),sampledFrameCallbacks:40,frameTimeMedianMs:+dt[19].toFixed(1),frameTimeP95Ms:+dt[37].toFixed(1),resourceEntries:performance.getEntriesByType('resource').length, modelAssets:performance.getEntriesByType('resource').filter(r=>r.name.includes('/assets/')||r.name.includes('/textures/')).map(r=>({name:r.name.split('/').at(-1),bytes:r.encodedBodySize}))};
    });
    samples.push({width,height,isMobile,...timing,failedRequests});await p.close();
  }
  await writeFile(output,JSON.stringify({browser:browser.version(),samples},null,2));
} finally {await browser.close();}
