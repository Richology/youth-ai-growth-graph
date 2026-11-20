import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const output = new URL('./'+process.argv[2]+'/',import.meta.url);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined,args:['--enable-unsafe-swiftshader']});
try {
  const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  for(const [name,rotation,x,y] of [['gallery',210,825,390],['boatyard',-45,662,552],['reef',-110,1060,665],['rear',630,900,492]]) {
    await p.goto(process.env.QA_BASE_URL || 'http://127.0.0.1:4387/');
    await p.locator('#graph-loading').waitFor({state:'hidden'});
    await p.mouse.move(780,500);await p.mouse.down();await p.mouse.move(780+rotation,500,{steps:10});await p.mouse.up();
    await p.waitForTimeout(900);
    if(name!=='rear'){
      await p.mouse.move(x,y);await p.mouse.wheel(0,-1300);await p.waitForTimeout(1800);
    }
    await p.screenshot({path:new URL(name+'.jpg',output).pathname,type:'jpeg',quality:90,timeout:90000});
  }
}finally{await browser.close();}
