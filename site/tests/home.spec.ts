import { expect, test } from '@playwright/test';

test('landing page links to the preserved growth graph and back', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('真的做出来');
  await page.getByRole('link', { name: '探索成长图谱', exact: true }).click();
  await expect(page).toHaveURL(/\/graph\?view=terrain/);
  await expect(page.locator('#graph-loading')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('青少年 AI 时代成长图谱');
  await page.getByRole('link', { name: '创造者计划', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('真的做出来');
});

test('mobile landing page keeps pricing and contact form working', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/mentor');
  await page.getByRole('tab', { name: '年付', exact: true }).click();
  await expect(page.locator('#pNum')).toHaveText('59,760');
  await page.locator('input[name="age"]').first().check();
  await page.getByRole('button', { name: '交卷 →', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#dlgMsg')).toContainText('12–14 岁');
  await expect(page.locator('.dlg-qr')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});


test('tabs switch content without a document reload and keep separate addresses', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const documentStart = await page.evaluate(() => performance.timeOrigin);
  const nav = page.getByRole('navigation', { name: '主导航' });

  for (const [label, path] of [['参与计划','/programs'],['学员作品','/works'],['成长案例','/stories'],['我们怎么做','/approach']]) {
    const tab = nav.getByRole('link', { name: label, exact: true });
    await tab.click();
    await expect(page).toHaveURL(new RegExp(path+'/?$'));
    await expect(tab).toHaveAttribute('aria-current','page');
    await expect(tab.locator('.primary-nav-marker')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);

    if (path === '/works') {
      await page.getByRole('button', { name: /^工具/ }).click();
      await expect(page.locator('.portfolio-card:visible')).toHaveCount(1);
      await page.getByRole('link', { name: '全屏查看Bili Tagger' }).click();
      await expect(page.getByRole('dialog', { name: 'Bili Tagger' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toBeHidden();
    }
  }
  await page.goBack();
  await expect(nav.getByRole('link', { name: '成长案例' })).toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStart);
  await page.goto('/programs/mentor');
  await page.getByRole('link', { name: '打开试卷版介绍' }).click();
  await expect(page).toHaveURL(/\/mentor$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('学校不考');
});

test('home packages show current prices and open consultation in place', async ({ page }) => {
  await page.goto('/');
  const diagnosis = page.locator('#diagnosis');
  const group = page.locator('#awakening');
  const mentor = page.locator('#one-to-one');
  await expect(diagnosis.getByText('49', { exact: true })).toBeVisible();
  await expect(group.getByText('199', { exact: true })).toBeVisible();
  await expect(mentor.getByText('4,980', { exact: true })).toBeVisible();
  await mentor.getByText('年付', { exact: true }).click();
  await expect(mentor.getByText('59,760', { exact: true })).toBeVisible();
  await expect(mentor.getByText('每月一本实体书')).toBeVisible();
  await mentor.getByText('月付', { exact: true }).click();
  await expect(mentor.getByText('每月一本实体书')).toBeHidden();
  await group.locator('summary').click();
  await expect(group.getByAltText('导师安瑟的微信二维码')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await group.getByRole('button', { name: '收起咨询方式' }).click();
  await expect(group.locator('details')).not.toHaveAttribute('open');

  await page.locator('#home-works summary').click();
  await expect(page.getByRole('region', { name: '作品列表' }).locator('.portfolio-card:visible')).toHaveCount(7);
  const work = page.getByRole('link', { name: '全屏查看音律世界' });
  await work.click();
  await expect(page.getByRole('dialog', { name: '音律世界' })).toBeVisible();
  await page.getByRole('button', { name: '返回查看更多作品' }).click();
  await expect(work).toBeFocused();
  await expect(page).toHaveURL(/\/$/);
});

test('film expands to fill the page and returns to the filtered card', async ({ page }) => {
  await page.goto('/works');
  await expect(page.locator('.portfolio-card:visible')).toHaveCount(7);
  await page.getByRole('button', { name: /^游戏/ }).click();
  await expect(page.locator('.portfolio-card:visible')).toHaveCount(4);
  await page.getByRole('button', { name: /^AI短剧/ }).click();
  const card = page.getByRole('link', { name: '全屏查看水星来信' });
  await card.scrollIntoViewIfNeeded();
  const original = await card.boundingBox();
  await card.click();
  const dialog = page.getByRole('dialog', { name: '水星来信' });
  await expect(dialog).toBeVisible();
  const bounds = await dialog.boundingBox();
  expect(bounds?.x).toBe(0);
  expect(bounds?.y).toBe(0);
  expect(bounds?.width).toBeCloseTo(page.viewportSize()!.width, 0);
  expect(bounds?.height).toBeCloseTo(page.viewportSize()!.height, 0);
  const video = dialog.locator('video');
  const player = await video.elementHandle();
  await video.evaluate(async (el: HTMLVideoElement) => { el.muted = true; await el.play(); });
  expect(await video.evaluate((el: HTMLVideoElement) => el.duration)).toBeGreaterThan(85);
  await dialog.getByRole('button', { name: '返回查看更多作品' }).click();
  await expect(dialog).toBeHidden();
  expect(await player!.evaluate(el => (el as HTMLVideoElement).paused)).toBe(true);
  await expect(card).toBeFocused();
  expect(await card.boundingBox()).toEqual(original);
  await expect(page.getByRole('button', { name: /^AI短剧/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\/works\/?$/);
});

test('mobile fullscreen viewer opens and closes all seven cards on the same page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/works');
  for (const card of await page.locator('.portfolio-card').all()) {
    await card.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(card).toBeFocused();
  }
  await expect(page).toHaveURL(/\/works\/?$/);
});

test('Lucas opens in the directory and switches evidence without changing pages', async ({ page }) => {
  await page.goto('/stories');
  const card = page.locator('.story-reveal');
  await card.locator('summary').click();
  const map = page.getByRole('navigation', { name: '雪道地图' });
  await expect(map.getByRole('link')).toHaveCount(4);

  for (const [label, title] of [
    ['制作角色', '给滑雪者绑上骨骼'],
    ['游戏上线', '把 30 关的滑雪游戏上线'],
    ['提交参赛', '带着作品去参加黑客松'],
    ['教程改版', '修好会提前跳步的教程'],
  ]) {
    await map.getByRole('link', { name: label }).click();
    await expect(map.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.journey-record:visible')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page).toHaveURL(/\/stories\/?$/);
  }
  await card.getByRole('button', { name: '收起 Lucas 的成长路线' }).click();
  await expect(map).toBeHidden();
  await expect(card.locator('summary')).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/stories/ridgeline');
  await expect(page).toHaveURL(/\/stories\/lucas\/?$/);
  await map.getByRole('link', { name: '教程改版' }).click();
  await expect(page.locator(':target')).toContainText('SlopeHop');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
