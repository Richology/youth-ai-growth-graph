import {chromium,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
const [round,base='http://127.0.0.1:4387/']=process.argv.slice(2);
if(!round||!/^[a-z0-9-]+$/.test(round))throw Error('Supply round');
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 await page.goto(base);await page.locator('#graph-loading').waitFor({state:'hidden'});
 const labels=()=>page.locator('.domain-label').evaluateAll(xs=>xs.map(x=>[x.getBoundingClientRect().x,x.getBoundingClientRect().y]));
 const distance=(a,b)=>Math.max(...a.map(([x,y],i)=>Math.hypot(x-b[i][0],y-b[i][1])));
 async function settle(){
   let prior=await labels(),quiet=0;
   for(let i=0;i<100;i++){
     await page.waitForTimeout(80);const next=await labels();quiet=distance(prior,next)<.15?quiet+1:0;
     if(quiet>=5)return next;prior=next;
   }
   throw Error('Camera did not settle in 8 s');
 }
 const before=await settle();
 await page.mouse.move(950,520);await page.mouse.down();await page.mouse.move(1020,525,{steps:6});await page.mouse.up();await settle();
 await page.mouse.wheel(0,-580);const zoom=await settle();
 await page.locator('[data-view-button=star]').click();await settle();
 await page.locator('[data-view-button=terrain]').click();const restored=await settle();
 await page.locator('#reset-view').click();const reset=await settle();
 const result={scripts:await page.locator('script[src]').evaluateAll(xs=>xs.map(x=>x.src)),before,zoom,restored,reset,restoreError:distance(zoom,restored),resetError:distance(before,reset)};
 await writeFile(new URL('./'+round+'/camera.json',import.meta.url),JSON.stringify(result,null,2));
 console.log(result);expect(result.restoreError).toBeLessThan(9);expect(result.resetError).toBeLessThan(5);
}finally{await browser.close();}
