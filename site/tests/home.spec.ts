import { test, expect } from '@playwright/test';
import works from '../src/data/works.json' with {type:'json'};

for (const width of [390, 1440]) {
  test.describe('Island at ' + width, () => {
    test.use({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    test('home, navigation, QR and legacy links', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('.intro h2')).toContainText('青少年 AI');
      await expect(page.locator('footer a[href="/graph"]')).toBeAttached();
      await page.locator('.contact').click();
      await expect(page.locator('#contact')).toBeInViewport();
      await expect(page.locator('#contact img')).toHaveJSProperty('complete', true);
      if (width < 760) await page.locator('.menu').click();
      await page.locator('nav a[href="/programs"]').click();
      await expect(page.locator('#quote')).toContainText('2,800');
      await expect(page.locator('#quote')).toContainText('首批 3 个家庭');
      await page.locator('[data-i="1"]').click();
      await expect(page.locator('#quote')).toContainText('8,400');
      await page.locator('[data-i="2"]').click();
      await expect(page.locator('#quote')).toContainText('59,800');
      await expect(page.locator('#group')).toContainText('199');
      await expect(page.locator('a[href="/mentor"]')).toBeVisible();
      await page.locator('#solo .btn').click();
      await expect(page.locator('#contact')).toBeInViewport();
    });
    test('opens the growth graph from the main navigation', async ({page}) => {
      await page.goto('/');
      if (width < 760) await page.getByRole('button', {name: '导航菜单'}).click();
      const graph = page.getByRole('navigation').getByRole('link', {name: '成长图谱'});
      await expect(graph).toHaveAttribute('href', '/graph');
      await graph.click();
      await expect(page).toHaveURL(/\/graph\/?(?:\?.*)?$/);
      await expect(page.getByRole('heading', {name: '青少年 AI 时代成长图谱'})).toBeVisible();
    });
    test('all seven works open and close in sequence', async ({ page }) => {
      await page.goto('/works');
      await expect(page.locator('[data-slide]')).toHaveCount(7);
      for (const [index, work] of works.entries()) {
        if (index) await page.locator('[data-stage-next]').click();
        await expect(page.locator('[data-info][data-active]')).toContainText(work.title);
        await page.locator('[data-stage-open]').click();
        const detail = page.locator('.bk-dialog');
        await expect(detail.locator('h2')).toHaveText(work.title);
        if (work.author) await expect(detail).toContainText(work.author);
        if (work.coverNote) await expect(detail).toContainText(work.coverNote);
        if (work.category === 'AI短剧') await expect(detail.locator('video')).toHaveAttribute('src',work.url);
        else await expect(detail.locator('a')).toHaveAttribute('href',work.playUrl || work.url);
        if (work.audioUrl) await expect(detail.locator('audio')).toHaveAttribute('src',work.audioUrl);
        await page.keyboard.press('Escape');
        await expect(detail).toBeHidden();
        await expect(page).toHaveURL(/\/works\/?$/);
      }
    });
    test('Lucas route and photo viewer', async ({ page }) => {
      await page.goto('/stories');
      await expect(page.locator('.story-notes')).toContainText('RidgeLine');
      for (let i=0;i<5;i++) {
        await page.locator('[data-story="'+i+'"]').click();
        await expect(page.locator('[data-story="'+i+'"]')).toHaveAttribute('aria-pressed','true');
        await page.locator('.story-photo').click();
        await expect(page.locator('.story-dialog img')).toBeVisible();
        await page.keyboard.press('Escape');
      }
    });
    test('both approach URLs show the project and tool selectors', async ({page}) => {
      for (const url of ['/how','/approach']) {
        await page.goto(url);
        await page.locator('.how-picks button').last().click();
        await expect(page.locator('.how-glass strong')).toHaveText('岛岛几句');
        await page.locator('.how-tools button').nth(1).click();
        await expect(page.locator('.how-shot img')).toHaveAttribute('src','/img/tripo.jpg');
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    });
  });
}
test('previously shared addresses still resolve',async ({request})=>{
  for (const path of ['/graph','/mentor/','/stories/lucas','/programs/awakening',...works.map(w=>'/works/'+w.slug)]) {
    expect((await request.get(path)).ok(),path).toBe(true);
  }
});
