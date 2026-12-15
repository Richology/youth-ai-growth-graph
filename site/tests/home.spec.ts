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
      await expect(page.locator('.work-row:visible')).toHaveCount(1);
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
  await expect(page.locator('.work-row:visible')).toHaveCount(7);
  await page.getByRole('button', { name: /^游戏/ }).click();
  await expect(page.locator('.work-row:visible')).toHaveCount(4);
  await page.getByRole('button', { name: /^AI短剧/ }).click();
  const card = page.getByRole('link', { name: '全屏查看水星来信' });
  await card.scrollIntoViewIfNeeded();
  // The filter moves the row into place; measure once it has held still for a moment.
  let original = await card.boundingBox();
  await expect.poll(async () => {
    await page.waitForTimeout(300);
    const next = await card.boundingBox();
    const still = JSON.stringify(next) === JSON.stringify(original);
    original = next;
    return still;
  }).toBe(true);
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
  await video.evaluate((el: HTMLVideoElement) => { el.muted = true; });
  await dialog.getByRole('button', { name: '播放短剧' }).click();
  await expect(video).toBeInViewport();
  await expect(dialog.getByRole('heading', { name: '观看短剧' })).toBeFocused();
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0);
  expect(await video.evaluate((el: HTMLVideoElement) => el.duration)).toBeGreaterThan(85);
  expect(await dialog.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await dialog.getByRole('button', { name: '返回查看更多作品' }).click();
  await expect(dialog).toBeHidden();
  expect(await player!.evaluate(el => (el as HTMLVideoElement).paused)).toBe(true);
  await expect(card).toBeFocused();
  await expect.poll(() => card.boundingBox()).toEqual(original);
  await expect(page.getByRole('button', { name: /^AI短剧/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\/works\/?$/);
});

test('work details show verified credits and category-specific ways to try the work', async ({ page }) => {
  await page.goto('/works');
  await page.getByRole('link', { name: '全屏查看遗星远征' }).click();
  const game = page.getByRole('dialog', { name: '遗星远征' });
  const play = game.getByRole('link', { name: '在 Yoooov 试玩' });
  await expect(play).toBeInViewport();
  await expect(play).toHaveAttribute('href', 'https://yoooov.com/game/game4');
  await expect(play).toHaveAttribute('target', '_blank');
  await game.getByRole('button', { name: '查看作品介绍' }).click();
  await expect(game.getByRole('heading', { name: '作品介绍' })).toBeFocused();
  await expect(game.getByRole('region', { name: '作者' })).toContainText('李硌维');
  await expect(game.getByRole('link', { name: '在 Yoooov 开始游戏' })).toHaveAttribute('href', 'https://yoooov.com/game/game4');
  await game.getByRole('button', { name: '返回查看更多作品' }).click();
  await expect(game).toBeHidden();

  await page.getByRole('link', { name: '全屏查看岛岛几句' }).click();
  const podcast = page.getByRole('dialog', { name: '岛岛几句' });
  await expect(podcast.getByRole('region', { name: '节目主理人' })).toContainText('飞行小象');
  await podcast.getByRole('button', { name: '收听第一期' }).click();
  await expect(podcast.getByRole('heading', { name: '收听第一期' })).toBeFocused();
  await expect(podcast.locator('audio')).toBeInViewport();
  await expect(podcast.locator('iframe')).toHaveAttribute('src', /xiaoyuzhoufm\.com\/episode\//);
  await podcast.getByRole('button', { name: '返回查看更多作品' }).click();
  await expect(page.locator('.work-viewer iframe')).toHaveCount(0);

  await page.goto('/works/mercury-letter#film');
  await expect(page.getByRole('heading', { name: '作品介绍' })).toBeVisible();
  await expect(page.locator('#film video')).toBeVisible();
});

test('work posters open in place and the catalog is reachable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/works');
  const wall = page.getByRole('region', { name: '学员作品' });
  await expect(wall.getByRole('link', { name: /^通过海报查看/ })).toHaveCount(7);
  const poster = wall.getByRole('link', { name: '通过海报查看Bili Tagger' });
  await poster.scrollIntoViewIfNeeded();
  await expect(poster).toBeInViewport();
  await poster.click();
  await expect(page.getByRole('dialog', { name: 'Bili Tagger' })).toBeVisible();
  await expect(page.locator('.work-viewer')).toHaveAttribute('data-phase', 'open');
  await page.keyboard.press('Escape');
  await expect(poster).toBeFocused();
  await expect(page).toHaveURL(/\/works\/?$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await wall.getByRole('link', { name: '浏览全部作品' }).click();
  await expect(page).toHaveURL(/#work-catalog$/);
  await expect(page.getByRole('group', { name: '按作品类型筛选' })).toBeInViewport();
});

test('work filters move visible cards and skip motion when requested', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1920 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/works');
  const card = page.getByRole('link', { name: '全屏查看Bili Tagger' });
  const tool = page.getByRole('button', { name: /^工具/ });
  const movement = await tool.evaluate(button => {
    const card = document.querySelector<HTMLElement>('.work-row[data-work="bili-tagger"]')!;
    const before = card.getBoundingClientRect().top;
    (button as HTMLButtonElement).click();
    const motion = card.getAnimations().find(animation => animation.effect instanceof KeyframeEffect);
    if (!motion) return null;
    motion.currentTime = 0;
    const start = card.getBoundingClientRect().top;
    motion.finish();
    return { before, start, end: card.getBoundingClientRect().top };
  });
  expect(movement?.start).toBeCloseTo(movement!.before, 0);
  expect(movement?.end).toBeLessThan(movement!.start);
  await expect(page.getByRole('status')).toHaveText('共 1 项作品');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: /^全部/ }).click();
  await tool.click();
  expect(await card.evaluate(element => element.getAnimations().length)).toBe(0);
  await expect(page.locator('.work-row:visible')).toHaveCount(1);
});

