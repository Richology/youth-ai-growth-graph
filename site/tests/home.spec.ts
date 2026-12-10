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


test('desktop navigation opens program details and keeps the mentor landing page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: '看本期介绍与申请' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#dialog-title')).toHaveText('Awakening · 六周小组');
  await page.getByRole('button', { name: '关闭弹窗' }).click();
  await page.getByRole('button', { name: '比较两种参与方式' }).click();
  await expect(page.locator('#dialog-body')).toContainText('1 对 1 导师计划');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: '看导师计划与申请诊断' }).click();
  await expect(page).toHaveURL(/\/mentor$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('学校不考');
});
