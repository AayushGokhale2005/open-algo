import { chromium, expect } from '@playwright/test';
import { rank } from '../backend/src/engine.ts';
const browser = await chromium.launch({ headless: true }),
  page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' }),
  errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const base = process.env.WEB_URL ?? 'http://localhost:3000';
async function open(path) {
  const response = page
    .waitForResponse(
      (r) => r.url().endsWith('/api/recommendations') && r.request().method() === 'POST',
    )
    .then((r) => r.json());
  await page.goto(base + path);
  const data = await response;
  await page.locator('.video-card').first().waitFor();
  return data;
}
const ids = () =>
  page
    .locator('.video-title-row>a')
    .evaluateAll((links) =>
      links.map((link) => decodeURIComponent(new URL(link.href).pathname.split('/').pop())),
    );
try {
  await open('/articles');
  await page.getByLabel('Filter by source').selectOption('substack');
  await expect(page.locator('.resource-type>span').first()).toHaveText('Substack');
  await page.locator('.video-title-row>a').first().click();
  await expect(page.locator('.article-reader')).toBeVisible();
  expect((await page.locator('.article-reader').innerText()).length).toBeGreaterThan(800);
  await expect(page.locator('.reader-original')).toContainText('Open original article');
  await expect(page.locator('.player')).toHaveCount(0);
  await expect(page).toHaveURL(/\/read\//);
  await open('/courses');
  await expect(page.locator('.resource-cover')).toHaveCount(14);
  await page.locator('.resource-preview summary').first().click();
  await expect(page.locator('.resource-preview[open]')).toBeVisible();
  await page.locator('.video-title-row>a').first().click();
  await expect(page.locator('.external-resource a')).toHaveAttribute(
    'href',
    /^https:\/\/ocw\.mit\.edu\//,
  );
  await expect(page.locator('.external-resource a')).toContainText('Open course');
  await open('/videos');
  await page.getByLabel('Filter by source').selectOption('khan-academy');
  await expect(page.locator('.video-metadata').first()).toContainText('Khan Academy');
  const first = await open('/');
  expect(first.videos.every((row) => row.content.kind === 'video')).toBe(true);
  await expect(page.locator('.resource-card')).toHaveCount(0);
  const firstIds = await ids();
  const nextResponse = page.waitForResponse(
    (r) => r.url().endsWith('/api/recommendations') && r.request().postDataJSON()?.offset === 24,
  );
  await page.getByRole('button', { name: 'Next discoveries' }).click();
  const nextData = await (await nextResponse).json();
  await expect(page.locator('.feed-pagination')).toContainText('Showing 25');
  const secondIds = await ids();
  expect(secondIds).toEqual(nextData.videos.map((row) => row.content.id));
  expect(secondIds.some((id) => firstIds.includes(id))).toBe(false);
  const initial = await open('/lab');
  await page.route('**/api/recommendations', async (route) => {
    const body = route.request().postDataJSON();
    if (body.controls.depth === 1) await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  const response = page.waitForResponse(
    (r) =>
      r.url().endsWith('/api/recommendations') && r.request().postDataJSON()?.controls.depth === 1,
  );
  const expected = rank(
    initial.videos.map((v) => v.content),
    { ...initial.request, controls: { ...initial.request.controls, depth: 1 }, offset: 0 },
  ).map((v) => v.content.id);
  const start = performance.now();
  await page.getByRole('slider', { name: 'Technical depth', exact: true }).focus();
  await page.getByRole('slider', { name: 'Technical depth', exact: true }).press('End');
  await expect(page.locator('.section-heading>span')).toContainText('Live preview');
  expect(await ids()).toEqual(expected);
  const previewMs = Math.round(performance.now() - start);
  expect(previewMs).toBeLessThan(800);
  expect((await response).ok()).toBe(true);
  await expect(page.locator('.section-heading>span')).not.toContainText('Live preview');
  await page.unroute('**/api/recommendations');
  await page.setViewportSize({ width: 390, height: 844 });
  await open('/articles');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(
    JSON.stringify({
      status: 'passed',
      catalogSize: first.candidates,
      articleReader: true,
      nativeMITCourses: true,
      khanAcademy: true,
      pagination: true,
      livePreviewMs: previewMs,
      mobileOverflow: false,
    }),
  );
} finally {
  await browser.close();
}
