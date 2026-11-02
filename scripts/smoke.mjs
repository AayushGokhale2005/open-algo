import { chromium, expect } from '@playwright/test';
const base = process.env.WEB_URL ?? 'http://localhost:3000';
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 960 },
  reducedMotion: 'reduce',
});
const page = await context.newPage(),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto(base);
  await page.locator('.video-card,.empty-state').first().waitFor();
  const count = await page.locator('.video-card').count();
  if (count) {
    await page.locator('.save-button').first().click();
    await page.locator('.recommendation-line button').first().click();
    await expect(page.getByRole('dialog')).toContainText('Why this recommendation?');
    await expect(page.getByRole('dialog')).toContainText('Source evidence');
    await page.getByRole('button', { name: 'Close panel' }).click();
    await page.locator('a.nav-link[href="/saved"]').click();
    await expect(page.locator('.video-card')).toHaveCount(1);
    await page.getByRole('textbox', { name: 'New collection name' }).fill('Smoke collection');
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await page.getByRole('button', { name: 'All saved', exact: true }).click();
    await page.locator('.more-button').first().click();
    await page
      .locator('.dropdown')
      .getByRole('button', { name: 'Smoke collection', exact: true })
      .click();
    await page
      .locator('.collection-item')
      .getByRole('button', { name: /Smoke collection 1/ })
      .click();
    await expect(page.locator('.video-card')).toHaveCount(1);
    await page.locator('.video-title-row a').first().click();
    await expect(page.locator('.video-detail h1')).toBeVisible();
    await page.getByRole('button', { name: 'More like this', exact: true }).click();
    await expect(page.locator('[role="status"]')).toContainText('Feedback saved');
  }
  await page.locator('a.nav-link[href="/lab"]').click();
  await expect(page.getByRole('heading', { name: 'Your feed. Your formula.' })).toBeVisible();
  const ranking = page.waitForResponse(
    (r) =>
      r.url().endsWith('/api/recommendations') &&
      r.request().method() === 'POST' &&
      JSON.parse(r.request().postData()).controls.depth === 1,
  );
  await page.getByRole('slider', { name: 'Technical depth', exact: true }).focus();
  await page.getByRole('slider', { name: 'Technical depth', exact: true }).press('End');
  const response = await ranking;
  if (!response.ok()) throw new Error('Slider reranking API failed');
  await page.getByLabel('Ranking strategy').selectOption('community');
  await page.getByRole('button', { name: 'Compare ranking strategies' }).click();
  await expect(page.locator('table')).toBeVisible();
  await page.locator('a.nav-link[href="/graph"]').click();
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  await page.locator('.react-flow__node').first().click();
  await expect(page.locator('.concept-detail')).toBeVisible();
  await page.locator('a.nav-link[href="/paths"]').click();
  await page
    .getByRole('textbox', { name: 'What would you like to learn?' })
    .fill('neural networks');
  await page.getByRole('button', { name: 'Build learning path' }).click();
  await expect(page.locator('.learning-sequence')).toBeVisible();
  if (await page.locator('.path-step').count()) {
    await page.getByRole('button', { name: 'Save path', exact: true }).click();
    await page.locator('.step-check').first().click();
    await expect(page.locator('.path-progress')).toContainText('1 of');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await page.locator('.video-card,.empty-state').first().waitFor();
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    throw new Error('Horizontal overflow');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.locator('.sidebar')).toBeVisible();
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(
    `Browser smoke passed: ${count} real catalog resources; saves, collections, explanation, feedback, ranking controls, strategies, graph, paths and mobile navigation.`,
  );
} finally {
  await browser.close();
}
