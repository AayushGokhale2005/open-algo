import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
await mkdir('.impeccable/review/multi-source', { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [];
async function capture(name, path, width, height, reader = false) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:3000' + path);
  await page.waitForSelector('.video-card');
  if (reader) { await page.locator('.video-title-row>a').first().click(); await page.locator('.article-reader').waitFor(); }
  await page.evaluate(async () => {
    document.querySelectorAll('img').forEach((i) => (i.loading = 'eager'));
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    await document.fonts.ready;
  });
  await page.screenshot({
    path: '.impeccable/review/multi-source/' + name + '.png',
    fullPage: !reader,
  });
  console.log({
    name,
    overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  });
  await page.close();
}
try {
  await capture('home', '/', 1440, 960);
  await capture('articles', '/articles', 1440, 960);
  await capture('courses', '/courses', 1440, 960);
  await capture('mobile-articles', '/articles', 390, 844);
  await capture('mobile-home', '/', 390, 844);
  await capture('reader', '/articles', 1440, 1100, true);
  await capture('mobile-reader', '/articles', 390, 844, true);
  console.log({ errors });
} finally {
  await browser.close();
}
