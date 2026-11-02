import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
await mkdir('.impeccable/review', { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [];
async function capture(name, width, height, route, selector) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(`http://localhost:3000${route}`);
  await page.waitForSelector(selector);
  await page.evaluate(async () => {
    document.querySelectorAll('img').forEach((img) => (img.loading = 'eager'));
    await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
    await document.fonts.ready;
  });
  await page.screenshot({ path: `.impeccable/review/${name}.png`, fullPage: true });
  console.log(
    JSON.stringify({
      name,
      overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      images: await page
        .locator('img')
        .evaluateAll((imgs) => imgs.map((i) => ({ loaded: i.complete && i.naturalWidth > 0 }))),
    }),
  );
  await page.close();
}
try {
  await capture('desktop', 1440, 960, '/', '.video-card');
  await capture('user-1672', 1672, 941, '/', '.video-card');
  await capture('mobile', 390, 844, '/', '.video-card');
  await capture('lab', 1440, 960, '/lab', '.video-card');
  await capture('graph', 1440, 960, '/graph', '.react-flow__node');
  console.log({ errors });
} finally {
  await browser.close();
}
