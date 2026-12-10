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


test('each top navigation tab has its own page and the exam is a separate entry', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const [label, path] of [['参与计划','/programs'],['学员作品','/works'],['成长案例','/stories'],['我们怎么做','/approach']]) {
    await page.goto('/');
    await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(path+'/?$'));
    await expect(page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current','page');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  await page.goto('/programs/mentor');
  await page.getByRole('link', { name: '打开试卷版介绍' }).click();
  await expect(page).toHaveURL(/\/mentor$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('学校不考');
});

test('home plans and the full gallery open in place', async ({ page }) => {
  await page.goto('/');
  const group = page.locator('#awakening');
  const mentor = page.locator('#one-to-one');
  await group.locator('summary').click();
  await expect(group.getByText('每周和同伴见面')).toBeVisible();
  await mentor.locator('summary').click();
  await expect(mentor.getByText('每周一对一', { exact: true })).toBeVisible();
  await expect(group.getByText('每周和同伴见面')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await group.getByRole('button', { name: '收起 Awakening' }).click();
  await expect(group).not.toHaveAttribute('open');

  await page.locator('#home-works summary').first().click();
  await expect(page.getByRole('region', { name: '作品列表' }).locator('.portfolio-card:visible')).toHaveCount(7);
  await expect(page).toHaveURL(/\/$/);
});

test('portfolio filters all seven projects and plays the film in the open card', async ({ page }) => {
  await page.goto('/works');
  await expect(page.locator('.portfolio-card:visible')).toHaveCount(7);
  await page.getByRole('button', { name: /^游戏/ }).click();
  await expect(page.locator('.portfolio-card:visible')).toHaveCount(4);
  await page.getByRole('button', { name: /^工具/ }).click();
  await expect(page.locator('.portfolio-card:visible')).toHaveCount(1);
  await expect(page.locator('.portfolio-card:visible')).toContainText('Bili Tagger');
  await page.getByRole('button', { name: /^AI短剧/ }).click();
  const card = page.locator('.portfolio-card:visible');
  await card.locator('summary').click();
  await expect(page).toHaveURL(/\/works\/?$/);
  const video = card.locator('video');
  await expect(video).toBeVisible();
  await video.evaluate(async (el: HTMLVideoElement) => { el.muted = true; await el.play(); });
  expect(await video.evaluate((el: HTMLVideoElement) => el.duration)).toBeGreaterThan(85);
  await card.getByRole('button', { name: '收起水星来信' }).click();
  await expect(card).not.toHaveAttribute('open');
  expect(await video.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
  await expect(card.locator('summary')).toBeFocused();
});

test('mobile gallery opens each work card without shifting off screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/works');
  const cards = await page.locator('.portfolio-card').all();
  for (const card of cards) {
    const summary = card.locator('summary');
    await summary.click();
    await expect(card).toHaveAttribute('open', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await summary.press('Escape');
    await expect(card).not.toHaveAttribute('open');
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
