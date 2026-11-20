import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const round = process.argv[2];
if (!round || !/^[a-z0-9-]+$/.test(round)) throw Error('Supply a round name');
const out = new URL('./' + round + '/settled-flows/', import.meta.url);
await mkdir(out, { recursive: true });
const base = process.env.QA_BASE_URL || 'http://127.0.0.1:4387';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined),
  args: ['--enable-unsafe-swiftshader']
});
const results = { round, base, browser: browser.version(), cases: [], appErrors: [], consoleErrors: [], httpFailures: [] };
const save = () => writeFile(new URL('results.json', out), JSON.stringify(results, null, 2));
const snap = (p, file) => p.screenshot({ path: new URL(file + '.jpg',out).pathname, type:'jpeg',quality:86, timeout:90000 });
async function check(name, fn) {
  try { const info = await fn();results.cases.push({ name, pass:true, info }); }
  catch (e) { results.cases.push({ name, pass:false, error:String(e).slice(0,1450) }); }
  console.log(name, results.cases.at(-1).pass); await save();
}
function track(page, phase) {
  page.on('pageerror',error=>results.appErrors.push({phase,error:error.message,stack:error.stack?.split('\n').slice(0,4).join('\n')}));
  page.on('console',msg=>{if(msg.type()==='error')results.consoleErrors.push({phase,url:msg.location().url,error:msg.text().slice(0,700)});});
  page.on('response',res=>{if(res.status()>=400&&!res.url().endsWith('favicon.ico'))results.httpFailures.push({phase,url:res.url(),status:res.status()});});
  page.setDefaultTimeout(20000);
}
const ready = async p=>{await expect(p.locator('#graph-loading')).toBeHidden({timeout:70000});await expect(p.locator('#graph-error')).toBeHidden();};
const pause = (p,ms=600) => p.waitForTimeout(ms);
try {
  const p=await browser.newPage({ viewport:{width:1440,height:900}, deviceScaleFactor:1 });
  track(p,'desktop');
  await check('desktop-default',async()=>{
    await p.goto(base);await ready(p);
    await expect(p.locator('#app-shell')).toHaveAttribute('data-view','terrain');
    await expect(p.locator('[data-domain-filter]')).toHaveCount(4);
    await expect(p.locator('#node-index-list button')).toHaveCount(60);
    await pause(p,800);await snap(p,'desktop');
    const scripts=await p.locator('script[src]').evaluateAll(xs=>xs.map(x=>x.src));
    results.servedBundles={};for(const src of scripts){const res=await p.request.get(src);results.servedBundles[new URL(src).pathname]=createHash('sha256').update(await res.body()).digest('hex');}
    return { labels:await p.locator('.node-label:visible').allTextContents() };
  });
  await check('orbit-and-zoom',async()=>{
    const labels = () => p.locator('.domain-label').evaluateAll(xs=>xs.map(x=>[x.getBoundingClientRect().x,x.getBoundingClientRect().y]));
    const displacement=(a,b)=>Math.max(...a.map(([x,y],i)=>Math.hypot(x-b[i][0],y-b[i][1])));
    const stable=async()=>{
      let prior=await labels(),quiet=0;
      for(let attempt=0;attempt<100;attempt++){
        await pause(p,80);
        const next=await labels();
        quiet=displacement(prior,next)<.15 ? quiet+1 : 0;
        if(quiet>=5)return next;
        prior=next;
      }
      throw Error('Camera failed to settle within 8 seconds');
    };
    const before=await stable();
    await p.mouse.move(950,520);await p.mouse.down();await p.mouse.move(1020,525,{steps:6});await p.mouse.up();
    const orbit=await stable();expect(orbit).not.toEqual(before);await snap(p,'orbit');
    await p.mouse.wheel(0,-580);
    const zoom=await stable();expect(zoom).not.toEqual(orbit);await snap(p,'zoom');
    await p.locator('[data-view-button=star]').click();await stable();
    await p.locator('[data-view-button=terrain]').click();
    const restored=await stable();
    expect(displacement(restored,zoom)).toBeLessThan(9);
    await p.locator('#reset-view').click();
    const resetError=async()=>{const points=await labels();return Math.max(...points.map(([x,y],i)=>Math.hypot(x-before[i][0],y-before[i][1])));};
    await expect.poll(resetError,{timeout:10000}).toBeLessThan(5);
    return {before,orbit,zoom,reset:await labels()};
  });
  await check('hover-click-filter-and-restore',async()=>{
    const filters=p.locator('[data-domain-filter]');
    await filters.first().click({modifiers:['Alt']});
    await expect(p.locator('[data-domain-filter][aria-pressed=true]')).toHaveCount(1);
    await pause(p);
    const stage=await p.locator('#graph-stage').boundingBox();
    const landmark=p.locator('.node-label:visible').first();
    const box=await landmark.boundingBox();
    expect(box).toBeTruthy();
    // The label is offset from its node and may be moved by label collision handling.
    let hit=null;
    for(const dy of [0,-18,18,-36,36]){
      for(const dx of [-12,-16,-8]){
        await p.mouse.move(box.x+dx,box.y+box.height*.5+dy);
        if(await p.locator('#graph-tooltip').isVisible()){
          hit=await p.locator('.tooltip-name').textContent();
          await p.mouse.click(box.x+dx,box.y+box.height*.5+dy);break;
        }
      }
      if(hit)break;
    }
    expect(hit).toBeTruthy();await expect(p.locator('#detail-title')).toHaveText(hit);await p.keyboard.press('Escape');
    await filters.first().click();await expect(p.locator('[data-domain-filter][aria-pressed=true]')).toHaveCount(0); await p.locator('#graph-canvas').focus();await p.keyboard.press('Enter');await expect(p.locator('#node-details')).toHaveAttribute('aria-hidden','true');
    for(let i=0;i<4;i++)await filters.nth(i).click();
    await expect(p.locator('[data-domain-filter][aria-pressed=true]')).toHaveCount(4);
    return {picked:hit,stage};
  });
  await check('graph-keyboard-detail-relations',async()=>{
    await p.locator('#graph-canvas').focus();await p.keyboard.press('ArrowRight');
    await expect(p.locator('#node-details')).toHaveAttribute('aria-hidden','false');
    const original=await p.locator('#detail-title').textContent();
    const rel=p.locator('.relation-node').first();await rel.click();
    expect(await p.locator('#detail-title').textContent()).not.toBe(original);
    await p.locator('#detail-back').click();await expect(p.locator('#detail-title')).toHaveText(original);
    await p.locator('#show-prerequisites').click();const announcement=await p.locator('#graph-announcer').textContent();
    await p.getByRole('tab').nth(1).click();await expect(p.locator('#detail-levels')).toBeVisible();
    await p.getByRole('tab').nth(2).click();await expect(p.locator('#panel-evidence')).toBeVisible();
    await p.locator('[data-view-button=star]').click();await expect(p.locator('#detail-title')).toHaveText(original);
    await p.reload();await ready(p);await expect(p.locator('#detail-title')).toHaveText(original);
    await p.keyboard.press('Escape');await expect(p.locator('#node-details')).toHaveAttribute('aria-hidden','true');
    return {original,announcement};
  });
  await check('index-search-and-no-match',async()=>{
    await p.locator('#accessible-index summary').click();await p.locator('#node-search').fill('not-a-competency-999');await expect(p.locator('#node-index-list button')).toHaveCount(0);
    await p.locator('#node-search').fill('AI-BND-001');await expect(p.locator('#node-index-list button')).toHaveCount(1);
    await p.locator('#node-index-list button').click();await expect(p.locator('#detail-title')).toHaveText('识别 AI 能力边界');await p.locator('#detail-close').click();
  });
  await p.close();
  const m=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  track(m,'mobile');
  await check('mobile-first-paint-and-touch',async()=>{
    await m.goto(base);await ready(m);await pause(m);await snap(m,'mobile');
    expect(await m.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const b=await m.locator('#graph-canvas').boundingBox();const x=Math.floor(b.x+b.width*.55),y=Math.floor(b.y+b.height*.52);
    const c=await m.context().newCDPSession(m);
    const coords=()=>m.locator('.domain-label').evaluateAll(xs=>xs.map(x=>[x.getBoundingClientRect().x,x.getBoundingClientRect().y]));
    const before=await coords();
    for(const [type,dx] of [['touchStart',24],['touchMove',45],['touchMove',61],['touchEnd',0]])
      await c.send('Input.dispatchTouchEvent',{type,touchPoints:dx?[{x:x-dx,y,id:0},{x:x+dx,y,id:1}]:[]});
    await pause(m);const after=await coords();expect(after).not.toEqual(before);
    await m.locator('#reset-view').tap();
    const resetError=async()=>{const points=await coords();return Math.max(...points.map(([x,y],i)=>Math.hypot(x-before[i][0],y-before[i][1])));};
    await expect.poll(resetError,{timeout:10000}).toBeLessThan(5);
    return {before,after,reset:await coords()};
  });
  await check('mobile-deep-link-sheet',async()=>{
    await m.goto(base+'/?view=terrain&node=AI-BND-001');await ready(m);await pause(m,1300);await expect(m.locator('#detail-title')).toHaveText('识别 AI 能力边界');
    await snap(m,'mobile-detail');const panel=await m.locator('#node-details').boundingBox();expect(panel.width).toBeGreaterThan(360);
    await m.getByRole('tab').nth(2).tap();await expect(m.locator('#panel-evidence')).toBeVisible();await m.locator('#detail-close').tap();
    return { panel };
  });await m.close();
  const f=await browser.newPage({viewport:{width:1100,height:750},reducedMotion:'reduce'});track(f,'fallback');
  await f.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return String(kind).includes('webgl')?null:original.call(this,kind,...args);};});
  await check('unsupported-webgl-invalid-link',async()=>{
    await f.goto(base+'/?view=invalid&node=missing');await ready(f);
    await expect(f.locator('[data-view-button=terrain]')).toBeDisabled();await expect(f.locator('#app-shell')).toHaveAttribute('data-view','star');await expect(f.locator('#node-details')).toHaveAttribute('aria-hidden','true');
    await f.locator('#graph-canvas').focus();await f.keyboard.press('ArrowRight');await expect(f.locator('#detail-title')).toHaveText('识别 AI 能力边界');await pause(f,500);await snap(f,'compatibility');
    expect(results.appErrors.filter(x=>x.phase==='fallback')).toHaveLength(0);
  });
  await f.close();
  const e=await browser.newPage({viewport:{width:900,height:700}});track(e,'deliberate-data-failure');let fail=true;
  await e.route('**/data/graph.json',route=>fail?route.fulfill({status:503,body:'Service unavailable'}):route.continue());
  await check('data-failure-retry',async()=>{await e.goto(base);await expect(e.locator('#graph-error')).toBeVisible();await snap(e,'data-failure');fail=false;await e.locator('#retry-graph').click();await ready(e);await expect(e.locator('#node-index-list button')).toHaveCount(60);});
  await e.close();
  const tex=await browser.newPage({viewport:{width:1100,height:750}});track(tex,'deliberate-single-texture-failure');
  let textureAttempts=0;const textureResponses=[];
  tex.on('response',res=>{if(res.url().includes('/assets/rocky-terrain.jpg'))textureResponses.push(res.status());});
  await tex.route('**/assets/rocky-terrain.jpg*',route=>{textureAttempts++;return textureAttempts===1?route.abort('connectionreset'):route.continue();});
  await check('texture-retry-once',async()=>{
    await tex.goto(base);await ready(tex);
    await expect.poll(()=>textureAttempts,{timeout:18000}).toBe(2);
    await expect.poll(()=>textureResponses.includes(200),{timeout:18000}).toBeTruthy();
    await tex.locator('#graph-canvas').focus();await tex.keyboard.press('ArrowRight');await expect(tex.locator('#detail-title')).toHaveText('识别 AI 能力边界');
    return {textureAttempts,textureResponses};
  });await tex.close();
  const t=await browser.newPage({viewport:{width:1024,height:768},hasTouch:true,deviceScaleFactor:1});
  track(t,'tablet');
  await check('tablet-rotate-and-resize',async()=>{
    await t.goto(base);await ready(t);
    const pointerLabels=()=>t.locator('.domain-label').evaluateAll(xs=>xs.map(x=>[x.getBoundingClientRect().x,x.getBoundingClientRect().y]));
    const markers=await pointerLabels();
    const touch=await t.context().newCDPSession(t);
    for(const [type,x] of [['touchStart',675],['touchMove',690],['touchMove',725],['touchEnd',0]])
      await touch.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:420,id:0}]:[]});
    await pause(t);expect(await pointerLabels()).not.toEqual(markers);await t.locator('#reset-view').tap();await pause(t,800);
    await snap(t,'tablet');await t.setViewportSize({width:768,height:1024});await pause(t,800);
    expect(await t.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
    await t.locator('[data-view-button=star]').tap();await expect(t.locator('#app-shell')).toHaveAttribute('data-view','star');
    return {dimensions:['1024x768','768x1024']};
  });await t.close();
} finally {await save();await browser.close();}

if(results.cases.some(c=>!c.pass)||results.appErrors.length)process.exitCode=1;