test('work details and gallery crossfade continuously during expansion and return', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/works');
  await expect(page.locator('.work-viewer')).toHaveAttribute('data-ready', 'true');
  const card = page.getByRole('link', { name: '全屏查看遗星远征' });
  await card.scrollIntoViewIfNeeded();
  const samples = await card.evaluate((anchor: HTMLAnchorElement) => {
    anchor.click();
    const flight = document.querySelector<HTMLElement>('.work-viewer-flight')!;
    const details = document.querySelector<HTMLElement>('.work-viewer .work-details-body')!;
    const scrim = document.querySelector<HTMLElement>('.work-viewer-scrim')!;
    const animations = [...flight.getAnimations(), ...details.getAnimations(), ...scrim.getAnimations()];
    animations.forEach(animation => animation.pause());
    const frames = [0, 130, 260, 390].map(time => {
      animations.forEach(animation => { animation.currentTime = time; });
      return {
        width: flight.getBoundingClientRect().width,
        opacity: Number(getComputedStyle(details).opacity),
        scrim: Number(getComputedStyle(scrim).opacity),
        source: getComputedStyle(anchor.querySelector('[data-work-cover]')!).visibility,
      };
    });
    animations.forEach(animation => animation.play());
    return frames;
  });
  expect(samples[1].width).toBeGreaterThan(samples[0].width);
  expect(samples[2].width - samples[1].width).toBeGreaterThan(samples[1].width - samples[0].width);
  expect(samples[3].width - samples[2].width).toBeLessThan(samples[2].width - samples[1].width);
  expect(samples[1].opacity).toBeGreaterThan(samples[0].opacity);
  expect(samples[2].opacity).toBeGreaterThan(samples[1].opacity);
  expect(samples[3].opacity).toBeLessThan(1);
  expect(samples[0].scrim).toBe(0);
  expect(samples[2].scrim).toBeGreaterThan(samples[1].scrim);
  expect(samples.every(frame => frame.source === 'visible')).toBe(true);
  await expect(page.getByRole('dialog')).toHaveAttribute('data-phase', 'open');

  const back = page.getByRole('button', { name: '返回查看更多作品' });
  const returning = await back.evaluate((button: HTMLButtonElement) => {
    const viewer = button.closest('dialog')!;
    button.click();
    const flight = viewer.querySelector<HTMLElement>('.work-viewer-flight')!;
    const scrim = viewer.querySelector<HTMLElement>('.work-viewer-scrim')!;
    const animations = viewer.getAnimations({ subtree: true });
    animations.forEach(animation => animation.pause());
    const frames = [0, 180, 405].map(time => {
      animations.forEach(animation => { animation.currentTime = time; });
      return { flight: Number(getComputedStyle(flight).opacity), scrim: Number(getComputedStyle(scrim).opacity) };
    });
    animations.forEach(animation => animation.play());
    return frames;
  });
  expect(returning[0]).toEqual({ flight: 0, scrim: 1 });
  expect(returning[1].flight).toBeGreaterThan(returning[0].flight);
  expect(returning[2].flight).toBeLessThan(returning[1].flight);
  expect(returning[2].scrim).toBeLessThan(returning[1].scrim);
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(card).toBeFocused();
});

