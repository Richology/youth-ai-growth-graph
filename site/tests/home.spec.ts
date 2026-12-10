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

test('portfolio filters all seven projects and opens the short film', async ({ page }) => {
  await page.goto('/works');
  await expect(page.locator('.portfolio-card:visible')).toHaveCount(7);
  await page.getByRole('button', { name: /^游戏/ }).click();
  await expect(page.locator('.portfolio-card:visible')).toHaveCount(4);
  await page.getByRole('button', { name: /^工具/ }).click();
  await expect(page.locator('.portfolio-card:visible')).toHaveCount(1);
  await expect(page.locator('.portfolio-card:visible')).toContainText('Bili Tagger');
  await page.getByRole('button', { name: /^AI短剧/ }).click();
  await page.getByRole('link', { name: '查看水星来信', exact: true }).click();
  await expect(page).toHaveURL(/\/works\/mercury-letter$/);
  const video = page.locator('video');
  await expect(video).toHaveAttribute('controls','');
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.readyState)).toBeGreaterThanOrEqual(1);
  expect(await video.evaluate((el: HTMLVideoElement) => el.duration)).toBeGreaterThan(85);
});

test('mobile portfolio stays within the viewport and every project has a detail page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/works');
  const links = await page.locator('.portfolio-image').evaluateAll(items => items.map(item => item.getAttribute('href')!));
  for (const link of links) {
    await page.goto(link);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('Lucas growth map links each checkpoint to its evidence', async ({ page }) => {
  await page.goto('/stories');
  await page.getByRole('link', { name: /查看 Lucas 的成长路线/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lucas 的成长路线');
  const map = page.getByRole('navigation', { name: '雪道地图' });
  await expect(map.getByRole('link')).toHaveCount(4);

  for (const [label, anchor, title] of [
    ['制作角色', 'character', '给滑雪者绑上骨骼'],
    ['游戏上线', 'launch', '把 30 关的滑雪游戏上线'],
    ['提交参赛', 'submission', '带着作品去参加黑客松'],
    ['教程改版', 'tutorial', '修好会提前跳步的教程'],
  ]) {
    await map.getByRole('link', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`#${anchor}$`));
    await expect(page.locator(':target').getByRole('heading', { name: title })).toBeInViewport();
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/stories/ridgeline');
  await expect(page).toHaveURL(/\/stories\/lucas\/?$/);
  await map.getByRole('link', { name: '教程改版' }).click();
  await expect(page.locator(':target')).toContainText('SlopeHop');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
