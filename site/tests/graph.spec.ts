import { expect, test } from "@playwright/test";

test('terrain field guide leaves room for the accessible browser and footer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/graph');
  await expect(page.locator('#graph-loading')).toBeHidden();
  const note=(await page.locator('#terrain-note').boundingBox())!;
  const browser=(await page.getByText('使用文本方式浏览能力', { exact: true }).boundingBox())!;
  expect(note.y+note.height).toBeLessThan(browser.y-8);
});

test("switches views and preserves the selected competency", async ({ page }) => {
  await page.goto("/graph");
  await expect(page.locator("#graph-loading")).toBeHidden();
  await expect(page.locator('#app-shell')).toHaveAttribute('data-view', 'terrain');
  await page.getByRole('button', { name: '星图', exact: true }).click();
  await page.reload();
  await expect(page.locator('#graph-loading')).toBeHidden();
  await expect(page.locator('#app-shell')).toHaveAttribute('data-view', 'star');
  await expect(page.locator("#node-index-list button")).toHaveCount(60);

  await page.getByText("使用文本方式浏览能力", { exact: true }).click();
  await page.locator("#accessible-index").getByText("识别 AI 能力边界", { exact: true }).click();
  await expect(page.locator("#detail-title")).toHaveText("识别 AI 能力边界");
  await expect(page).toHaveURL(/node=AI-BND-001/);

  const detailLayout = () => page.locator('#node-details').evaluate((element) => {
    const style = getComputedStyle(element);
    return { top: style.top, right: style.right, bottom: style.bottom, width: style.width, height: style.height, borderRadius: style.borderRadius };
  });
  const starLayout = await detailLayout();
  await page.getByRole("button", { name: "地形" }).click();
  await expect(page).toHaveURL(/view=terrain/);
  await expect(page.locator("#detail-title")).toHaveText("识别 AI 能力边界");
  await expect(page.locator("#node-details")).toHaveAttribute("aria-hidden", "false");
  await expect.poll(detailLayout).toEqual(starLayout);
});

test("allows all domains to be disabled and restored", async ({ page }) => {
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto("/graph");
  await expect(page.locator("#graph-loading")).toBeHidden();
  const filters = page.locator("[data-domain-filter]");
  await expect(filters).toHaveCount(4);
  for (let index = 0; index < 4; index += 1) await filters.nth(index).click();
  await expect(page.locator('[data-domain-filter][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('.node-label:visible')).toHaveCount(0);
  await page.locator('canvas').first().focus();
  for(const key of ['ArrowRight','ArrowLeft','Enter'])await page.keyboard.press(key);
  await filters.nth(0).click();
  await expect(filters.nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.node-label:visible').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("adapts node details to a mobile bottom sheet", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/graph?view=terrain&node=AI-BND-001");
  await expect(page.locator("#graph-loading")).toBeHidden();
  const box = await page.locator("#node-details").boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeLessThan(12);
  expect(box!.width).toBeGreaterThan(360);
  expect(box!.y).toBeGreaterThan(200);
  await expect(page.getByRole("button", { name: "地形" })).toHaveAttribute("aria-pressed", "true");
});

test('detail tabs support arrow keys and retain panel state across views', async ({ page }) => {
  await page.goto('/graph?node=AI-BND-001');
  await expect(page.locator('#graph-loading')).toBeHidden();
  const tabs=page.getByRole('tab');
  await tabs.nth(0).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');
  await page.getByRole('button',{name:'地形',exact:true}).click();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected','true');
  await tabs.nth(1).focus();
  await page.keyboard.press('End');
  await expect(tabs.nth(2)).toBeFocused();
});

test('detail panel gives long content room and starts each tab at the top', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/graph?view=terrain&node=AI-JUD-001');
  const content = page.locator('.detail-scroll');
  await expect(content).toBeVisible();
  expect((await content.boundingBox())!.height).toBeGreaterThan(300);
  await expect(page.locator('#detail-meta, #detail-versions')).toHaveCount(0);

  await content.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect.poll(() => content.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
  await page.getByRole('tab', { name: '熟练度' }).click();
  await expect.poll(() => content.evaluate((element) => element.scrollTop)).toBe(0);
  await expect(page.locator('#detail-levels')).toBeVisible();
});

test('mobile selected competency stays visible above the details sheet', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/graph?view=terrain&node=AI-BND-001');
  await expect(page.locator('#graph-loading')).toBeHidden();
  const label=page.locator('[data-node-label="AI-BND-001"]');
  await expect(label).toBeVisible();
  await expect.poll(async()=>{
    const [node,panel]=await Promise.all([label.boundingBox(),page.locator('#node-details').boundingBox()]);
    return !!node&&!!panel&&node.y+node.height<panel.y&&node.y>240;
  }).toBe(true);
});

test('each view restores its camera and touch pinch changes zoom', async ({ page }) => {
  await page.goto('/graph?view=star');
  await expect(page.locator('#graph-loading')).toBeHidden();
  const label=page.locator('[data-node-label="AI-BND-001"]');
  const canvas=page.locator('#graph-canvas');
  const box=(await canvas.boundingBox())!;
  await page.mouse.move(box.x+box.width*.58,box.y+box.height*.7);
  await page.mouse.down();await page.mouse.move(box.x+box.width*.58+80,box.y+box.height*.7+25,{steps:8});await page.mouse.up();
  await page.waitForTimeout(1700);
  const before=(await label.boundingBox())!;
  await page.getByRole('button',{name:'地形',exact:true}).click();
  await page.waitForTimeout(1800);
  await page.getByRole('button',{name:'星图',exact:true}).click();
  await expect.poll(async()=>{
    const restored=await label.boundingBox();
    return restored ? Math.abs(restored.x-before.x) : Infinity;
  }).toBeLessThan(3);
  const client=await page.context().newCDPSession(page);
  const x=Math.round(box.x+box.width*.6),y=Math.round(box.y+box.height*.5);
  // Zoom changes the separation of landmarks. A single landmark can lie on the
  // camera axis and keep the same x coordinate even when the zoom works.
  const otherLabel=page.locator('[data-node-label="BIZ-NED-001"]');
  const landmarkDistance=async()=>{
    const [a,b]=await Promise.all([label.boundingBox(),otherLabel.boundingBox()]);
    expect(a).not.toBeNull(); expect(b).not.toBeNull();
    return Math.hypot(a!.x-b!.x,a!.y-b!.y);
  };
  const stableDistance=await landmarkDistance();
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-40,y,id:0},{x:x+40,y,id:1}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-75,y,id:0},{x:x+75,y,id:1}]});
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(async()=>(await landmarkDistance())/stableDistance).toBeGreaterThan(1.15);
});