test('mobile fullscreen viewer opens and closes all seven cards on the same page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/works');
  for (const card of await page.locator('.work-row').all()) {
    await card.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(card).toBeFocused();
  }
  await expect(page).toHaveURL(/\/works\/?$/);
});

test('Lucas shows his route by default and follows the scroll and station links', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const story = page.getByRole('article', { name: 'Lucas', exact: true });
  const map = page.getByRole('navigation', { name: '雪道地图' });
  await expect(story.getByRole('heading', { name: '给滑雪者绑上骨骼' })).toBeVisible();
  await expect(story.locator('summary')).toHaveCount(0);
  await expect(map.getByRole('link')).toHaveCount(4);

  await page.goto('/stories');
  await expect(story.getByRole('heading', { name: '给滑雪者绑上骨骼' })).toBeVisible();
  await expect(story.locator('summary')).toHaveCount(0);
  await expect(map.getByRole('link')).toHaveCount(4);
  await expect(map.locator('.station-name').first()).toHaveCSS('opacity', '0');
  const timeline = page.locator('.journey-timeline');
  const trailClip = page.locator('[data-trail-clip]');
  await expect(timeline.locator('.journey-record:visible')).toHaveCount(4);
  await timeline.locator('.record-number').nth(1).evaluate(pin => {
    window.scrollTo({ top: scrollY + pin.getBoundingClientRect().top - innerHeight * .3, behavior: 'instant' });
  });
  await expect(map.getByRole('link', { name: '游戏上线' })).toHaveAttribute('aria-current', 'step');
  await expect.poll(async () => Number(await trailClip.getAttribute('height'))).toBeGreaterThan(0);

  for (const [label, title] of [
    ['制作角色', '给滑雪者绑上骨骼'],
    ['游戏上线', '把 30 关的滑雪游戏上线'],
    ['提交参赛', '带着作品去参加黑客松'],
    ['教程改版', '修好会提前跳步的教程'],
  ]) {
    await map.getByRole('link', { name: label }).click();
    await expect(map.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'step');
    await expect(page.getByRole('heading', { name: title })).toBeInViewport();
    await expect(page).toHaveURL(/\/stories\/?$/);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/stories/ridgeline');
  await expect(page).toHaveURL(/\/stories\/lucas\/?$/);
  await page.locator('.record-number').nth(2).evaluate(pin => {
    window.scrollTo({ top: scrollY + pin.getBoundingClientRect().top - innerHeight * .3, behavior: 'instant' });
  });
  await expect(map.getByRole('link', { name: '提交参赛' })).toHaveAttribute('aria-current', 'step');
  expect(Number(await trailClip.getAttribute('height'))).toBeGreaterThan(0);
  await map.getByRole('link', { name: '教程改版' }).click();
  await expect(page.locator(':target')).toContainText('SlopeHop');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
